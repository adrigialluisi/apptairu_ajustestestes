/*
  Filtro "de quem é o roteiro" e quem vai em cada parada (ajustes-111). Módulo puro.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TripPlaceSelection } from '../context/TripContext.tsx';
import type { Member } from './costs.ts';
import { agendaItemVisible, countsForLoad, stopsFor, whoGoesTag } from './itineraryFilter.ts';

const YOU: Member = { id: 'voce', label: 'Você', shortName: 'Você', initials: 'EU' };
const MARINA: Member = { id: 'c-marina', label: 'Marina Duarte', shortName: 'Marina', initials: 'MD' };
const RODRIGO: Member = { id: 'c-rodrigo', label: 'Rodrigo Antunes', shortName: 'Rodrigo', initials: 'RA' };
const MEMBERS = [YOU, MARINA, RODRIGO];

const stop = (id: string, addedBy: string, alsoWantedBy: string[] = []) =>
  ({ id, addedBy, alsoWantedBy }) as Pick<TripPlaceSelection, 'id' | 'addedBy' | 'alsoWantedBy'>;

const malba = stop('malba', 'voce');
const donJulio = stop('don-julio', 'c-marina');
const bombonera = stop('bombonera', 'c-rodrigo');
const colon = stop('colon', 'voce', ['c-marina']);
const ALL = [malba, donJulio, bombonera, colon];
const ids = (list: { id: string }[]) => list.map((s) => s.id);

test('stopsFor: Todos mostra tudo; Meu roteiro só onde você vai; Marina só onde ela vai', () => {
  assert.deepEqual(ids(stopsFor('todos', ALL)), ['malba', 'don-julio', 'bombonera', 'colon']);
  assert.deepEqual(ids(stopsFor('meu', ALL)), ['malba', 'colon']);
  assert.deepEqual(ids(stopsFor('c-marina', ALL)), ['don-julio', 'colon']);
  assert.deepEqual(ids(stopsFor('c-rodrigo', ALL)), ['bombonera']);
});

test('itens de Reservas aparecem em todo filtro; evento só em Todos e Meu roteiro', () => {
  for (const filter of ['todos', 'meu', 'c-marina', 'c-rodrigo']) {
    for (const kind of ['transporte', 'checkin', 'checkout', 'passeio', 'ingresso', 'retirada', 'devolucao']) {
      assert.ok(agendaItemVisible(filter, kind), `${kind} em ${filter}`);
    }
  }
  assert.ok(agendaItemVisible('todos', 'evento'));
  assert.ok(agendaItemVisible('meu', 'evento'));
  assert.ok(!agendaItemVisible('c-rodrigo', 'evento'));
});

test('dia cheio: em Todos e Meu roteiro contam só as suas; no filtro do convidado, as dele', () => {
  assert.deepEqual(ids(ALL.filter((s) => countsForLoad('todos', s))), ['malba', 'colon']);
  assert.deepEqual(ids(ALL.filter((s) => countsForLoad('meu', s))), ['malba', 'colon']);
  assert.deepEqual(ids(ALL.filter((s) => countsForLoad('c-marina', s))), ['don-julio', 'colon']);
});

test('whoGoesTag: todos → nada; Você e Marina; Só você; Só Marina', () => {
  assert.deepEqual(whoGoesTag(stop('x', 'voce', ['c-marina', 'c-rodrigo']), MEMBERS).text, null);
  assert.equal(whoGoesTag(colon, MEMBERS).text, 'Você e Marina');
  assert.equal(whoGoesTag(malba, MEMBERS).text, 'Só você');
  const only = whoGoesTag(donJulio, MEMBERS);
  assert.equal(only.text, 'Só Marina');
  assert.equal(only.kind, 'soConvidado');
  assert.deepEqual(only.guests.map((m) => m.id), ['c-marina']);
  // viagem sem convidados: tudo é "todos", nenhuma tag
  assert.equal(whoGoesTag(malba, [YOU]).text, null);
});
