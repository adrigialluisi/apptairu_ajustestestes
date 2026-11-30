/* Aviso de dia cheio (ajustes-104): limites por ritmo, dia de viagem, sem ritmo e pulado. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countActivities, dayLoadWarning, rhythmLimit } from './dayLoad.ts';

test('limite dos 3 ritmos', () => {
  assert.equal(rhythmLimit('tranquilo', false), 3);
  assert.equal(rhythmLimit('moderado', false), 4);
  assert.equal(rhythmLimit('corrido', false), 6);
});

test('dia de viagem: metade, pra cima', () => {
  assert.equal(rhythmLimit('tranquilo', true), 2);
  assert.equal(rhythmLimit('moderado', true), 2);
  assert.equal(rhythmLimit('corrido', true), 3);
  // Moderado num dia de voo avisa a partir de 3 atividades
  assert.equal(dayLoadWarning('moderado', true, 2), null);
  assert.ok(dayLoadWarning('moderado', true, 3));
});

test('sem ritmo respondido: nenhum aviso', () => {
  assert.equal(rhythmLimit(null, false), null);
  assert.equal(dayLoadWarning(null, false, 12), null);
});

test('conta lugar não pulado, passeio, ingresso e evento; pulado e transporte não', () => {
  const places = [{ skipped: false }, { skipped: false }, { skipped: true }];
  const kinds = ['transporte', 'checkin', 'checkout', 'retirada', 'devolucao', 'passeio', 'ingresso', 'evento'];
  assert.equal(countActivities(places, kinds), 5);
});

test('mensagem do aviso', () => {
  assert.equal(dayLoadWarning('moderado', false, 4), null);
  assert.equal(
    dayLoadWarning('moderado', false, 6)?.message,
    'Dia cheio para o ritmo Moderado: 6 atividades (até 4). Dá para mover algum em Alterar → Mudar de dia.',
  );
});
