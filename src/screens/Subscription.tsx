import { CalendarClock, CreditCard, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AppBar } from '../components/shell/AppBar';
import { Button } from '../components/shell/Button';
import { Icon } from '../components/shell/Icon';
import { SaveToast } from '../components/shell/SaveToast';
import { ScreenShell } from '../components/shell/ScreenShell';
import { CancelSubscriptionDialog } from '../components/subscription/CancelSubscriptionDialog';
import { useTrip } from '../context/TripContext';
import { PRICING } from '../data/pricing';
import { useSaveToast } from '../hooks/useSaveToast';
import {
  BILLING_KIND_LABEL,
  addDaysISO,
  billingHistory,
  brl,
  monthLabel,
  perMonth,
  shortDate,
  subscriptionState,
  whyThisPrice,
  type SubscriptionMoment,
} from '../utils/subscription';

const sectionTitle = 'm-0 text-(length:--text-lg) font-semibold text-foreground';
const body = 'm-0 text-(length:--text-base) text-foreground';
const muted = 'm-0 text-(length:--text-sm) text-muted-foreground';

/** o plano marcado em "Como funciona" (escolher e cancelada: nenhum) */
const CURRENT_PLAN: Record<SubscriptionMoment, 'primeira' | 'ativa' | 'memorias' | null> = {
  'primeira-gratis': 'primeira',
  escolher: null,
  memorias: 'memorias',
  cancelada: null,
};

