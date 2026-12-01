import { PRICING } from '../data/pricing';
import type { TripDestination } from '../context/TripContext';
import { formatISOToDisplay } from './dateMask';
import { getTripEndISO, getTripStartISO } from './itinerary';
import { formatMoney } from './money';

/*
  "Minha assinatura" (docs/ajustes-117-minha-assinatura.md). SIMULAÇÃO: nenhum pagamento de verdade,
  nenhum cartão, nada é apagado. Módulo puro, testado em subscription.test.ts.

  Momentos: primeira-gratis (a 1ª viagem — a do teste — ainda não acabou), escolher (acabou e a pessoa
  ainda não escolheu), memorias (escolheu manter, sem viagem ativa) e cancelada. As viagens de exemplo
  da Início não contam. `todayISO` é o `simulatedTodayISO` do moderador; sem simulação (null), conta
  como antes da viagem (planejamento).
*/

export type SubscriptionMoment = 'primeira-gratis' | 'escolher' | 'memorias' | 'cancelada';
export type SubscriptionChoice = 'manter' | 'cancelada' | null;

export interface SubscriptionInput {
  destinations: TripDestination[];
  subscriptionChoice: SubscriptionChoice;
  /** em que momento a pessoa estava quando cancelou (decide até quando vai o acesso) */
  subscriptionCancelledFrom: Exclude<SubscriptionMoment, 'cancelada'> | null;
}

export interface SubscriptionState {
  moment: SubscriptionMoment;
  /** último dia da 1ª viagem (null sem datas) */
  tripEndISO: string | null;
  /** 1ª cobrança das Memórias (o dia seguinte ao fim da viagem) — "A partir de 28/11" */
  memoriesStartISO: string | null;
  /** próxima cobrança, só em Memórias: um mês depois do início, e assim por diante */
  nextChargeISO: string | null;
  /** cancelada: até quando a pessoa ainda tem acesso */
  accessUntilISO: string | null;
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + months, d, 12));
  return date.toISOString().slice(0, 10);
}

/** a cobrança mensal das Memórias: o mesmo dia de cada mês, a partir de um mês depois do início */
function nextMemoriesCharge(memoriesStartISO: string, todayISO: string | null): string {
  let k = 1;
  let next = addMonthsISO(memoriesStartISO, k);
  while (todayISO && next <= todayISO) next = addMonthsISO(memoriesStartISO, ++k);
  return next;
}

/** o momento sem contar o cancelamento — o que o cancelamento guarda em `subscriptionCancelledFrom` */
export function momentBeforeCancel(
  input: Pick<SubscriptionInput, 'destinations' | 'subscriptionChoice'>,
  todayISO: string | null,
): Exclude<SubscriptionMoment, 'cancelada'> {
  const end = getTripEndISO(input.destinations);
  if (!end || !todayISO || todayISO <= end) return 'primeira-gratis';
  return input.subscriptionChoice === 'manter' ? 'memorias' : 'escolher';
}

export function subscriptionState(input: SubscriptionInput, todayISO: string | null): SubscriptionState {
  const tripEndISO = getTripEndISO(input.destinations);
  const memoriesStartISO = tripEndISO ? addDaysISO(tripEndISO, 1) : null;
  const base = { tripEndISO, memoriesStartISO, nextChargeISO: null, accessUntilISO: null };

  if (input.subscriptionChoice === 'cancelada') {
    const from = input.subscriptionCancelledFrom ?? 'primeira-gratis';
    let accessUntilISO: string | null = tripEndISO;
    // em Memórias: até o dia antes da próxima cobrança; sem continuar depois da 1ª viagem: os dias pra baixar
    if (from === 'memorias' && memoriesStartISO) accessUntilISO = addDaysISO(nextMemoriesCharge(memoriesStartISO, todayISO), -1);
    if (from === 'escolher' && tripEndISO) accessUntilISO = addDaysISO(tripEndISO, PRICING.graceDays);
    return { ...base, moment: 'cancelada', accessUntilISO };
  }

  const moment = momentBeforeCancel(input, todayISO);
  if (moment === 'memorias' && memoriesStartISO) {
    return { ...base, moment, nextChargeISO: nextMemoriesCharge(memoriesStartISO, todayISO) };
  }
  return { ...base, moment };
}

/** "27/11" */
export function shortDate(iso: string): string {
  return formatISOToDisplay(iso).slice(0, 5);
}

export const brl = (value: number) => formatMoney(value, 'BRL');

