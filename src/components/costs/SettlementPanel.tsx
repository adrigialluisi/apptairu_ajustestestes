import { ArrowDown, ArrowUp, Check, HandCoins, History, ListFilter, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TextField } from '../inputs/TextField';
import { DateField } from '../inputs/DateField';
import { Button } from '../shell/Button';
import { useTrip } from '../../context/TripContext';
import {
  computeBalances,
  computeTransfers,
  memberLabel,
  YOU,
  type CostEntry,
  type Member,
  type Transfer,
} from '../../utils/costs';
import { transfersOf } from '../../utils/settlement';
import { cn } from '@/lib/utils';
import { RATES_AS_OF, formatMoney, parseAmount } from '../../utils/money';
import { formatISOToDisplay } from '../../utils/dateMask';
import { Icon } from '../shell/Icon';
import { Card } from '@/components/ui/card';
import styles from './SettlementPanel.module.css';

interface SettlementPanelProps {
  entries: CostEntry[];
  members: Member[];
  /** toast da tela ("Pagamento registrado") */
  onSaved?: (message: string) => void;
  /** estado vazio: abre o "Lançar gasto" em Lançamentos (ajustes-95) */
  onAddExpense: () => void;
  /** "Ver lançamentos de {nome}" (ajustes-106): Lançamentos filtrado por essa pessoa */
  onShowEntriesOf: (memberId: string) => void;
}

/** nome curto pra frase ("Marina"); quem saiu ou "Outro" fica com o rótulo inteiro */
function shortLabel(members: Member[], id: string): string {
  return members.find((m) => m.id === id)?.shortName ?? memberLabel(members, id);
}

/** "pra você" / "pra Marina": você em minúscula no meio da frase */
function objectLabel(members: Member[], id: string): string {
  return id === YOU ? 'você' : shortLabel(members, id);
}

/**
 * A conta do cartão em uma linha (ajustes-106), no lugar de "Pagou X" e "Sua parte Y" soltos:
 * "Você pagou R$ 4.708,00 e sua parte é R$ 4.741,00: faltam R$ 33,00." Pago e parte são só dos
 * gastos; quando há acerto registrado ou parte de quem está fora do app, a conta dos gastos não
 * fecha com o saldo, então a frase diz o que entra no meio ("Com os acertos, faltam R$ 13,00.").
 * 3ª pessoa sem pronome de gênero ("a parte de Marina", "a própria parte").
 */
