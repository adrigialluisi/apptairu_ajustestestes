/*
  "Ver como convidado" (ajustes-121): swapPerspective troca 'voce' ↔ id da Marina em todo campo com
  MemberId, troca o registro dela pela organizadora e troca o pessoal de quem olha. É uma involução.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_ORGANIZER } from '../data/mockCompanions.ts';
import { EMPTY_VIEWER_PERSONAL, organizerCompanion, swapPerspective, type PerspectiveState } from './perspective.ts';

const MARINA = 'marina.duarte@email.com-1';
const RODRIGO = 'rodrigo.antunes@email.com-2';

function state(): PerspectiveState {
  return {
    companions: [
      { id: MARINA, email: 'marina.duarte@email.com', status: 'entrou', name: 'Marina Duarte', initials: 'MD' },
      { id: RODRIGO, email: 'rodrigo.antunes@email.com', status: 'entrou', name: 'Rodrigo Antunes', initials: 'RA' },
      { id: 'ana-3', email: 'ana@email.com', status: 'convite-enviado' },
    ],
    formerCompanions: [{ id: 'leo-4', email: 'leo@email.com', status: 'entrou', name: 'Leo' }],
    selectedPlaces: [
      { id: 's1', destinationId: 'd', placeId: 'p1', customLabel: null, categories: [], addedBy: 'voce', alsoWantedBy: [MARINA] },
      { id: 's2', destinationId: 'd', placeId: 'p2', customLabel: null, categories: [], addedBy: MARINA, alsoWantedBy: [] },
      { id: 's3', destinationId: 'd', placeId: 'p3', customLabel: null, categories: [], addedBy: RODRIGO, alsoWantedBy: ['voce'] },
    ],
    expenses: [
      {
        id: 'e1', description: 'Jantar', amount: '100', currencyCode: 'BRL', destinationId: null, category: 'alimentacao',
        paidBy: 'voce', createdBy: 'voce', splitWith: ['voce', MARINA, 'outro:paula'], date: null, attachments: [],
      },
      {
        id: 'mock-x', description: 'Tour', amount: '10', currencyCode: 'BRL', destinationId: null, category: 'passeios',
        paidBy: MARINA, createdBy: MARINA, splitWith: null, date: null, attachments: [],
      },
      {
        id: 'e3', description: 'Antigo', amount: '5', currencyCode: 'BRL', destinationId: null, category: 'outros',
        paidBy: RODRIGO, splitWith: [RODRIGO, 'voce'], date: null, attachments: [],
      },
    ],
    centralCostOverrides: [{ sourceId: 't1', paidBy: MARINA, splitWith: ['voce', MARINA] }, { sourceId: 't2', paidBy: 'voce', splitWith: null }],
    settlements: [{ id: 'st1', from: MARINA, to: 'voce', amountBRL: 50, date: '2026-11-20' }],
    dismissedMockKeys: [`place:${MARINA}:ba-la-cabrera`, `place:${RODRIGO}:x`, 'expense:rodrigo-transfer-eze'],
    answeredPlanIds: ['s2'],
    unseenUpdates: { roteiro: ['s2'], custos: ['mock-x'], convidados: [MARINA] },
    homeUpdates: { roteiro: ['s3'], custos: [], convidados: [RODRIGO] },
    otherViewer: EMPTY_VIEWER_PERSONAL,
  };
}

test('é uma involução: trocar duas vezes devolve o estado original', () => {
  const s = state();
  assert.deepEqual(swapPerspective(swapPerspective(s, MARINA, MOCK_ORGANIZER), MARINA, MOCK_ORGANIZER), s);
});

test('repetir entra/sai várias vezes não duplica nem troca de dono', () => {
  let s = state();
  for (let i = 0; i < 4; i += 1) s = swapPerspective(s, MARINA, MOCK_ORGANIZER);
  assert.deepEqual(s, state());
});

test('lugares: addedBy e alsoWantedBy trocam voce ↔ Marina; Rodrigo fica', () => {
  const g = swapPerspective(state(), MARINA, MOCK_ORGANIZER);
  assert.deepEqual(
    g.selectedPlaces.map((p) => [p.addedBy, p.alsoWantedBy]),
    [[MARINA, ['voce']], ['voce', []], [RODRIGO, [MARINA]]],
  );
});

test('gastos: paidBy, createdBy e splitWith; "Outro" e null ficam', () => {
  const g = swapPerspective(state(), MARINA, MOCK_ORGANIZER);
  assert.deepEqual(g.expenses[0].splitWith, [MARINA, 'voce', 'outro:paula']);
  assert.equal(g.expenses[0].paidBy, MARINA);
  assert.equal(g.expenses[0].createdBy, MARINA);
  assert.equal(g.expenses[1].paidBy, 'voce');
  assert.equal(g.expenses[1].createdBy, 'voce');
  assert.equal(g.expenses[1].splitWith, null);
  assert.equal(g.expenses[2].paidBy, RODRIGO);
  assert.equal('createdBy' in g.expenses[2], false);
  assert.deepEqual(g.expenses[2].splitWith, [RODRIGO, MARINA]);
});

test('custos da Central e acertos', () => {
  const g = swapPerspective(state(), MARINA, MOCK_ORGANIZER);
  assert.deepEqual(g.centralCostOverrides[0], { sourceId: 't1', paidBy: 'voce', splitWith: [MARINA, 'voce'] });
  assert.deepEqual(g.centralCostOverrides[1], { sourceId: 't2', paidBy: MARINA, splitWith: null });
  assert.deepEqual([g.settlements[0].from, g.settlements[0].to], ['voce', MARINA]);
});

test('chaves de contribuição removida trocam o membro', () => {
  const g = swapPerspective(state(), MARINA, MOCK_ORGANIZER);
  assert.deepEqual(g.dismissedMockKeys, ['place:voce:ba-la-cabrera', `place:${RODRIGO}:x`, 'expense:rodrigo-transfer-eze']);
});

test('o registro da Marina vira a organizadora; Rodrigo e convites ficam', () => {
  const g = swapPerspective(state(), MARINA, MOCK_ORGANIZER);
  const org = organizerCompanion(g.companions);
  assert.equal(org?.id, MARINA);
  assert.equal(org?.name, 'Juliana Prado');
  assert.equal(org?.initials, 'JP');
  assert.equal(org?.email, 'juliana.prado@email.com');
  assert.equal(org?.status, 'entrou');
  assert.deepEqual(g.companions.slice(1), state().companions.slice(1));
  assert.deepEqual(g.formerCompanions, state().formerCompanions);
});

test('o pessoal de quem olha troca com a cópia da outra pessoa (a Marina começa sem nada)', () => {
  const g = swapPerspective(state(), MARINA, MOCK_ORGANIZER);
  assert.deepEqual(g.answeredPlanIds, []);
  assert.deepEqual(g.unseenUpdates, EMPTY_VIEWER_PERSONAL.unseenUpdates);
  assert.deepEqual(g.homeUpdates, EMPTY_VIEWER_PERSONAL.homeUpdates);
  assert.deepEqual(g.otherViewer.answeredPlanIds, ['s2']);
  assert.deepEqual(g.otherViewer.homeUpdates.convidados, [RODRIGO]);
});

test('o que a Marina faz na visão dela volta como dela', () => {
  const g = swapPerspective(state(), MARINA, MOCK_ORGANIZER);
  g.selectedPlaces.push({ id: 's4', destinationId: 'd', placeId: 'p4', customLabel: null, categories: [], addedBy: 'voce', alsoWantedBy: [] });
  g.answeredPlanIds = ['s1'];
  const back = swapPerspective(g, MARINA, MOCK_ORGANIZER);
  assert.equal(back.selectedPlaces.find((p) => p.id === 's4')?.addedBy, MARINA);
  assert.deepEqual(back.answeredPlanIds, ['s2']);
  assert.deepEqual(back.otherViewer.answeredPlanIds, ['s1']);
});

test('viagem vazia (Ver como convidado sem datas): só o registro da Marina troca, e a volta é exata', () => {
  const empty: PerspectiveState = {
    ...state(),
    formerCompanions: [],
    selectedPlaces: [],
    expenses: [],
    centralCostOverrides: [],
    settlements: [],
    dismissedMockKeys: [],
    answeredPlanIds: [],
    unseenUpdates: EMPTY_VIEWER_PERSONAL.unseenUpdates,
    homeUpdates: EMPTY_VIEWER_PERSONAL.homeUpdates,
  };
  const g = swapPerspective(empty, MARINA, MOCK_ORGANIZER);
  assert.equal(organizerCompanion(g.companions)?.name, 'Juliana Prado');
  assert.deepEqual(g.selectedPlaces, []);
  assert.deepEqual(g.expenses, []);
  assert.deepEqual(swapPerspective(g, MARINA, MOCK_ORGANIZER), empty);
});
