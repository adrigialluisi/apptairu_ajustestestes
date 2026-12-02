/*
  Teste da viagem passada de exemplo (ajustes-107): o custo do topo (total e por pessoa, a mesma
  conta do bloco "Quanto custou") e a descrição de todo lugar das viagens com roteiro. Lisboa + Porto:
  30 itens somando € 986,90, divididos por 3 viajantes.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE_PAST_TRIPS, getExamplePastTrip } from '../data/examplePastTrips.ts';
import {
  allStops,
  brlDiffSentence,
  compareBRL,
  pastTripRate,
  toBRLAtTrip,
  nightsOf,
  reservationCost,
  reservationCountsInTotal,
  reservationDates,
  stopCostLabel,
  stopLocation,
  tripCostSummary,
  tripTotalCost,
} from './pastTrip.ts';
import { toBRL as moneyToBRL } from './money.ts';

test('total e por pessoa da viagem de exemplo Lisboa + Porto', () => {
  const trip = getExamplePastTrip('exemplo-2');
  assert.ok(trip?.cities);
  const costs = tripCostSummary(trip);
  assert.equal(allStops(trip).length, 30);
  assert.equal(Math.round(costs.total * 100), 98690);
  assert.equal(trip.travelers, 3);
  assert.equal(Math.round(costs.perPerson * 100), 32897);
  // o detalhe por tipo soma o mesmo total
  const byKind = costs.byKind.reduce((sum, k) => sum + k.total, 0);
  assert.equal(Math.round(byKind * 100), 98690);
});

test('todo lugar das viagens com roteiro tem descrição', () => {
  const withItinerary = EXAMPLE_PAST_TRIPS.filter((t) => t.cities);
  assert.ok(withItinerary.length > 0);
  for (const trip of withItinerary) {
    for (const stop of allStops(trip)) {
      assert.ok(stop.description.trim().length > 0, `${stop.id} sem descrição`);
    }
  }
});

test('localização: bairro · cidade, local do evento e cidade vizinha (ajustes-118)', () => {
  const trip = getExamplePastTrip('exemplo-2');
  assert.ok(trip?.cities);
  const lisboa = trip.cities.find((c) => c.id === 'lisboa');
  assert.ok(lisboa);
  const byId = (id: string) => lisboa.stops.find((s) => s.id === id)!;
  const nbsp = (s: string) => s.replace(/\u00a0/g, ' ');
  assert.equal(stopLocation(byId('lis-rua-augusta'), 'Lisboa'), 'Baixa · Lisboa');
  // evento: o local, sem o bairro depois da vírgula
  assert.equal(stopLocation(byId('lis-termometro'), 'Lisboa'), 'LAV – Lisboa ao Vivo · Lisboa');
  // Sintra é outra cidade (o nome já diz "· Sintra"): não vira "Sintra · Lisboa"
  assert.equal(stopLocation(byId('lis-pena'), 'Lisboa'), 'Sintra');
  assert.equal(nbsp(stopCostLabel(byId('lis-jeronimos'))), '€ 54,00');
  assert.equal(stopCostLabel(byId('lis-comercio')), 'Grátis');
});

/*
  Reservas (ajustes-112): o total = paradas + reservas que não são ingresso de parada. Voos € 2.700
  + € 2.640, trem € 93, hotéis € 2.000 + € 1.760 = € 9.193; com o roteiro (€ 986,90), € 10.179,90.
*/
test('total com reservas: paradas + voos, trem e hospedagem; ingresso não soma duas vezes', () => {
  const trip = getExamplePastTrip('exemplo-2');
  assert.ok(trip?.reservations);
  assert.equal(trip.reservations.length, 9);
  const t = tripTotalCost(trip);
  assert.equal(Math.round(t.itinerary * 100), 98690, 'o roteiro continua o mesmo');
  assert.equal(Math.round(t.reservations * 100), 919300);
  assert.equal(Math.round(t.total * 100), 1017990);
  assert.equal(Math.round(t.perPerson * 100), 339330);

  // ingresso com parada: mostra o valor da parada, mas não entra na soma das reservas
  const pena = trip.reservations.find((r) => r.id === 'res-pena')!;
  assert.equal(reservationCountsInTotal(pena), false);
  assert.deepEqual(reservationCost(trip, pena), { cost: 60, note: '3 ingressos' });
  const sumNonTicket = trip.reservations.filter((r) => r.kind !== 'ingresso').reduce((s, r) => s + r.cost, 0);
  assert.equal(t.reservations, sumNonTicket);

  // um ingresso SEM parada somaria o próprio valor
  const loose = { ...pena, id: 'solto', stopId: undefined, cost: 20 };
  const withLoose = { ...trip, reservations: [...trip.reservations, loose] };
  assert.equal(Math.round(tripTotalCost(withLoose).total * 100), 1017990 + 2000);
  // a viagem sem reservas (Réveillon) fica igual ao roteiro
  assert.equal(tripTotalCost({ ...trip, reservations: undefined }).total, tripCostSummary(trip).total);
});

