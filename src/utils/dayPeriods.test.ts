/*
  O dia em ordem por período (ajustes-104). Coordenadas reais do places.json e do events.json
  (Feira de San Telmo, domingo 15/11/2026, 10:00).
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDayPeriods, placesInOrder, reorderDay, type PeriodPlace, type PeriodTimedItem } from './dayPeriods.ts';

const RECOLETA: PeriodPlace = { id: 'ba-recoleta-cemiterio', lat: -34.5875, lng: -58.3931 };
const ATENEO: PeriodPlace = { id: 'ba-ateneo-grand-splendid', lat: -34.5956, lng: -58.3931 };
const BRIGADA: PeriodPlace = { id: 'ba-la-brigada', lat: -34.6198, lng: -58.3735 };
const FEDERAL: PeriodPlace = { id: 'ba-bar-el-federal', lat: -34.6196, lng: -58.3742 };
const KONEX: PeriodPlace = { id: 'ba-ciudad-cultural-konex', lat: -34.6033, lng: -58.4103, nightlife: true };

const FEIRA: PeriodTimedItem = { id: 'evento-feira', time: '10:00', lat: -34.6206, lng: -58.3716 };
const MILONGA: PeriodTimedItem = { id: 'evento-milonga', time: '20:00', lat: -34.5614, lng: -58.4513 };

const ids = (groups: ReturnType<typeof buildDayPeriods<PeriodTimedItem, PeriodPlace>>) =>
  groups.map((g) => [g.period, g.entries.map((e) => (e.kind === 'timed' ? e.item.id : e.place.id))]);

test('evento às 20h fica na Noite, depois dos lugares do dia', () => {
  const groups = buildDayPeriods({ timed: [MILONGA], places: [RECOLETA, ATENEO] });
  assert.deepEqual(ids(groups), [
    ['manha', ['ba-recoleta-cemiterio']],
    ['tarde', ['ba-ateneo-grand-splendid']],
    ['noite', ['evento-milonga']],
  ]);
});

test('evento às 10h com coordenada puxa a rota da Manhã (San Telmo antes da Recoleta)', () => {
  // a rota do dia (a partir do mais ao norte) começa na Recoleta
  const groups = buildDayPeriods({ timed: [FEIRA], places: [RECOLETA, ATENEO, BRIGADA, FEDERAL] });
  assert.deepEqual(ids(groups), [
    ['manha', ['evento-feira', 'ba-la-brigada', 'ba-bar-el-federal']],
    ['tarde', ['ba-recoleta-cemiterio', 'ba-ateneo-grand-splendid']],
  ]);
});

test('vida-noturna vai pra Noite', () => {
  const groups = buildDayPeriods({ timed: [], places: [RECOLETA, KONEX, ATENEO] });
  assert.deepEqual(ids(groups), [
    ['manha', ['ba-recoleta-cemiterio']],
    ['tarde', ['ba-ateneo-grand-splendid']],
    ['noite', ['ba-ciudad-cultural-konex']],
  ]);
});

test('partida às 14:00 deixa os lugares na Manhã', () => {
  const voo: PeriodTimedItem = { id: 'transporte-voo', time: '14:00' };
  const groups = buildDayPeriods({ timed: [voo], places: [RECOLETA, ATENEO, BRIGADA], window: { until: '14:00' } });
  assert.deepEqual(ids(groups), [
    ['manha', ['ba-recoleta-cemiterio', 'ba-ateneo-grand-splendid', 'ba-la-brigada']],
    ['tarde', ['transporte-voo']],
  ]);
});

test('chegada às 15:00: lugares na Tarde, depois da chegada', () => {
  const voo: PeriodTimedItem = { id: 'transporte-voo', time: '13:00' };
  const groups = buildDayPeriods({ timed: [voo], places: [RECOLETA, ATENEO], window: { from: '15:00' } });
  assert.deepEqual(ids(groups), [['tarde', ['transporte-voo', 'ba-recoleta-cemiterio', 'ba-ateneo-grand-splendid']]]);
});

test('item sem hora vai pro fim do dia; período vazio não aparece', () => {
  const checkin: PeriodTimedItem = { id: 'checkin-hotel', time: '' };
  const groups = buildDayPeriods({ timed: [checkin], places: [RECOLETA] });
  assert.deepEqual(ids(groups), [['manha', ['ba-recoleta-cemiterio', 'checkin-hotel']]]);
});

test('ordem manual mantida quando entra um lugar novo (no fim do período dele)', () => {
  const places: PeriodPlace[] = [
    { ...RECOLETA, manual: { period: 'tarde', rank: 0 } },
    { ...ATENEO, manual: { period: 'manha', rank: 1 } },
    { ...BRIGADA, manual: { period: 'manha', rank: 0 } },
    FEDERAL, // novo: sem ordem manual
  ];
  const groups = buildDayPeriods({ timed: [], places });
  assert.deepEqual(ids(groups), [
    ['manha', ['ba-la-brigada', 'ba-ateneo-grand-splendid', 'ba-bar-el-federal']],
    ['tarde', ['ba-recoleta-cemiterio']],
  ]);
  assert.deepEqual(
    placesInOrder(groups).map((p) => p.place.id),
    ['ba-la-brigada', 'ba-ateneo-grand-splendid', 'ba-bar-el-federal', 'ba-recoleta-cemiterio'],
  );
});

test('mover atravessa períodos e trava nas pontas do dia', () => {
  const seq = [
    { id: 'a', period: 'manha' as const },
    { id: 'b', period: 'manha' as const },
    { id: 'c', period: 'tarde' as const },
  ];
  assert.deepEqual(reorderDay(seq, 'b', { kind: 'up' }), [
    { id: 'b', period: 'manha' },
    { id: 'a', period: 'manha' },
    { id: 'c', period: 'tarde' },
  ]);
  // subir o primeiro da Tarde leva ao fim da Manhã
  assert.deepEqual(reorderDay(seq, 'c', { kind: 'up' })?.[2], { id: 'c', period: 'manha' });
  // descer o último da Manhã leva ao começo da Tarde
  assert.deepEqual(reorderDay(seq, 'b', { kind: 'down' })?.[1], { id: 'b', period: 'tarde' });
  assert.equal(reorderDay(seq, 'a', { kind: 'up' }), null);
  assert.equal(reorderDay(seq, 'c', { kind: 'down' }), null);
  // Período: vai pro fim do período escolhido
  assert.deepEqual(reorderDay(seq, 'a', { kind: 'period', period: 'tarde' }), [
    { id: 'b', period: 'manha' },
    { id: 'c', period: 'tarde' },
    { id: 'a', period: 'tarde' },
  ]);
});
