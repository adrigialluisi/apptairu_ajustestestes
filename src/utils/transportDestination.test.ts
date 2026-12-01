/*
  Transporte em lista única (ajustes-116): o destino de cada transporte é calculado pelo app
  (destinationForTransport), o comprovante pode trazer vários trechos (readTransportFile → legs) e o
  transporte sem destino entra em "Viagem toda" em Custos. Cenário fixo de 14 a 27/11/2026 (ajustes-92).
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TransportItem, TripDestination } from '../context/TripContext.tsx';
import { destinationForTransport, withTransportDestinations } from './transportDestination.ts';
import { readTransportFile, type MockVoucherFields } from '../data/mockVouchers.ts';
import { missingFromLeg } from './transportFields.ts';
import { buildCostEntries, isWholeTripEntry } from './costs.ts';

const DESTINATIONS: TripDestination[] = [
  { id: 'd-ba', city: 'Buenos Aires', cityId: 'buenos-aires-ar', country: 'Argentina', dateStart: '2026-11-14', dateEnd: '2026-11-19', currencyCode: 'ARS' },
  { id: 'd-sc', city: 'Santiago', cityId: 'santiago-cl', country: 'Chile', dateStart: '2026-11-19', dateEnd: '2026-11-23', currencyCode: 'CLP' },
  { id: 'd-sp', city: 'San Pedro de Atacama', cityId: 'san-pedro-de-atacama-cl', country: 'Chile', dateStart: '2026-11-23', dateEnd: '2026-11-27', currencyCode: 'CLP' },
];

function item(leg: MockVoucherFields, id = 't1', costAmount = ''): TransportItem {
  return { ...leg, id, destinationId: null, costAmount, costCurrencyCode: 'BRL', voucherFileName: null };
}

const agency = readTransportFile({ name: 'itinerario-voos-agencia.pdf' }, DESTINATIONS).legs;
const [baToScl, sclToCjc, cjcToScl, sclToGru] = agency;

test('o comprovante da agência traz 4 trechos, o voo de volta 2 e o BA → Santiago 1', () => {
  assert.equal(agency.length, 4);
  assert.deepEqual(
    agency.map((l) => (l.type === 'voo' ? l.flightNumber : '')),
    ['LA 4550', 'LA 250', 'LA 341', 'LA 8070'],
  );
  assert.equal(readTransportFile({ name: 'voucher-voo-volta-calama-saopaulo.pdf' }, DESTINATIONS).legs.length, 2);
  assert.equal(readTransportFile({ name: 'Voucher-Voo-BuenosAires-Santiago.PDF' }, DESTINATIONS).legs.length, 1);
});

test('arquivo desconhecido usa o voucher de exemplo do 1º destino da viagem; sem destino, o genérico', () => {
  const byFirst = readTransportFile({ name: 'IMG_1234.jpg' }, [...DESTINATIONS].reverse());
  assert.equal(byFirst.source, 'exemplo');
  assert.equal(byFirst.legs.length, 1);
  assert.equal(byFirst.legs[0].type === 'voo' && byFirst.legs[0].flightNumber, 'LA 4550');
  const generic = readTransportFile({ name: 'IMG_1234.jpg' }, []).legs[0];
  assert.equal(generic.company, 'Companhia aérea (exemplo)');
});

test('BA → Santiago no dia 19 (dia de fronteira) é de Santiago, a cidade de chegada', () => {
  assert.equal(destinationForTransport(item(baToScl), DESTINATIONS), 'd-sc');
  assert.equal(destinationForTransport(item(sclToCjc), DESTINATIONS), 'd-sp');
});

test('a volta no dia 27: San Pedro enquanto o 27 é da viagem; null se a viagem acaba antes', () => {
  assert.equal(destinationForTransport(item(cjcToScl), DESTINATIONS), 'd-sp');
  assert.equal(destinationForTransport(item(sclToGru), DESTINATIONS), 'd-sp');
  const endsOn26 = DESTINATIONS.map((d) => (d.id === 'd-sp' ? { ...d, dateEnd: '2026-11-26' } : d));
  assert.equal(destinationForTransport(item(sclToGru), endsOn26), null);
});

test('voo SP → Buenos Aires digitado à mão (aeroporto da base) cai em Buenos Aires', () => {
  const manual: MockVoucherFields = {
    type: 'voo',
    company: 'Aerolíneas Argentinas',
    flightNumber: 'AR 1241',
    origin: 'São Paulo – Guarulhos (GRU)',
    destination: 'Buenos Aires – Ezeiza (EZE)',
    departureAt: '14/11/2026 08:15',
    arrivalAt: '14/11/2026 11:05',
    locator: '',
    travelClass: '',
    baggage: '',
  };
  assert.equal(destinationForTransport(item(manual), DESTINATIONS), 'd-ba');
  // texto livre com o nome da cidade também vale
  assert.equal(destinationForTransport(item({ ...manual, destination: 'Buenos Aires' }), DESTINATIONS), 'd-ba');
});

test('carro alugado: o destino que inclui o dia da retirada', () => {
  const car = readTransportFile({ name: 'voucher-carro-santiago-vinadelmar.pdf' }, DESTINATIONS).legs[0];
  assert.equal(car.type, 'carro-locado');
  assert.equal(destinationForTransport(item(car), DESTINATIONS), 'd-sc');
  // sem data de retirada, viagem toda
  assert.equal(destinationForTransport(item({ ...car, pickupAt: '' } as MockVoucherFields), DESTINATIONS), null);
});

test('destinos mudam → destino do transporte recalculado; sem mudança, a mesma lista', () => {
  const items = withTransportDestinations([item(baToScl)], DESTINATIONS);
  assert.equal(items[0].destinationId, 'd-sc');
  assert.equal(withTransportDestinations(items, DESTINATIONS), items);
  assert.equal(withTransportDestinations(items, [DESTINATIONS[0]])[0].destinationId, 'd-ba');
});

test('trecho de comprovante: o que falta é só o custo', () => {
  assert.deepEqual(missingFromLeg(baToScl).map((f) => f.key), ['cost-amount']);
});

test('Custos: transporte com destino null entra em "Viagem toda"', () => {
  const back = { ...item(sclToGru, 't-volta', '1200'), destinationId: null };
  const there = { ...item(baToScl, 't-ida', '900'), destinationId: 'd-sc' };
  const entries = buildCostEntries({
    companions: [],
    formerCompanions: [],
    expenses: [],
    transportItems: [back, there],
    stayItems: [],
    otherItems: [],
    centralCostOverrides: [],
  });
  const ids = new Set(DESTINATIONS.map((d) => d.id));
  const whole = entries.filter((e) => isWholeTripEntry(e, ids)).map((e) => e.id);
  assert.deepEqual(whole, ['t-volta']);
  assert.equal(entries.find((e) => e.id === 't-ida')?.destinationId, 'd-sc');
});