/** "R$ 4,90/mês" */
export const perMonth = (value: number) => `${brl(value)}/mês`;

/** rótulo curto do momento (tabela do ajuste 117) */
export function momentLabel(moment: SubscriptionMoment): string {
  switch (moment) {
    case 'primeira-gratis':
      return 'Primeira viagem grátis';
    case 'escolher':
      return 'Sua primeira viagem terminou';
    case 'memorias':
      return `Memórias · ${perMonth(PRICING.memoriesMonthlyBRL)}`;
    case 'cancelada':
      return 'Assinatura cancelada';
  }
}

/** a linha pequena embaixo de "Minha assinatura" na Início */
export function homeSubtitle(state: SubscriptionState): string {
  switch (state.moment) {
    case 'primeira-gratis':
      return state.tripEndISO ? `Primeira viagem grátis até ${shortDate(state.tripEndISO)}` : 'Primeira viagem grátis';
    case 'escolher':
      return 'Sua primeira viagem terminou · escolha o que fazer';
    case 'memorias':
      return momentLabel('memorias');
    case 'cancelada':
      return state.accessUntilISO ? `Cancelada · acesso até ${shortDate(state.accessUntilISO)}` : 'Cancelada';
  }
}

/** por que é esse valor, numa frase */
export function whyThisPrice(moment: SubscriptionMoment): string {
  switch (moment) {
    case 'primeira-gratis':
      return 'A primeira viagem é por nossa conta, do planejamento até o último dia. Não precisa de cartão.';
    case 'escolher':
      return 'Sua primeira viagem acabou e não há outra em planejamento. Até você escolher, nada é cobrado.';
    case 'memorias':
      return 'Você não tem viagem em planejamento nem acontecendo, então paga só pra guardar o que já viveu.';
    case 'cancelada':
      return 'Você cancelou: não há mais cobranças.';
  }
}

export type BillingKind = 'primeira' | 'ativa' | 'memorias';

export interface BillingRow {
  /** "aaaa-mm" */
  month: string;
  kind: BillingKind;
  amountBRL: number;
  /** ainda não aconteceu */
  planned: boolean;
}

const MONTHS_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "nov/2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS_PT[m - 1]}/${y}`;
}

function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

function nextMonth(month: string): string {
  return monthOf(addMonthsISO(`${month}-01`, 1));
}

/**
 * Histórico de cobranças, montado das datas da viagem (nunca inventado). O protótipo não guarda a data
 * de criação da conta, então o planejamento começa no mês anterior ao início da viagem (a convenção do
 * cenário: out/2026 pra uma viagem que começa em 14/11). Meses da 1ª viagem: R$ 0,00. Em Memórias, a
 * próxima cobrança entra como prevista. Sem datas, vazio.
 */
export function billingHistory(input: SubscriptionInput, todayISO: string | null): BillingRow[] {
  const start = getTripStartISO(input.destinations);
  const state = subscriptionState(input, todayISO);
  if (!start || !state.tripEndISO) return [];
  const firstMonth = monthOf(addMonthsISO(`${monthOf(start)}-01`, -1));
  // sem simulação, "hoje" é o planejamento: o mês antes da viagem
  const currentMonth = todayISO ? monthOf(todayISO) : firstMonth;
  const rows: BillingRow[] = [];
  for (let m = firstMonth; m <= monthOf(state.tripEndISO); m = nextMonth(m)) {
    rows.push({ month: m, kind: 'primeira', amountBRL: 0, planned: m > currentMonth });
  }
  if (state.moment === 'memorias' && state.nextChargeISO) {
    rows.push({ month: monthOf(state.nextChargeISO), kind: 'memorias', amountBRL: PRICING.memoriesMonthlyBRL, planned: true });
  }
  return rows;
}

/** quanto a pessoa paga em 12 meses: a soma dos meses, nunca mais que o teto */
export function yearlyTotal(months: BillingKind[]): number {
  const sum = months.slice(0, 12).reduce((acc, kind) => {
    if (kind === 'ativa') return acc + PRICING.activeMonthlyBRL;
    if (kind === 'memorias') return acc + PRICING.memoriesMonthlyBRL;
    return acc;
  }, 0);
  return Math.min(Math.round(sum * 100) / 100, PRICING.yearlyCapBRL);
}

export const BILLING_KIND_LABEL: Record<BillingKind, string> = {
  primeira: 'Primeira viagem',
  ativa: 'Viagem ativa',
  memorias: 'Memórias',
};
