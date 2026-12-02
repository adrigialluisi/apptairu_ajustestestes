import {
  EXAMPLE_TRAVELERS,
  photosOfStop,
  travelerById,
  type ExamplePastTrip,
  type ExamplePhoto,
  type PastTripCity,
  type PastTripReservation,
  type PastTripStop,
  type PastTripStopKind,
} from '../data/examplePastTrips';
import { haversineKm } from './geo';
import pastTripRates from '../data/pastTripRates.json';
import { formatMoney, RATES_AS_OF, toBRL } from './money';
import { daysBetween } from './itinerary';

export { haversineKm };

/** Soma das distâncias em linha reta, na ordem do roteiro. */
export function pathKm(points: { lat: number; lng: number }[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += haversineKm(points[i - 1], points[i]);
  return total;
}

export function allStops(trip: ExamplePastTrip): PastTripStop[] {
  return (trip.cities ?? []).flatMap((c) => c.stops);
}

/** Dias da viagem, inclusive (10/05 a 18/05 = 9 dias). */
export function tripDayCount(trip: ExamplePastTrip): number {
  return daysBetween(trip.startISO, trip.endISO);
}

/** Número do dia (1-based) de uma data dentro da viagem. */
export function dayNumberOf(trip: ExamplePastTrip, dayISO: string): number {
  return daysBetween(trip.startISO, dayISO);
}

/** Dias (ISO, em ordem) em que houve parada nessa cidade. */
export function cityDays(city: PastTripCity): string[] {
  return [...new Set(city.stops.map((s) => s.dayISO))].sort();
}

export function stopsByDay(city: PastTripCity): { dayISO: string; stops: PastTripStop[] }[] {
  return cityDays(city).map((dayISO) => ({ dayISO, stops: city.stops.filter((s) => s.dayISO === dayISO) }));
}

/** Dia com mais paradas na viagem toda (empate: o primeiro). */
export function busiestDay(trip: ExamplePastTrip): { dayISO: string; city: string; count: number } | null {
  let best: { dayISO: string; city: string; count: number } | null = null;
  for (const city of trip.cities ?? []) {
    for (const { dayISO, stops } of stopsByDay(city)) {
      if (!best || stops.length > best.count) best = { dayISO, city: city.city, count: stops.length };
    }
  }
  return best;
}

/** "1.234 km" / "18 km" — arredondado, nunca casa decimal (é estimativa em linha reta). */
export function formatKm(km: number): string {
  return `${Math.round(km).toLocaleString('pt-BR')} km`;
}

// ---------- tipos de item e custos (docs/ajustes-77-memoria-restaurantes-eventos-precos.md) ----------

export const STOP_KIND_LABEL: Record<PastTripStopKind, string> = {
  lugar: 'Lugar',
  restaurante: 'Restaurante',
  evento: 'Evento',
};

/** Rótulo do custo por tipo, no plural, pro resumo "Quanto custou". */
export const STOP_KIND_COST_LABEL: Record<PastTripStopKind, string> = {
  lugar: 'Passeios e ingressos',
  restaurante: 'Restaurantes',
  evento: 'Eventos',
};

export const STOP_KINDS: PastTripStopKind[] = ['lugar', 'restaurante', 'evento'];

/**
 * A recordação (stories) usa só os LUGARES — restaurantes e eventos ficam na
 * memória (tela da viagem passada), não na história (pedido da Adriana, ajustes-77).
 */
export function withPlacesOnly<T extends ExamplePastTrip & { cities: PastTripCity[] }>(trip: T): T {
  return { ...trip, cities: trip.cities.map((c) => ({ ...c, stops: c.stops.filter((s) => s.kind === 'lugar') })) };
}

export function countKind(stops: PastTripStop[], kind: PastTripStopKind): number {
  return stops.filter((s) => s.kind === kind).length;
}

export interface CostSummary {
  /** em EUR */
  total: number;
  byKind: { kind: PastTripStopKind; total: number; count: number }[];
  perPerson: number;
}

export function costSummary(stops: PastTripStop[], travelers: number): CostSummary {
  const total = stops.reduce((sum, s) => sum + s.cost, 0);
  const byKind = STOP_KINDS.map((kind) => {
    const list = stops.filter((s) => s.kind === kind);
    return { kind, total: list.reduce((sum, s) => sum + s.cost, 0), count: list.length };
  }).filter((k) => k.count > 0);
  return { total, byKind, perPerson: travelers > 0 ? total / travelers : total };
}

/** Total e por pessoa da viagem toda — a mesma conta do topo e do bloco "Quanto custou" (ajustes-107). */
export function tripCostSummary(trip: ExamplePastTrip): CostSummary {
  return costSummary(allStops(trip), trip.travelers);
}

/**
 * Onde fica o lugar (ajustes-118, que tira a descrição e o custo do álbum e da recordação):
 * "Baixa · Lisboa"; no evento, o local ("LAV – Lisboa ao Vivo · Lisboa", sem o bairro depois da
 * vírgula); lugar em outra cidade da região (o nome já diz "· Sintra") mostra só ela; sem bairro, a
 * cidade. A mesma função na aba Roteiro e no "O dia mais cheio" da recordação.
 */
export function stopLocation(stop: PastTripStop, cityName: string): string {
  if (!stop.neighborhood) return cityName;
  if (stop.name.endsWith(`· ${stop.neighborhood}`)) return stop.neighborhood;
  const where = stop.kind === 'evento' ? stop.neighborhood.split(',')[0].trim() : stop.neighborhood;
  return `${where} · ${cityName}`;
}

/** "€ 54,00" ou "Grátis" — o custo de um lugar no detalhe por dia da aba Custos (ajustes-118) */
export function stopCostLabel(stop: PastTripStop): string {
  return stop.cost === 0 ? 'Grátis' : formatMoney(stop.cost, 'EUR');
}

export function sumCost(stops: PastTripStop[]): number {
  return stops.reduce((sum, s) => sum + s.cost, 0);
}

// ---------- fotos do grupo nas paradas (docs/ajustes-78-... e ajustes-79-fotos-do-grupo-na-recordacao.md) ----------

/** Fotos de exemplo de uma cidade, na ordem do roteiro (dia → parada → foto 1, 2). */
export function photosOfCity(city: PastTripCity): ExamplePhoto[] {
  return city.stops.flatMap((s) => photosOfStop(s.id));
}

/** Nome curto: "você" pra quem está usando o app, primeiro nome pros outros. */
export function shortName(travelerId: string): string {
  if (travelerId === 'voce') return 'você';
  return travelerById(travelerId)?.name.split(' ')[0] ?? '';
}

/** "Camila e você" / "você, Camila e Bruno" — sem repetir; "você" no fim, ou no começo com `youFirst`. */
export function peopleLabel(travelerIds: string[], youFirst = false): string {
  const unique = new Set(travelerIds);
  const others = EXAMPLE_TRAVELERS.filter((t) => t.id !== 'voce' && unique.has(t.id)).map((t) => shortName(t.id));
  const names = unique.has('voce') ? (youFirst ? ['você', ...others] : [...others, 'você']) : others;
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** "Fotos de Camila e você" (embaixo das fotos da parada) / "Fotos de você, Camila e Bruno" (fecho da história). */
export function photosByLabel(travelerIds: string[], youFirst = false): string {
  return `Fotos de ${peopleLabel(travelerIds, youFirst)}`;
}

/**
 * Seleção sugerida ao abrir "Gerar recordação" (ajustes-79): até `max` fotos,
 * na ordem do roteiro, pegando a próxima foto ainda não marcada de uma pessoa
 * diferente da anterior — e, quando dá, de um lugar que ainda não entrou —, pra
 * a história já mostrar o grupo todo e o máximo de lugares.
 */
export function suggestedSelection(photos: ExamplePhoto[], max: number): string[] {
  const picked: ExamplePhoto[] = [];
  const usedStops = new Set<string>();
  let last: string | null = null;
  while (picked.length < Math.min(max, photos.length)) {
    const rest = photos.filter((p) => !picked.includes(p));
    const next =
      rest.find((p) => p.addedBy !== last && !usedStops.has(p.stopId)) ??
      rest.find((p) => !usedStops.has(p.stopId)) ??
      rest.find((p) => p.addedBy !== last) ??
      rest[0];
    picked.push(next);
    usedStops.add(next.stopId);
    last = next.addedBy;
  }
  return photos.filter((p) => picked.includes(p)).map((p) => p.id);
}

// ---------- reservas da viagem passada (ajustes-112) ----------

/** ingresso ligado a uma parada: o valor já está na parada e não soma de novo */
export function reservationCountsInTotal(r: PastTripReservation): boolean {
  return !(r.kind === 'ingresso' && r.stopId);
}

/** valor e o que ele cobre: o da reserva, ou — no ingresso com parada — o da parada */
export function reservationCost(trip: ExamplePastTrip, r: PastTripReservation): { cost: number; note?: string } {
  if (r.kind === 'ingresso' && r.stopId) {
    const stop = allStops(trip).find((s) => s.id === r.stopId);
    if (stop) return { cost: stop.cost, note: stop.costNote };
  }
  return { cost: r.cost, note: r.costNote };
}

/** noites entre check-in e check-out (hospedagem) */
export function nightsOf(r: PastTripReservation): number {
  if (!r.endISO) return 0;
  return Math.round((Date.parse(`${r.endISO}T12:00:00Z`) - Date.parse(`${r.startISO}T12:00:00Z`)) / 86_400_000);
}

/**
 * Total da viagem (ajustes-112): o que foi pago no roteiro (paradas, ajustes-77) + as reservas que
 * não são ingresso de parada (voos, trem, hospedagem) — sem contar o ingresso duas vezes.
 */
export function tripTotalCost(trip: ExamplePastTrip): {
  itinerary: number;
  reservations: number;
  total: number;
  perPerson: number;
} {
  const itinerary = sumCost(allStops(trip));
  const reservations = (trip.reservations ?? []).filter(reservationCountsInTotal).reduce((sum, r) => sum + r.cost, 0);
  const total = itinerary + reservations;
  return { itinerary, reservations, total, perPerson: trip.travelers > 0 ? total / trip.travelers : total };
}

/** nome do tipo de reserva, no singular */
export const RESERVATION_KIND_LABEL: Record<PastTripReservation['kind'], string> = {
  voo: 'Voo',
  trem: 'Trem',
  hospedagem: 'Hospedagem',
  ingresso: 'Ingresso',
};

/** "10 a 14/05 · 4 noites" · "09/05 · chega 10/05" · "10/05 · 16h" */
export function reservationDates(r: PastTripReservation): string {
  const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  if (r.kind === 'hospedagem' && r.endISO) {
    const n = nightsOf(r);
    const range =
      r.startISO.slice(5, 7) === r.endISO.slice(5, 7) ? `${r.startISO.slice(8, 10)} a ${dm(r.endISO)}` : `${dm(r.startISO)} a ${dm(r.endISO)}`;
    return `${range} · ${n} ${n === 1 ? 'noite' : 'noites'}`;
  }
  const parts = [dm(r.startISO)];
  if (r.endISO && r.endISO !== r.startISO) parts.push(`chega ${dm(r.endISO)}`);
  if (r.time) parts.push(r.time);
  return parts.join(' · ');
}

// ---------- custos em reais: na época da viagem × cotação fixa do app (docs/ajustes-120-...md) ----------

export interface PastTripRate {
  currency: string;
  /** R$ por 1 unidade da moeda, média da época da viagem */
  rateBRL: number;
  periodLabel: string;
  sourceLabel: string;
}

const PAST_TRIP_RATES: Record<string, PastTripRate> = pastTripRates.trips;

/** Cotação da época de uma viagem passada (src/data/pastTripRates.json); null se não houver. */
export function pastTripRate(tripId: string): PastTripRate | null {
  return PAST_TRIP_RATES[tripId] ?? null;
}

/** valor na moeda da viagem → R$ pela cotação da época */
export function toBRLAtTrip(amount: number, rate: PastTripRate): number {
  return amount * rate.rateBRL;
}

export interface BRLComparison {
  /** total em R$ pela cotação da época */
  thenBRL: number;
  /** total em R$ pela cotação fixa do app (RATES_AS_OF) — nunca chamar de "hoje" sem a data */
  nowBRL: number;
  /** R$ por 1 unidade da moeda na cotação do app */
  nowRateBRL: number;
  /** nowBRL − thenBRL */
  diffBRL: number;
  /** diferença em % do valor na época */
  diffPct: number;
  /** a data da cotação do app, "02/10/2026" */
  nowAsOf: string;
}

/** Total na época × total com a cotação fixa do app. null se a moeda não tiver cotação no app. */
export function compareBRL(amount: number, rate: PastTripRate): BRLComparison | null {
  const nowRateBRL = toBRL(1, rate.currency);
  if (nowRateBRL === null) return null;
  const thenBRL = toBRLAtTrip(amount, rate);
  const nowBRL = amount * nowRateBRL;
  const diffBRL = nowBRL - thenBRL;
  return { thenBRL, nowBRL, nowRateBRL, diffBRL, diffPct: thenBRL > 0 ? (diffBRL / thenBRL) * 100 : 0, nowAsOf: RATES_AS_OF };
}

/** "A mesma viagem custaria R$ 675,11 a mais (+1,1%)" · "… a menos (−2,3%)" · menos de R$ 1: "Custaria praticamente o mesmo hoje." */
export function brlDiffSentence(c: BRLComparison): string {
  if (Math.abs(c.diffBRL) < 1) return 'Custaria praticamente o mesmo hoje.';
  const pct = Math.abs(c.diffPct).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const up = c.diffBRL > 0;
  return `A mesma viagem custaria ${formatMoney(Math.abs(c.diffBRL), 'BRL')} a ${up ? 'mais' : 'menos'} (${up ? '+' : '−'}${pct}%)`;
}
