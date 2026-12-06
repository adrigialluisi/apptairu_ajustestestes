/*
  Viagem do cenário fixo que o "Ver como convidado" monta com a viagem vazia (ajustes-121, revisão
  06/dez): datas, perfil, reservas dos vouchers de exemplo e lugares reais da organizadora.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getHotel, getPlaceById } from './index.ts';
import { MOCK_COMPANIONS } from './mockCompanions.ts';
import { buildScenarioTrip, SCENARIO_ORGANIZER_PLACES } from './mockScenarioTrip.ts';

let n = 0;
const trip = buildScenarioTrip((prefix) => `${prefix}-${++n}`);
const destId = (cityId: string) => trip.destinations.find((d) => d.cityId === cityId)!.id;

test('nome, destinos e datas do cenário (Latam, 14 a 27/11/2026)', () => {
  assert.equal(trip.name, 'Latam');
  assert.deepEqual(
    trip.destinations.map((d) => [d.city, d.country, d.currencyCode, d.dateStart, d.dateEnd]),
    [
      ['Buenos Aires', 'Argentina', 'ARS', '2026-11-14', '2026-11-19'],
      ['Santiago', 'Chile', 'CLP', '2026-11-19', '2026-11-23'],
      ['San Pedro de Atacama', 'Chile', 'CLP', '2026-11-23', '2026-11-27'],
    ],
  );
});

test('perfil da seção 1b do roteiro', () => {
  assert.deepEqual(trip.quiz, {
    discovery: ['turistico', 'fora-do-circuito'],
    rhythm: 'moderado',
    budget: 'confortavel',
    companionType: ['amigos'],
    interests: ['gastronomia', 'cultura', 'natureza'],
    knowsDestination: 'nao',
  });
});

test('transporte: os vouchers de exemplo (a volta em 2 trechos), com o destino calculado e sem custo inventado', () => {
  assert.deepEqual(
    trip.transportItems.map((t) => [t.type, t.company, t.destinationId]),
    [
      ['trem', 'Tren de la Costa', destId('buenos-aires-ar')],
      ['voo', 'LATAM Airlines', destId('santiago-cl')],
      ['carro-locado', 'Hertz', destId('santiago-cl')],
      ['voo', 'LATAM Airlines', destId('san-pedro-de-atacama-cl')],
      ['onibus', 'Transvip', destId('san-pedro-de-atacama-cl')],
      ['voo', 'LATAM Airlines', destId('san-pedro-de-atacama-cl')],
      ['voo', 'LATAM Airlines', destId('san-pedro-de-atacama-cl')],
    ],
  );
  for (const t of trip.transportItems) {
    assert.equal(t.costAmount, '');
    assert.ok(t.voucherFileName);
  }
});

test('hospedagem: um hotel real (hotels.json) por cidade, nas datas do destino', () => {
  for (const s of trip.stayItems) {
    const dest = trip.destinations.find((d) => d.id === s.destinationId)!;
    assert.ok(getHotel(s.hotelId), s.name);
    assert.equal(s.checkInDate, dest.dateStart);
    assert.equal(s.checkOutDate, dest.dateEnd);
    assert.equal(s.costAmount, '');
  }
  assert.deepEqual(trip.stayItems.map((s) => s.name), ['Magnolia Hotel Boutique', 'Hotel Cumbres Lastarria', 'Casa Solcor']);
});

test('lugares: reais, da organizadora, na cidade certa e fora do que os convidados trazem', () => {
  const guestPlaces = new Set(MOCK_COMPANIONS.flatMap((m) => m.places.flatMap((p) => [p.placeId, ...p.reserves])));
  assert.equal(trip.selectedPlaces.length, Object.values(SCENARIO_ORGANIZER_PLACES).flat().length);
  for (const s of trip.selectedPlaces) {
    const place = getPlaceById(s.placeId!);
    const dest = trip.destinations.find((d) => d.id === s.destinationId)!;
    assert.ok(place, s.placeId!);
    assert.equal(place.cityId, dest.cityId);
    assert.equal(s.addedBy, 'voce');
    assert.deepEqual(s.alsoWantedBy, []);
    assert.equal(guestPlaces.has(s.placeId!), false, s.placeId!);
  }
});