/*
  "Minha assinatura" (docs/ajustes-117-minha-assinatura.md), rota /assinatura, aberta pela Início (como
  Meus documentos, sem menu fixo). SIMULAÇÃO: nenhum pagamento de verdade, nenhum número de cartão (nem
  os 4 últimos dígitos), nada é apagado. Todo valor vem de src/data/pricing.ts.
*/
export function Subscription() {
  const navigate = useNavigate();
  const trip = useTrip();
  const toast = useSaveToast();
  const [dialog, setDialog] = useState<'cancelar' | 'nao-continuar' | null>(null);

  const input = {
    destinations: trip.destinations,
    subscriptionChoice: trip.subscriptionChoice,
    subscriptionCancelledFrom: trip.subscriptionCancelledFrom,
  };
  const state = subscriptionState(input, trip.simulatedTodayISO);
  const history = billingHistory(input, trip.simulatedTodayISO);
  const { moment } = state;
  const end = state.tripEndISO ? shortDate(state.tripEndISO) : null;
  const memoriesFrom = state.memoriesStartISO ? `A partir de ${shortDate(state.memoriesStartISO)}` : 'Depois da viagem';
  const tripName = trip.name.trim();
  const memories = perMonth(PRICING.memoriesMonthlyBRL);
  const active = perMonth(PRICING.activeMonthlyBRL);
  // "Cancelar e apagar tudo" na escolha do fim da 1ª viagem é o "Não quero continuar"
  const cancelMode = moment === 'escolher' ? 'nao-continuar' : 'cancelar';
  const accessIfCancelled = moment === 'memorias' && state.nextChargeISO
    ? addDaysISO(state.nextChargeISO, -1)
    : state.tripEndISO;

  const next: string[] =
    moment === 'primeira-gratis'
      ? [
          `${memoriesFrom}: Memórias, ${memories}, se você quiser manter tudo guardado.`,
          `Ao criar outra viagem: Viagem ativa, ${active} até o fim dela.`,
        ]
      : moment === 'escolher'
        ? [`Se mantiver: Memórias, ${memories}.`, `Ao criar outra viagem: Viagem ativa, ${active} até o fim dela.`]
        : moment === 'memorias'
          ? [`Ao criar outra viagem: ${active} até o fim dela. Depois, volta pra ${brl(PRICING.memoriesMonthlyBRL)}.`]
          : [state.accessUntilISO ? `Depois de ${shortDate(state.accessUntilISO)}: tudo é apagado.` : 'Depois do fim do acesso: tudo é apagado.'];
  next.push(`Você nunca paga mais que ${brl(PRICING.yearlyCapBRL)} em 12 meses.`);

  const plans = [
    { key: 'primeira', name: 'Primeira viagem', price: 'Grátis' },
    { key: 'ativa', name: 'Viagem ativa', price: active },
    { key: 'memorias', name: 'Memórias', price: memories },
  ] as const;

  function keep() {
    trip.keepMemories();
    toast.show('Memórias mantidas');
  }

  return (
    <ScreenShell
      appBar={<AppBar title="Minha assinatura" onBack={() => navigate('/inicio')} />}
      toast={<SaveToast visible={toast.visible} message={toast.message} onDone={toast.hide} />}
    >
      <div className="flex flex-col gap-6">
        {/* 1. o momento atual — borda --accent (decorativa; o título diz o momento) */}
        <Card className="gap-3 border-primary px-4">
          {moment === 'primeira-gratis' && (
            <>
              <h2 id="assinatura-atual" className={sectionTitle}>Primeira viagem grátis</h2>
              <p className={body}>
                {end
                  ? `R$ 0 até ${end}, o último dia da ${tripName ? `viagem ${tripName}` : 'sua viagem'}.`
                  : 'R$ 0 até o último dia da sua primeira viagem.'}
              </p>
            </>
          )}
          {moment === 'escolher' && (
            <>
              <h2 id="assinatura-atual" className={sectionTitle}>Sua primeira viagem terminou</h2>
              <p className={body}>
                Quer manter suas fotos, recordações e reservas guardadas? Custa {brl(PRICING.memoriesMonthlyBRL)} por mês.
              </p>
              <div className="flex flex-col gap-2">
                <Button fullWidth onClick={keep}>Manter por {memories}</Button>
                <Button variant="secondary" fullWidth onClick={() => setDialog('nao-continuar')}>Não quero continuar</Button>
              </div>
            </>
          )}
          {moment === 'memorias' && (
            <>
              <h2 id="assinatura-atual" className={sectionTitle}>Memórias</h2>
              <p className="m-0 text-(length:--text-xl) font-semibold text-foreground">{memories}</p>
              <p className={body}>Guarda suas viagens, fotos, recordações, reservas e documentos.</p>
            </>
          )}
          {moment === 'cancelada' && (
            <>
              <h2 id="assinatura-atual" className={`${sectionTitle} flex items-center gap-2`}>
                <Icon icon={TriangleAlert} className="text-warning" /> Assinatura cancelada
              </h2>
              <p className={body}>
                {state.accessUntilISO ? `Seu acesso vai até ${shortDate(state.accessUntilISO)}. ` : ''}Depois, tudo será apagado.
              </p>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  trip.undoCancelSubscription();
                  toast.show('Cancelamento desfeito');
                }}
              >
                Desfazer cancelamento
              </Button>
            </>
          )}
          <p className={muted}>{whyThisPrice(moment)}</p>
        </Card>

        {/* 2. o que vem depois */}
        <section className="flex flex-col gap-3" aria-labelledby="assinatura-depois">
          <h2 id="assinatura-depois" className={sectionTitle}>O que vem depois</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {next.map((line) => (
              <li key={line} className={`${body} flex items-start gap-2`}>
                <Icon icon={CalendarClock} className="mt-1 text-muted-foreground" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. como funciona: os 3 valores, o atual marcado com borda + "Atual" (não só cor) */}
        <section className="flex flex-col gap-3" aria-labelledby="assinatura-como">
          <h2 id="assinatura-como" className={sectionTitle}>Como funciona</h2>
          <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
            {plans.map((p) => {
              const current = CURRENT_PLAN[moment] === p.key;
              return (
                <li
                  key={p.key}
                  className={`flex flex-col gap-1 rounded-md border p-2 ${current ? 'border-primary bg-accent-soft' : 'border-border bg-card'}`}
                >
                  <span className="text-[13px] font-medium text-foreground">{p.name}</span>
                  <span className="text-[13px] text-foreground">{p.price}</span>
                  {current && <span className="text-[12px] font-semibold text-(--accent-dark)">Atual</span>}
                </li>
              );
            })}
          </ul>
          <p className={muted}>
            Só quem organiza paga. Convidados não pagam.
          </p>
        </section>

        {/* 4. pagamento — nunca número de cartão, nem os últimos dígitos */}
        <section className="flex flex-col gap-3" aria-labelledby="assinatura-pagamento">
          <h2 id="assinatura-pagamento" className={sectionTitle}>Pagamento</h2>
          {moment === 'memorias' ? (
            <div className="flex flex-col gap-1">
              <p className={`${body} flex items-center gap-2`}>
                <Icon icon={CreditCard} className="text-muted-foreground" /> Cartão de exemplo
              </p>
              {state.nextChargeISO && (
                <p className={muted}>
                  Próxima cobrança: {shortDate(state.nextChargeISO)} · {brl(PRICING.memoriesMonthlyBRL)}
                </p>
              )}
            </div>
          ) : moment === 'cancelada' ? (
            <p className={body}>Nenhuma cobrança futura.</p>
          ) : (
            <p className={body}>
              Nenhum cartão cadastrado.{moment === 'primeira-gratis' ? ' Você escolhe no fim da viagem.' : ''}
            </p>
          )}
        </section>

        {/* 5. histórico, montado das datas da viagem */}
        <section className="flex flex-col gap-3" aria-labelledby="assinatura-historico">
          <h2 id="assinatura-historico" className={sectionTitle}>Histórico de cobranças</h2>
          {history.length === 0 ? (
            <p className={muted}>Sem cobranças ainda. Cadastre as datas da viagem em Destinos.</p>
          ) : (
            <Table className="text-(length:--text-sm)">
              <TableHeader>
                <TableRow>
                  <TableHead>Mês</TableHead>
                  <TableHead>Momento</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((row) => (
                  <TableRow key={`${row.month}-${row.kind}`}>
                    <TableCell>{monthLabel(row.month)}</TableCell>
                    <TableCell>{BILLING_KIND_LABEL[row.kind]}</TableCell>
                    <TableCell className="text-right whitespace-normal">
                      {brl(row.amountBRL)}
                      {row.planned && <span className="block text-[12px] text-muted-foreground">prevista</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>

        {/* 6. cancelar: visível, no fim, sem esconder em menu (cancelada: o "Desfazer" fica no card do topo) */}
        {moment !== 'cancelada' && (
          <Button
            variant="secondary"
            fullWidth
            className="border-destructive text-destructive hover:bg-accent-soft"
            onClick={() => setDialog(cancelMode)}
          >
            Cancelar assinatura
          </Button>
        )}
      </div>

      <CancelSubscriptionDialog
        open={dialog !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        mode={dialog ?? cancelMode}
        accessUntilISO={accessIfCancelled}
        onConfirm={() => {
          trip.cancelSubscription();
          setDialog(null);
        }}
      />
    </ScreenShell>
  );
}
