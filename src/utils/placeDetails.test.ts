/*
  Teste do ajuste 105: faixa de preço e horário dos lugares (src/data/placeDetails.json).
  - effectiveOpenDays: o dado novo vale mais; sem ele, o openDays do places.json; sem nenhum, undefined.
  - aviso de orçamento (isAboveBudget): só restaurante, Econômico + $$$/$$$$, Confortável + $$$$
    (Luxuoso nunca avisa, ajustes-113).
  - divisão por proximidade no cenário (Buenos Aires, sáb 14 a qua 18/11): quem fecha na segunda não
    cai na seg 16; quem fecha na terça não cai na ter 17.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveOpenDays, getPlaceById, getPlaceDetails, priceLabel, type PlaceDetails } from '../data/index.ts';
import { isAboveBudget } from './placeBudget.ts';
import { computeProximityDays, type ProximityItem } from './proximityDays.ts';
import { closedDayWarning, openDaysLabel } from './openDays.ts';

const details = (openDays?: number[]): PlaceDetails => ({ priceKind: 'gratis', hours: null, sourceUrl: null, openDays });

test('effectiveOpenDays: o dado novo tem prioridade sobre o places.json', () => {
  assert.deepEqual(effectiveOpenDays({ id: 'x', openDays: [0] }, details([1, 2])), [1, 2]);
});

test('effectiveOpenDays: sem dado novo, usa o openDays do places.json', () => {
  assert.deepEqual(effectiveOpenDays({ id: 'x', openDays: [0] }, undefined), [0]);
  assert.deepEqual(effectiveOpenDays({ id: 'x', openDays: [0] }, details()), [0]);
});

test('effectiveOpenDays: sem nenhum dos dois, undefined', () => {
  assert.equal(effectiveOpenDays({ id: 'x' }, undefined), undefined);
  assert.equal(effectiveOpenDays({ id: 'x' }, details()), undefined);
  assert.equal(effectiveOpenDays(undefined), undefined);
});

test('effectiveOpenDays com os dados reais: Rosedal fecha na segunda, Mataderos só domingo, Obelisco sempre', () => {
  assert.deepEqual(effectiveOpenDays(getPlaceById('ba-rosedal-palermo')), [0, 2, 3, 4, 5, 6]);
  assert.deepEqual(effectiveOpenDays(getPlaceById('ba-feria-mataderos')), [0]);
  assert.equal(effectiveOpenDays(getPlaceById('ba-obelisco')), undefined);
});

test('dados do checklist: Teatro Colón e Don Julio; lugar de Santiago ainda sem dado', () => {
  const colon = getPlaceDetails('ba-teatro-colon')!;
  assert.equal(priceLabel(colon.priceKind), 'Ingresso pago');
  assert.equal(colon.hours, 'Visitas guiadas todos os dias, 9h–17h');
  const donJulio = getPlaceDetails('ba-don-julio')!;
  assert.equal(donJulio.priceKind, '$$$$');
  assert.equal(priceLabel(donJulio.priceKind), 'Muito caro');
  const santiago = getPlaceById('scl-cerro-san-cristobal') ?? undefined;
  if (santiago) assert.equal(getPlaceDetails(santiago.id), undefined);
});

test('textos de dia: "Fecha às segundas" / "Fechado às segundas"; só um dia: "Só aos domingos"', () => {
  assert.equal(openDaysLabel([0, 2, 3, 4, 5, 6]), 'Fecha às segundas');
  assert.equal(closedDayWarning([0, 2, 3, 4, 5, 6]), 'Fechado às segundas');
  assert.equal(openDaysLabel([0]), 'Só aos domingos');
  assert.equal(closedDayWarning([0]), 'Só abre aos domingos');
  assert.equal(openDaysLabel(undefined), null);
});

test('orçamento: Econômico + $$$ avisa', () => {
  assert.equal(isAboveBudget('$$$', 'economico'), true);
  assert.equal(isAboveBudget('$$$$', 'economico'), true);
  assert.equal(isAboveBudget('$$', 'economico'), false);
});

test('orçamento: Confortável + $$$$ avisa; Confortável + $$$ não', () => {
  assert.equal(isAboveBudget('$$$$', 'confortavel'), true);
  assert.equal(isAboveBudget('$$$', 'confortavel'), false);
});

test('orçamento: sem orçamento respondido (ou Luxuoso, ou ingresso pago), sem aviso', () => {
  assert.equal(isAboveBudget('$$$$', null), false);
  assert.equal(isAboveBudget('$$$$', undefined), false);
  assert.equal(isAboveBudget('$$$$', 'luxuoso'), false);
  assert.equal(isAboveBudget('pago', 'economico'), false);
});

/* Buenos Aires no app: sáb 14, dom 15, seg 16, ter 17, qua 18 (dia local 2 = segunda, 3 = terça) */
const BA_WEEKDAYS = [6, 0, 1, 2, 3];
const CLOSED_MONDAY = ['ba-rosedal-palermo', 'ba-reserva-costanera-sur', 'ba-la-brigada', 'ba-el-desnivel'];
const CLOSED_TUESDAY = ['ba-malba', 'ba-casa-gardel'];

test('divisão por proximidade respeita os dias de funcionamento do dado novo', () => {
  const ids = [
    ...CLOSED_MONDAY,
    ...CLOSED_TUESDAY,
    'ba-la-boca-caminito',
    'ba-casa-rosada',
    'ba-cafe-tortoni',
    'ba-recoleta-cemiterio',
    'ba-la-bombonera',
    'ba-teatro-colon',
    'ba-jardim-japones',
  ];
  const items: ProximityItem[] = ids.map((id) => {
    const p = getPlaceById(id)!;
    return { id, lat: p.lat, lng: p.lng, meal: p.categories.includes('gastronomia'), openDays: effectiveOpenDays(p) };
  });
  const days = computeProximityDays(items, 5, { lightDays: [0], weekdays: BA_WEEKDAYS });
  assert.equal(days.size, items.length);
  for (const id of CLOSED_MONDAY) assert.notEqual(days.get(id)?.day, 2, `${id} na segunda`);
  for (const id of CLOSED_TUESDAY) assert.notEqual(days.get(id)?.day, 3, `${id} na terça`);
});
