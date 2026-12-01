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
import { effectiveSplitCount, transfersOf } from '../../utils/settlement';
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

/** até 5 linhas do que a pessoa pagou; passou disso, a 5ª vira "e mais N itens" (ajustes-115) */
const MAX_PAID_LINES = 5;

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
        label={`Quanto ${transfer.from === YOU ? 'você' : memberLabel(members, transfer.from)} pagou (R$)`}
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
 * Aba Rateio: cartão de cada membro com o que pagou, a parte, o saldo e pra quem deve (em reais);
 * desde o ajustes-115 sem o bloco "Pra acertar as contas" (os cartões já dizem tudo). Desde o
 * ajustes-90 os acertos são pagamentos registrados (`trip.settlements`) que entram no saldo: as
 * transferências mostram só o que FALTA, um gasto novo gera só a diferença e o histórico lista
 * quem pagou o quê, com "Desfazer".
 */
export function SettlementPanel({ entries, members, onSaved, onAddExpense, onShowEntriesOf }: SettlementPanelProps) {
  const trip = useTrip();
  const navigate = useNavigate();
  /** `${onde}:${transferência}` — a mesma transferência aparece no cartão de quem deve e no de quem recebe */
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

  /** soma dos pagamentos registrados em que a pessoa pagou ou recebeu */
  const settledOf = (id: string) =>
    trip.settlements.filter((st) => st.from === id || st.to === id).reduce((sum, st) => sum + st.amountBRL, 0);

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
    Pra quem cada um deve (ajustes-106): as transferências da pessoa, tiradas de computeTransfers
    (transfersOf); o bloco "Pra acertar as contas" saiu no ajustes-115. "Você deve R$ 120,00 pra Marina" / "e R$ 80,00 pra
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
              `Registrar pagamento: ${memberLabel(members, t.from)} pra ${objectLabel(members, t.to)}, ${formatMoney(t.amountBRL, 'BRL')}`,
            )}
          </li>
        ))}
      </ul>
    );
  }

  /** só quem pagou está no "Dividir com": não entra no acerto (a parte é toda de quem pagou) */
  const isSolo = (e: CostEntry) => e.splitWith.length > 0 && e.splitWith.every((id) => id === e.paidBy);
  /** tem mais alguém além de quem pagou no "Dividir com": entra no acerto */
  const isShared = (e: CostEntry) => e.splitWith.some((id) => id !== e.paidBy);
  const priced = entries.filter((e) => e.amountBRL !== null);

  /** linhas de um bloco: do maior pro menor, até 5; passou disso, a 5ª vira "e mais N itens" */
  function paidRows(memberId: string, items: CostEntry[], muted: boolean) {
    const sorted = [...items].sort((x, y) => (y.amountBRL ?? 0) - (x.amountBRL ?? 0));
    const shown = sorted.length > MAX_PAID_LINES ? sorted.slice(0, MAX_PAID_LINES - 1) : sorted;
    const rest = sorted.length - shown.length;
    return (
      <ul className={styles.paidList}>
        {shown.map((e) => (
          <li key={e.id} className={cn(styles.paidRow, muted && styles.paidRowMuted)}>
            <span className={styles.paidDesc}>{e.description}</span>
            <span className={styles.paidValue}>{formatMoney(e.amountBRL ?? 0, 'BRL')}</span>
          </li>
        ))}
        {rest > 0 && (
          <li>
            <button type="button" className={styles.paidMore} onClick={() => onShowEntriesOf(memberId)}>
              e mais {rest} {rest === 1 ? 'item' : 'itens'}
            </button>
          </li>
        )}
      </ul>
    );
  }

  /*
    O que a pessoa pagou, separado pelo que entra no acerto (ajuste pequeno depois do 115): "Divididos
    com o grupo" (tem mais alguém no splitWith) e "Só seus · não entram no acerto" (só quem pagou).
    Valor TOTAL do item em reais; item sem cotação fica fora, como no resto do Rateio. Só muda a
    apresentação: o saldo continua vindo de computeBalances.
  */
  function paidItems(memberId: string) {
    const isYou = memberId === YOU;
    const mine = priced.filter((e) => e.paidBy === memberId);
    const shared = mine.filter(isShared);
    const solo = mine.filter(isSolo);
    const short = shortLabel(members, memberId);
    return (
      <>
        <div className={styles.paidGroup}>
          <span className={styles.paidGroupTitle}>Divididos com o grupo</span>
          {shared.length > 0 ? (
            paidRows(memberId, shared, false)
          ) : (
            <p className={styles.paidEmpty}>Nenhum gasto dividido pago por {isYou ? 'você' : short}.</p>
          )}
        </div>
        {solo.length > 0 && (
          <div className={styles.paidGroup}>
            <span className={styles.paidGroupTitle}>{isYou ? 'Só seus' : `Só de ${short}`} · não entram no acerto</span>
            {paidRows(memberId, solo, true)}
          </div>
        )}
      </>
    );
  }

  /** a parte da pessoa só nos gastos divididos, e de onde ela vem ("Transfer…, pago por Rodrigo") */
  function sharedPart(memberId: string) {
    const items = priced.filter((e) => isShared(e) && e.splitWith.includes(memberId));
    const total = items.reduce((sum, e) => sum + (e.amountBRL ?? 0) / effectiveSplitCount(e), 0);
    const sources = [...items]
      .sort((x, y) => (y.amountBRL ?? 0) / effectiveSplitCount(y) - (x.amountBRL ?? 0) / effectiveSplitCount(x))
      .map((e) => `${e.description}, pago por ${objectLabel(members, e.paidBy)}`);
    const shown = sources.length > MAX_PAID_LINES ? sources.slice(0, MAX_PAID_LINES - 1) : sources;
    const rest = sources.length - shown.length;
    return { total, shown, rest };
  }

  return (
    <div className={styles.wrap}>

      <section className={styles.block} aria-labelledby="rateio-membros">
        <h3 id="rateio-membros" className={styles.blockTitle}>
          Quanto cada um
        </h3>
        {/* ninguém deve nada (ajustes-115): no topo da lista, já que o bloco do grupo saiu */}
        {transfers.length === 0 && (
          <p className={styles.allSet}>
            <Icon icon={Check} /> Tudo acertado por enquanto.
          </p>
        )}
        <ul className={styles.list}>
          {ordered.map((b) => {
            const isYou = b.memberId === YOU;
            const name = memberLabel(members, b.memberId);
            const short = shortLabel(members, b.memberId);
            const paid = spent.get(b.memberId);
            return (
              <Card asChild key={b.memberId} className={cn('px-4', isYou && 'border-primary')}>
              <li className={styles.memberCard}>
                {/* topo (ajustes-115): nome à esquerda, total pago à direita */}
                <div className={styles.memberTop}>
                  <span className={`${styles.memberName} ${isYou ? styles.memberNameYou : ''}`}>{name}</span>
                  <span className={styles.paidTotal}>
                    <span className={styles.paidCaption}>pagou</span>
                    <span className={styles.paidAmount}>{formatMoney(paid?.paidBRL ?? 0, 'BRL')}</span>
                  </span>
                </div>
                {paidItems(b.memberId)}
                {(() => {
                  const part = sharedPart(b.memberId);
                  return (
                    <div className={styles.sharePart}>
                      <span className={styles.memberMeta}>
                        {isYou ? 'Sua parte' : `Parte de ${short}`} nos gastos divididos: {formatMoney(part.total, 'BRL')}
                      </span>
                      {part.shown.length > 0 && (
                        <ul className={styles.shareSources}>
                          {part.shown.map((text, i) => (
                            <li key={i}>{text}</li>
                          ))}
                          {part.rest > 0 && (
                            <li>
                              <button type="button" className={styles.paidMore} onClick={() => onShowEntriesOf(b.memberId)}>
                                e mais {part.rest} {part.rest === 1 ? 'item' : 'itens'}
                              </button>
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                  );
                })()}
                {settledOf(b.memberId) > 0.005 && (
                  <span className={styles.memberMeta}>Acertos registrados: {formatMoney(settledOf(b.memberId), 'BRL')}</span>
                )}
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
                  {st.to === YOU ? 'você' : memberLabel(members, st.to)} · {formatISOToDisplay(st.date).slice(0, 5)}
                </span>
                <Button
                  variant="secondary"
                  onClick={() => trip.removeSettlement(st.id)}
                  aria-label={`Desfazer: ${memberLabel(members, st.from)} pagou ${formatMoney(st.amountBRL, 'BRL')} pra ${st.to === YOU ? 'você' : memberLabel(members, st.to)}`}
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
