import type { TransportItem, TripDestination } from '../context/TripContext';
import { airportFromValue } from '../data/index';

/*
  De qual destino é um transporte (ajustes-116). A pessoa não escolhe mais: a aba Transporte é uma
  lista única e o app calcula o destino, que só serve pra agrupar o custo em Custos. Ordem:
  1. destino cuja cidade é a de CHEGADA do trecho e cujas datas incluem o dia da chegada;
  2. senão, destino cujas datas incluem o dia da SAÍDA (de preferência o da cidade de origem);
  3. senão, null = viagem toda (ex.: o voo de volta depois do último dia).
  Carro alugado: o destino que inclui o dia da retirada (de preferência o da cidade do local de retirada).
  Módulo puro, testado em transportDestination.test.ts.
*/

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** "dd/mm/aaaa hh:mm" → "aaaa-mm-dd" (só a data) */
function dayOf(value: string): string | null {
  const m = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** o texto (aeroporto da base, ou nome solto) é da cidade do destino? */
function isInCity(text: string, d: TripDestination): boolean {
  if (!text.trim()) return false;
  const airport = airportFromValue(text);
  if (airport) return airport.cityId === d.cityId || !!airport.nearCityIds?.includes(d.cityId);
  return normalize(text).includes(normalize(d.city));
}

function covers(d: TripDestination, dayISO: string): boolean {
  return !!d.dateStart && !!d.dateEnd && d.dateStart <= dayISO && dayISO <= d.dateEnd;
}

/** destino que inclui o dia, preferindo o da cidade do texto */
function byDay(destinations: TripDestination[], dayISO: string | null, place: string): string | null {
  if (!dayISO) return null;
  const onDay = destinations.filter((d) => covers(d, dayISO));
  return (onDay.find((d) => isInCity(place, d)) ?? onDay[0])?.id ?? null;
}

export function destinationForTransport(item: TransportItem, destinations: TripDestination[]): string | null {
  if (item.type === 'carro-locado') return byDay(destinations, dayOf(item.pickupAt), item.pickupLocation);

  const arrivalDay = dayOf(item.arrivalAt) ?? dayOf(item.departureAt);
  if (arrivalDay) {
    const arriving = destinations.find((d) => isInCity(item.destination, d) && covers(d, arrivalDay));
    if (arriving) return arriving.id;
  }
  return byDay(destinations, dayOf(item.departureAt), item.origin);
}

/** recalcula o destino de todos; devolve a mesma lista se nada mudou (pra não redesenhar à toa) */
export function withTransportDestinations(items: TransportItem[], destinations: TripDestination[]): TransportItem[] {
  let changed = false;
  const next = items.map((t) => {
    const destinationId = destinationForTransport(t, destinations);
    if (destinationId === t.destinationId) return t;
    changed = true;
    return { ...t, destinationId };
  });
  return changed ? next : items;
}