test('hotel de Lisboa: nome, endereço, 10 a 14/05 e 4 noites; voo sem número inventado', () => {
  const trip = getExamplePastTrip('exemplo-2');
  const hotel = trip!.reservations!.find((r) => r.id === 'res-hotel-lisboa')!;
  assert.equal(hotel.title, 'Hotel Avenida Palace');
  assert.equal(hotel.detail, 'Rua 1º de Dezembro, 123, Baixa, Lisboa');
  assert.equal(nightsOf(hotel), 4);
  assert.equal(reservationDates(hotel), '10 a 14/05 · 4 noites');
  for (const r of trip!.reservations!.filter((x) => x.kind === 'voo')) {
    assert.ok(!/\b[A-Z]{2}\s?\d{2,4}\b/.test(`${r.title} ${r.detail}`), `${r.id} com número de voo`);
  }
});

// ---------- ajuste 120: custos em reais na época e com a cotação do app ----------

test('cotação da época: Aniversário de 30 anos em EUR a R$ 5,8003 (PTAX, maio/2026)', () => {
  const rate = pastTripRate('exemplo-2');
  assert.ok(rate);
  assert.equal(rate.currency, 'EUR');
  assert.equal(rate.rateBRL, 5.8003);
  assert.equal(rate.periodLabel, 'maio/2026');
  assert.equal(pastTripRate('nao-existe'), null);
});

test('total em reais na época e com a cotação fixa do app, e a diferença', () => {
  const trip = getExamplePastTrip('exemplo-2');
  assert.ok(trip);
  const rate = pastTripRate('exemplo-2');
  assert.ok(rate);
  const { total } = tripTotalCost(trip);
  const c = compareBRL(total, rate);
  assert.ok(c);
  assert.ok(Math.abs(c.thenBRL - total * 5.8003) < 1e-6);
  assert.ok(Math.abs(toBRLAtTrip(total, rate) - total * 5.8003) < 1e-6);
  const now = moneyToBRL(total, 'EUR');
  assert.ok(now !== null && Math.abs(c.nowBRL - now) < 1e-6);
  assert.ok(Math.abs(c.diffBRL - (c.nowBRL - c.thenBRL)) < 1e-6);
  assert.ok(Math.abs(c.diffPct - (c.diffBRL / c.thenBRL) * 100) < 1e-9);
  assert.equal(c.nowAsOf, '02/10/2026');
});

test('frase da diferença muda com o sinal', () => {
  const rate = { currency: 'EUR', rateBRL: 5.8003, periodLabel: 'maio/2026', sourceLabel: 'PTAX' };
  const c = compareBRL(1000, rate);
  assert.ok(c);
  const nbsp = (s: string) => s.replace(/\u00a0/g, ' ');
  // a mais
  assert.equal(nbsp(brlDiffSentence({ ...c, diffBRL: 675.11, diffPct: 1.143 })), 'A mesma viagem custaria R$ 675,11 a mais (+1,1%)');
  // a menos
  assert.equal(nbsp(brlDiffSentence({ ...c, diffBRL: -120.5, diffPct: -2.34 })), 'A mesma viagem custaria R$ 120,50 a menos (−2,3%)');
  // igual (menos de R$ 1)
  assert.equal(brlDiffSentence({ ...c, diffBRL: 0.4, diffPct: 0.01 }), 'Custaria praticamente o mesmo hoje.');
  // o sinal real da cotação de hoje: o euro subiu desde maio
  assert.ok(c.diffBRL > 0);
  assert.match(brlDiffSentence(c), /a mais/);
});
