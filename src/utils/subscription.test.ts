/*
  "Minha assinatura" (ajustes-117): o momento antes, durante e depois da 1ª viagem, o cancelamento com
  a data de acesso, o histórico montado das datas e o teto de 12 meses. Cenário fixo de 14 a 27/11/2026.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TripDestination } from '../context/TripContext.tsx';
import { PRICING } from '../data/pricing.ts';
import {
  billingHistory,
  homeSubtitle,
  momentBeforeCancel,
  subscriptionState,
  yearlyTotal,
  type SubscriptionInput,
} from './subscription.ts';

const DESTINATIONS: TripDestination[] = [
  { id: 'd-ba', city: 'Buenos Aires', cityId: 'buenos-aires-ar', country: 'Argentina', dateStart: '2026-11-14', dateEnd: '2026-11-19', currencyCode: 'ARS' },
  { id: 'd-sc', city: 'Santiago', cityId: 'santiago-cl', country: 'Chile', dateStart: '2026-11-19', dateEnd: '2026-11-23', currencyCode: 'CLP' },
  { id: 'd-sp', city: 'San Pedro de Atacama', cityId: 'san-pedro-de-atacama-cl', country: 'Chile', dateStart: '2026-11-23', dateEnd: '2026-11-27', currencyCode: 'CLP' },
];

const input = (over: Partial<SubscriptionInput> = {}): SubscriptionInput => ({
  destinations: DESTINATIONS,
  subscriptionChoice: null,
  subscriptionCancelledFrom: null,
  ...over,
});

const BEFORE = null; // sem simulação = planejamento
const DURING = '2026-11-15';
const AFTER = '2026-11-28';

test('antes e durante a viagem: primeira viagem grátis até 27/11', () => {
  for (const today of [BEFORE, '2026-11-07', DURING, '2026-11-27']) {
    const s = subscriptionState(input(), today);
    assert.equal(s.moment, 'primeira-gratis');
    assert.equal(s.tripEndISO, '2026-11-27');
  }
  assert.equal(homeSubtitle(subscriptionState(input(), BEFORE)), 'Primeira viagem grátis até 27/11');
});

test('sem datas, continua primeira viagem grátis (sem data no texto)', () => {
  const s = subscriptionState(input({ destinations: [] }), AFTER);
  assert.equal(s.moment, 'primeira-gratis');
  assert.equal(homeSubtitle(s), 'Primeira viagem grátis');
  assert.deepEqual(billingHistory(input({ destinations: [] }), AFTER), []);
});

test('depois da viagem: escolher; ao manter, Memórias com a próxima cobrança em 28/12', () => {
  assert.equal(subscriptionState(input(), AFTER).moment, 'escolher');
  const kept = subscriptionState(input({ subscriptionChoice: 'manter' }), AFTER);
  assert.equal(kept.moment, 'memorias');
  assert.equal(kept.memoriesStartISO, '2026-11-28');
  assert.equal(kept.nextChargeISO, '2026-12-28');
  assert.equal(homeSubtitle(kept).replace(/\s/g, ' '), 'Memórias · R$ 4,90/mês'); // o Intl põe espaço que não quebra depois do R$
});

test('cancelada: o acesso vai até o fim da viagem, o dia antes da cobrança ou os 30 dias pra baixar', () => {
  const during = subscriptionState(input({ subscriptionChoice: 'cancelada', subscriptionCancelledFrom: 'primeira-gratis' }), DURING);
  assert.equal(during.moment, 'cancelada');
  assert.equal(during.accessUntilISO, '2026-11-27');
  assert.equal(homeSubtitle(during), 'Cancelada · acesso até 27/11');

  const fromMemories = subscriptionState(input({ subscriptionChoice: 'cancelada', subscriptionCancelledFrom: 'memorias' }), AFTER);
  assert.equal(fromMemories.accessUntilISO, '2026-12-27');

  const notContinuing = subscriptionState(input({ subscriptionChoice: 'cancelada', subscriptionCancelledFrom: 'escolher' }), AFTER);
  assert.equal(notContinuing.accessUntilISO, '2026-12-27'); // 27/11 + 30 dias
  assert.equal(momentBeforeCancel(input(), AFTER), 'escolher');
});

test('histórico: out e nov da primeira viagem a R$ 0; em Memórias, dez prevista a R$ 4,90', () => {
  const planning = billingHistory(input(), BEFORE);
  assert.deepEqual(
    planning.map((r) => [r.month, r.kind, r.amountBRL, r.planned]),
    [
      ['2026-10', 'primeira', 0, false],
      ['2026-11', 'primeira', 0, true],
    ],
  );
  const memories = billingHistory(input({ subscriptionChoice: 'manter' }), AFTER);
  assert.deepEqual(
    memories.map((r) => [r.month, r.kind, r.amountBRL, r.planned]),
    [
      ['2026-10', 'primeira', 0, false],
      ['2026-11', 'primeira', 0, false],
      ['2026-12', 'memorias', PRICING.memoriesMonthlyBRL, true],
    ],
  );
});

test('teto: 12 meses nunca passam de R$ 199', () => {
  assert.equal(yearlyTotal(Array(12).fill('ativa')), PRICING.yearlyCapBRL); // 238,80 → 199
  assert.equal(yearlyTotal(Array(12).fill('memorias')), 58.8);
  assert.equal(yearlyTotal(['primeira', 'primeira', 'ativa', 'ativa', ...Array(8).fill('memorias')]), 79);
  // mês 13 em diante não entra na conta de 12 meses
  assert.equal(yearlyTotal([...Array(12).fill('memorias'), 'ativa']), 58.8);
});