function accountLine({
  isYou,
  name,
  paidBRL,
  shareBRL,
  balanceBRL,
  withSettlements,
  withOutside,
}: {
  isYou: boolean;
  name: string;
  paidBRL: number;
  shareBRL: number;
  balanceBRL: number;
  withSettlements: boolean;
  withOutside: boolean;
}): string {
  const subject = isYou ? 'Você' : name;
  const shareText = isYou ? 'sua parte é' : `a parte de ${name} é`;
  const base = `${subject} pagou ${formatMoney(paidBRL, 'BRL')} e ${shareText} ${formatMoney(shareBRL, 'BRL')}`;
  const tail =
    balanceBRL < -0.005
      ? `faltam ${formatMoney(-balanceBRL, 'BRL')}`
      : balanceBRL > 0.005
        ? `sobram ${formatMoney(balanceBRL, 'BRL')} pra receber`
        : 'está tudo certo';
  if (!withSettlements && !withOutside) {
    if (Math.abs(paidBRL - shareBRL) < 0.005) {
      return isYou ? 'Você pagou exatamente a sua parte.' : `${name} pagou exatamente a própria parte.`;
    }
    return `${base}: ${tail}.`;
  }
  const reason =
    withSettlements && withOutside
      ? 'Com os acertos e o que ficou fora do acerto'
      : withSettlements
        ? 'Com os acertos'
        : 'Tirando o que ficou fora do acerto';
  return `${base}. ${reason}, ${tail}.`;
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "249,67" — valor do formulário de pagamento já com o total da transferência */
const toInput = (value: number) => value.toFixed(2).replace('.', ',');

/**
 * "Registrar pagamento" (ajustes-90): valor já com o total, editável pra pagamento parcial, e a
 * data de hoje. Não deixa passar do que falta (viraria dívida no sentido contrário).
 */
function PaymentForm({
  transfer,
  members,
  onConfirm,
  onCancel,
}: {
  transfer: Transfer;
  members: Member[];
  onConfirm: (amountBRL: number, dateISO: string) => void;
  onCancel: () => void;
}) {
  const baseId = useId();
  const [amount, setAmount] = useState(toInput(transfer.amountBRL));
  const [dateISO, setDateISO] = useState<string | null>(todayISO());
  const [dateInvalid, setDateInvalid] = useState(false);
  const parsed = parseAmount(amount);
  const tooMuch = parsed !== null && parsed > transfer.amountBRL + 0.005;
  const error =
    amount.trim() !== '' && parsed === null
      ? 'Valor inválido. Ex.: 100 ou 249,67'
      : tooMuch
        ? `Passa do que falta (${formatMoney(transfer.amountBRL, 'BRL')}).`
        : null;
  const canConfirm = parsed !== null && parsed > 0 && !tooMuch && dateISO !== null && !dateInvalid;

  return (
    <div className={styles.paymentForm}>
      <TextField
        id={`${baseId}-amount`}
        label={`Quanto ${memberLabel(members, transfer.from)} pagou (R$)`}
        inputMode="decimal"
        value={amount}
        onChange={setAmount}
        error={error}
        autoComplete="off"
      />
      <DateField
        id={`${baseId}-date`}
        label="Data do pagamento"
        required
        valueISO={dateISO}
        onChange={setDateISO}
        onInvalidChange={setDateInvalid}
      />
      <div className={styles.paymentActions}>
        <Button fullWidth disabled={!canConfirm} onClick={() => canConfirm && onConfirm(Math.round(parsed! * 100) / 100, dateISO!)}>
          Confirmar pagamento
        </Button>
        <Button variant="secondary" fullWidth onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

/**
 * Aba Rateio: saldo de cada membro e as transferências pra acertar as contas (em reais). Desde o
 * ajustes-90 os acertos são pagamentos registrados (`trip.settlements`) que entram no saldo: as
 * transferências mostram só o que FALTA, um gasto novo gera só a diferença e o histórico lista
 * quem pagou o quê, com "Desfazer".
 */
export function SettlementPanel({ entries, members, onSaved, onAddExpense, onShowEntriesOf }: SettlementPanelProps) {
  const trip = useTrip();
  const navigate = useNavigate();
  /** `${onde}:${transferência}` — a mesma transferência aparece no cartão de quem deve, no de quem recebe e no bloco do grupo */
  const [payingKey, setPayingKey] = useState<string | null>(null);

  /*
    Sem bloqueio por convidado (ajustes-95): entra no rateio quem aparece em algum gasto ou acerto —
    convidado aceito, com convite pendente ou "Outro". Vazio enquanto nenhum gasto envolve outra pessoa.
  */
  const involved = new Set<string>([YOU]);
  for (const e of entries) {
    if (e.amountBRL === null) continue;
    involved.add(e.paidBy);
    e.splitWith.forEach((id) => involved.add(id));
  }
  for (const st of trip.settlements) {
    involved.add(st.from);
    involved.add(st.to);
  }

  if (involved.size < 2) {
    return (
      <Card asChild className="px-4">
      <div className={styles.invite}>
        <p className={styles.inviteText}>Lance um gasto e diga quem pagou pra ver quem deve pra quem.</p>
        <Button onClick={onAddExpense}>
          <Icon icon={Plus} /> Lançar gasto
        </Button>
        <button type="button" className={styles.inviteLink} onClick={() => navigate('/convidar', { replace: true })}>
          Convidar alguém pra viagem
        </button>
      </div>
      </Card>
    );
  }

  const rateioMembers = members.filter((m) => involved.has(m.id));

  // recalculado a cada render: qualquer mudança em gasto, Central, convidados ou acertos reflete aqui
  const balances = computeBalances(entries, rateioMembers, trip.settlements);
  const transfers = computeTransfers(balances);
  // "Pagou" e "Parte" do cartão são só dos gastos; o acerto aparece no saldo e no histórico
  const spent = new Map(computeBalances(entries, rateioMembers).map((b) => [b.memberId, b]));
  const history = [...trip.settlements].sort((a, b) => b.date.localeCompare(a.date));
  // seu cartão primeiro (ajustes-106), os outros na ordem de sempre
  const ordered = [...balances].sort((a, b) => Number(b.memberId === YOU) - Number(a.memberId === YOU));

  function registerPayment(t: Transfer, amountBRL: number, date: string) {
    trip.addSettlement({
      id: `acerto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      from: t.from,
      to: t.to,
      amountBRL,
      date,
    });
    setPayingKey(null);
    onSaved?.('Pagamento registrado');
  }

  /** "Registrar pagamento" (ou o formulário aberto) de uma transferência, no lugar `where` */
  function paymentAction(t: Transfer, where: string, label?: string) {
    const key = `${where}:${t.key}`;
    return payingKey === key ? (
      <PaymentForm
        transfer={t}
        members={members}
        onCancel={() => setPayingKey(null)}
        onConfirm={(amountBRL, date) => registerPayment(t, amountBRL, date)}
      />
    ) : (
      <Button variant="secondary" fullWidth onClick={() => setPayingKey(key)} aria-label={label}>
        Registrar pagamento
      </Button>
    );
  }

  /*
    Pra quem cada um deve (ajustes-106): as transferências da pessoa, tiradas da mesma lista do
    "Pra acertar as contas" (transfersOf). "Você deve R$ 120,00 pra Marina" / "e R$ 80,00 pra
    Rodrigo"; quem recebe, "Vai receber R$ 200,00 de Rodrigo". Cada linha com "Registrar pagamento".
  */
  function memberTransfers(memberId: string) {
    const { owes, receives } = transfersOf(memberId, transfers);
    if (owes.length + receives.length === 0) return null;
    const subject = memberId === YOU ? 'Você' : shortLabel(members, memberId);
    const lines = [
      ...owes.map((t, i) => ({
        t,
        text: (
          <>
            {i === 0 ? `${subject} deve` : 'e'} {formatMoney(t.amountBRL, 'BRL')} <strong>pra {objectLabel(members, t.to)}</strong>
          </>
        ),
      })),
      ...receives.map((t, i) => ({
        t,
        text: (
          <>
            {i === 0 ? 'Vai receber' : 'e'} {formatMoney(t.amountBRL, 'BRL')} <strong>de {objectLabel(members, t.from)}</strong>
          </>
        ),
      })),
    ];
    return (
      <ul className={styles.memberTransfers}>
        {lines.map(({ t, text }) => (
          <li key={t.key} className={styles.memberTransfer}>
            <p className={styles.memberTransferText}>
              <Icon icon={HandCoins} /> <span>{text}</span>
            </p>
            {paymentAction(
              t,
              `membro-${memberId}`,
              `Registrar pagamento: ${memberLabel(members, t.from)} pra ${memberLabel(members, t.to)}, ${formatMoney(t.amountBRL, 'BRL')}`,
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={styles.wrap}>
      <section className={styles.block} aria-labelledby="rateio-membros">
        <h3 id="rateio-membros" className={styles.blockTitle}>
          Quanto cada um
        </h3>
        <ul className={styles.list}>
          {ordered.map((b) => {
            const isYou = b.memberId === YOU;
            const name = memberLabel(members, b.memberId);
            const short = shortLabel(members, b.memberId);
            const paid = spent.get(b.memberId);
            return (
              <Card asChild key={b.memberId} className={cn('px-4', isYou && 'border-primary')}>
              <li className={styles.memberCard}>
                <span className={`${styles.memberName} ${isYou ? styles.memberNameYou : ''}`}>{name}</span>
                {/* a conta em uma linha (ajustes-106) */}
                <p className={styles.accountLine}>
                  {accountLine({
                    isYou,
                    name: short,
                    paidBRL: paid?.paidBRL ?? 0,
                    shareBRL: paid?.shareBRL ?? 0,
                    balanceBRL: b.balanceBRL,
                    withSettlements: trip.settlements.some((st) => st.from === b.memberId || st.to === b.memberId),
                    withOutside: b.outsideBRL > 0.005,
                  })}
                </p>
                {/* partes de quem não está marcado no gasto (ajustes-95b): pagas, mas fora do acerto */}
                {b.outsideBRL > 0.005 && (
                  <span className={styles.memberMeta}>
                    Fora do acerto (quem não está no app): {formatMoney(b.outsideBRL, 'BRL')}
                  </span>
                )}
                {b.balanceBRL > 0.005 ? (
                  <span className={`${styles.balance} ${styles.balanceReceive}`}>
                    <Icon icon={ArrowUp} /> vai receber {formatMoney(b.balanceBRL, 'BRL')}
                  </span>
                ) : b.balanceBRL < -0.005 ? (
                  <span className={`${styles.balance} ${styles.balanceOwe}`}>
                    <Icon icon={ArrowDown} /> deve {formatMoney(-b.balanceBRL, 'BRL')}
                  </span>
                ) : (
                  <span className={styles.balance}>
                    <Icon icon={Check} /> quite
                  </span>
                )}
                {memberTransfers(b.memberId)}
                {/* tocar no nome filtra os lançamentos (ajustes-106) */}
                <Button variant="link" className="self-start" onClick={() => onShowEntriesOf(b.memberId)}>
                  <Icon icon={ListFilter} /> {isYou ? 'Ver meus lançamentos' : `Ver lançamentos de ${short}`}
                </Button>
              </li>
              </Card>
            );
          })}
        </ul>
      </section>

      <section className={styles.block} aria-labelledby="rateio-acertos">
        <h3 id="rateio-acertos" className={styles.blockTitle}>
          Pra acertar as contas
        </h3>
        {transfers.length === 0 ? (
          <p className={styles.allSet}>
            <Icon icon={Check} /> Tudo acertado por enquanto.
          </p>
        ) : (
          <ul className={styles.list}>
            {transfers.map((t) => (
              <Card asChild className="px-4" key={t.key}>
                <li className={styles.transfer}>
                  <p className={styles.transferText}>
                    <Icon icon={HandCoins} />{' '}
                    {memberLabel(members, t.from)} paga {formatMoney(t.amountBRL, 'BRL')} pra{' '}
                    {memberLabel(members, t.to)}
                  </p>
                  {paymentAction(t, 'grupo')}
                </li>
              </Card>
            ))}
          </ul>
        )}
      </section>

      {history.length > 0 && (
        <section className={styles.block} aria-labelledby="rateio-historico">
          <h3 id="rateio-historico" className={styles.blockTitle}>
            Histórico de acertos
          </h3>
          <ul className={styles.historyList}>
            {history.map((st) => (
              <li key={st.id} className={styles.historyRow}>
                <Icon icon={History} className={styles.historyIcon} />
                <span className={styles.historyText}>
                  {memberLabel(members, st.from)} pagou {formatMoney(st.amountBRL, 'BRL')} pra{' '}
                  {memberLabel(members, st.to)} · {formatISOToDisplay(st.date).slice(0, 5)}
                </span>
                <Button
                  variant="secondary"
                  onClick={() => trip.removeSettlement(st.id)}
                  aria-label={`Desfazer: ${memberLabel(members, st.from)} pagou ${formatMoney(st.amountBRL, 'BRL')} pra ${memberLabel(members, st.to)}`}
                >
                  Desfazer
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className={styles.note}>Rateio em reais, pela cotação de {RATES_AS_OF}.</p>
    </div>
  );
}
