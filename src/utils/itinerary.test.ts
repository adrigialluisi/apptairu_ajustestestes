/*
  Roteiro único do grupo (ajustes-111; substitui os testes de "Planos do grupo" do 101f e do "Não
  vamos" do 106). Usa o fluxo real: a simulação "uma semana antes da viagem" (applyMockContributions)
  põe os lugares da Marina e do Rodrigo; computeDestinationAssignments divide os dias com TODAS as
  paradas; groupPlansOfCity dá as pendentes ("Novidades dos convidados"). Roda com o carregador do
  `npm test` (scripts/test-loader.mjs). Cenário fixo de 14 a 27/11/2026 (ajustes-92).
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TripCompanion, TripDestination, TripPlaceSelection } from '../context/TripContext.tsx';
import { applyMockContributions } from './mockContributions.ts';
import {
  NO_ANSWERED_PLANS,
  answerPlanId,
  computeDestinationAssignments,
  groupPlansOfCity,
  isMyPlace,
  leaveSelection,
  pendingGuestPlans,
  proximityOptionsFor,
  splitDaysByDestination,
  unanswerPlanId,
} from './itinerary.ts'

const BA = 'buenos-aires-ar';

const DESTINATIONS: TripDestination[] = [
  { id: 'd-ba', city: 'Buenos Aires', cityId: BA, dateStart: '2026-11-14', dateEnd: '2026-11-19', currencyCode: 'ARS' },
  { id: 'd-sc', city: 'Santiago', cityId: 'santiago-cl', dateStart: '2026-11-19', dateEnd: '2026-11-23', currencyCode: 'CLP' },
  {
    id: 'd-at',
    city: 'San Pedro de Atacama',
    cityId: 'san-pedro-de-atacama-cl',
    dateStart: '2026-11-23',
    dateEnd: '2026-11-27',
    currencyCode: 'CLP',
  },
] as TripDestination[];

const JOINED = [
  { id: 'c-marina', email: 'marina.duarte@email.com', status: 'entrou' },
  { id: 'c-rodrigo', email: 'rodrigo.antunes@email.com', status: 'entrou' },
] as TripCompanion[];

const mine = (placeId: string, destinationId = 'd-ba'): TripPlaceSelection =>
  ({
    id: `sel-${placeId}`,
    destinationId,
    placeId,
    customLabel: null,
    categories: [],
    addedBy: 'voce',
    alsoWantedBy: [],
  }) as TripPlaceSelection;

function simulate(destinations: TripDestination[], selectedPlaces: TripPlaceSelection[]) {
  return applyMockContributions({
    destinations,
    joined: JOINED,
    selectedPlaces,
    expenses: [],
    transportItems: [],
    stayItems: [],
    dismissedMockKeys: [],
  }).selectedPlaces;
}

const optionsFor = (destinations: TripDestination[]) => (id: string) =>
  proximityOptionsFor({ destinations, transportItems: [], stayItems: [] }, id);

const pendingOf = (destinations: TripDestination[], places: TripPlaceSelection[], answered = NO_ANSWERED_PLANS) =>
  groupPlansOfCity(BA, destinations, places, [], optionsFor(destinations), answered);

const baAssignments = (places: TripPlaceSelection[], overrides = []) =>
  computeDestinationAssignments('d-ba', 5, places, overrides, optionsFor(DESTINATIONS)('d-ba'));

test('ajustes-111: os lugares dos convidados entram na divisão dos dias, como qualquer parada', () => {
  const places = simulate(DESTINATIONS, [mine('ba-la-boca-caminito'), mine('ba-recoleta-cemiterio')]);
  const ids = baAssignments(places).map((a) => a.place.placeId);
  assert.ok(ids.includes('ba-don-julio'), 'Don Julio (Marina) está no roteiro');
  assert.ok(ids.includes('ba-la-bombonera'), 'La Bombonera (Rodrigo) está no roteiro');
  assert.ok(ids.includes('ba-la-boca-caminito'), 'o Caminito continua achável');
  // todas têm um dia de Buenos Aires
  for (const a of baAssignments(places)) assert.ok(a.localDayIndex >= 0 && a.localDayIndex < 5);
});

test('ajustes-111: parada fixada não se move quando chega parada de convidado', () => {
  const pinned = { ...mine('ba-la-boca-caminito'), pinnedDayISO: '2026-11-17' } as TripPlaceSelection;
  const before = baAssignments([pinned]).find((a) => a.place.id === pinned.id)!;
  const places = simulate(DESTINATIONS, [pinned, mine('ba-malba'), mine('ba-teatro-colon')]);
  const after = baAssignments(places).find((a) => a.place.id === pinned.id)!;
  assert.equal(before.localDayIndex, 3, '17/11 é o 4º dia de Buenos Aires');
  assert.equal(after.localDayIndex, 3);
  assert.ok(after.pinned);
});

test('ajustes-111: pendentes da cidade com o dia em que a parada está no roteiro', () => {
  const places = simulate(DESTINATIONS, []);
  const pending = pendingOf(DESTINATIONS, places);
  assert.deepEqual(pending.map((p) => p.selection.placeId).sort(), ['ba-don-julio', 'ba-la-bombonera']);
  const baDays = splitDaysByDestination(DESTINATIONS).find((r) => r.destinationId === 'd-ba')!.globalDayIndexes;
  const dayOf = new Map(baAssignments(places).map((a) => [a.place.id, baDays[a.localDayIndex]]));
  for (const p of pending) assert.equal(p.globalDay, dayOf.get(p.selection.id));
});

test('ajustes-111: "Eu também" tira das pendentes e a parada vira sua', () => {
  const places = simulate(DESTINATIONS, []).map((p) =>
    p.addedBy === 'c-marina' && p.placeId === 'ba-don-julio' ? { ...p, alsoWantedBy: ['voce'] } : p,
  );
  assert.ok(isMyPlace(places.find((p) => p.placeId === 'ba-don-julio')!));
  assert.deepEqual(pendingOf(DESTINATIONS, places).map((p) => p.selection.placeId), ['ba-la-bombonera']);
});

test('ajustes-111: "Eu não vou" com Você + Marina deixa "Só Marina"; Desfazer volta; respondido sai das pendentes sem sair do roteiro', () => {
  const both = { ...mine('ba-don-julio'), alsoWantedBy: ['c-marina'] } as TripPlaceSelection;
  const left = leaveSelection(both);
  assert.equal(left.addedBy, 'c-marina', 'a parada passa pra Marina');
  assert.deepEqual(left.alsoWantedBy, []);
  assert.ok(!isMyPlace(left));
  // Desfazer: você volta pra parada
  const undone = { ...left, alsoWantedBy: ['voce', ...left.alsoWantedBy] };
  assert.ok(isMyPlace(undone));
  // parada só sua não muda (pra ela é "Tirar do roteiro")
  const alone = mine('ba-malba');
  assert.equal(leaveSelection(alone), alone);

  // respondido: some das pendentes, continua no roteiro
  const places = simulate(DESTINATIONS, []);
  const bombonera = places.find((p) => p.placeId === 'ba-la-bombonera')!;
  let answered = answerPlanId(NO_ANSWERED_PLANS, bombonera.id);
  assert.deepEqual(answerPlanId(answered, bombonera.id), answered, 'responder 2 vezes não repete');
  assert.ok(pendingOf(DESTINATIONS, places, answered).every((p) => p.selection.id !== bombonera.id));
  assert.equal(pendingGuestPlans(places, answered).length, pendingGuestPlans(places, NO_ANSWERED_PLANS).length - 1);
  assert.ok(baAssignments(places).some((a) => a.place.id === bombonera.id), 'a Bombonera continua no roteiro');
  answered = unanswerPlanId(answered, bombonera.id);
  assert.ok(pendingOf(DESTINATIONS, places, answered).some((p) => p.selection.id === bombonera.id));
  assert.deepEqual(NO_ANSWERED_PLANS, [], 'resetTrip volta a nenhuma resposta');
});

test('ajustes-101f (continua): plano escrito à mão, sem coordenada, entra no 1º dia da cidade', () => {
  const handwritten = {
    ...mine('x'),
    id: 'plano-sem-lugar',
    placeId: null,
    customLabel: 'Bar que a Marina conhece',
    addedBy: 'c-marina',
  } as TripPlaceSelection;
  const pending = pendingOf(DESTINATIONS, [handwritten]);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].globalDay, 0);
});

test('ajustes-101f (continua): com a cidade repetida num destino sem datas, o lugar vai pro destino com datas', () => {
  const withDuplicate = [
    { id: 'd-ba-sem-data', city: 'Buenos Aires', cityId: BA, dateStart: null, dateEnd: null, currencyCode: 'ARS' },
    ...DESTINATIONS,
  ] as TripDestination[];
  const places = simulate(withDuplicate, []);
  assert.equal(places.find((p) => p.addedBy === 'c-marina' && p.placeId === 'ba-don-julio')?.destinationId, 'd-ba');
  assert.deepEqual(pendingOf(withDuplicate, places).map((p) => p.selection.placeId).sort(), ['ba-don-julio', 'ba-la-bombonera']);
});
