import { Bus, Car, Plane, TrainFront, type LucideIcon } from 'lucide-react';
import type { TransportItem, TransportType } from '../context/TripContext';
import { airportFromValue } from '../data/index';

const TYPE_LABELS: Record<TransportType, string> = {
  voo: 'Voo',
  onibus: 'Ônibus',
  trem: 'Trem',
  // "Carro alugado" desde o ajustes-116 (o valor interno 'carro-locado' não muda)
  'carro-locado': 'Carro alugado',
};

const TYPE_ICONS: Record<TransportType, LucideIcon> = {
  voo: Plane,
  onibus: Bus,
  trem: TrainFront,
  'carro-locado': Car,
};

export function transportTypeLabel(type: TransportType): string {
  return TYPE_LABELS[type];
}

export function transportTypeIcon(type: TransportType): LucideIcon {
  return TYPE_ICONS[type];
}

/** Linha de título do card — tipo + identificador principal (nunca custo). */
export function transportItemTitle(item: TransportItem): string {
  switch (item.type) {
    case 'voo':
      return [item.company, item.flightNumber].filter(Boolean).join(' ') || 'Voo';
    case 'onibus':
      return item.company || 'Ônibus';
    case 'trem':
      return [item.company, item.trainNumber].filter(Boolean).join(' · ') || 'Trem';
    case 'carro-locado':
      return [item.company, item.vehicleCategory].filter(Boolean).join(' — ') || 'Carro alugado';
  }
}

/** Origem / destino / "data · hh:mm – hh:mm" — comum a voo, ônibus e trem. */
function routeRows(
  item: { origin: string; destination: string; departureAt: string; arrivalAt: string },
  originPrefix: string,
  destinationPrefix: string,
): string[] {
  const rows: string[] = [];
  if (item.origin) rows.push(`${originPrefix}${item.origin}`);
  if (item.destination) rows.push(`${destinationPrefix}${item.destination}`);
  const depParts = item.departureAt.trim().split(' ');
  const arrParts = item.arrivalAt.trim().split(' ');
  const date = depParts[0] || arrParts[0] || '';
  const depTime = depParts.slice(1).join(' ');
  // chegada em outro dia (pernoite — a data de chegada é editável desde o ajustes-86): mostra a data dela
  const arrDate = arrParts[0] && depParts[0] && arrParts[0] !== depParts[0] ? `${arrParts[0].slice(0, 5)} ` : '';
  const arrTime = arrParts.slice(1).join(' ') ? `${arrDate}${arrParts.slice(1).join(' ')}` : '';
  const timeRange = [depTime, arrTime].filter(Boolean).join(' – ');
  if (date || timeRange) rows.push([date, timeRange].filter(Boolean).join(' · '));
  return rows;
}

/**
 * Linhas de detalhe do card — nunca inclui custo. Partida e chegada ficam
 * numa linha só ("22/11/2026 · 14:00 – 16:20"); se a chegada for em outro
 * dia, a data dela entra antes da hora ("… – 23/11 06:10").
 */
export function transportItemDetailRows(item: TransportItem): string[] {
  switch (item.type) {
    case 'voo': {
      // o localizador tem linha própria, em destaque, no cartão (TransportItemCard)
      const rows = routeRows(item, 'Saída: ', 'Chegada: ');
      const classAndBaggage = [item.travelClass, item.baggage && `Bagagem: ${item.baggage}`].filter(Boolean).join(' · ');
      if (classAndBaggage) rows.push(classAndBaggage);
      return rows.length ? rows : ['Detalhes a preencher'];
    }
    case 'onibus': {
      const rows = routeRows(item, 'Saída: ', 'Chegada: ');
      return rows.length ? rows : ['Detalhes a preencher'];
    }
    case 'trem': {
      const rows = routeRows(item, 'Embarque: ', 'Desembarque: ');
      const classAndSeat = [item.travelClass, item.seat].filter(Boolean).join(' · ');
      if (classAndSeat) rows.push(classAndSeat);
      return rows.length ? rows : ['Detalhes a preencher'];
    }
    case 'carro-locado': {
      const rows: string[] = [];
      if (item.pickupLocation || item.pickupAt) {
        rows.push(`Retirada: ${[item.pickupLocation, item.pickupAt].filter(Boolean).join(' — ')}`);
      }
      if (item.dropoffLocation || item.dropoffAt) {
        rows.push(`Devolução: ${[item.dropoffLocation, item.dropoffAt].filter(Boolean).join(' — ')}`);
      }
      return rows.length ? rows : ['Detalhes a preencher'];
    }
  }
}

/** "Buenos Aires (EZE)" pra aeroporto da base; texto livre fica como está */
export function transportPlaceLabel(value: string): string {
  const airport = airportFromValue(value);
  return airport ? `${airport.city} (${airport.iata})` : value.trim();
}

/** só a cidade: "Buenos Aires" pra aeroporto da base; texto livre fica como está */
function placeCity(value: string): string {
  return airportFromValue(value)?.city ?? value.trim();
}

/**
 * O trecho, no topo do card da lista única (ajustes-116): "Buenos Aires → Santiago".
 * Carro alugado: o local de retirada (e o de devolução, se for outro). Vazio se nada foi preenchido.
 */
export function transportRouteLabel(item: TransportItem): string {
  if (item.type === 'carro-locado') {
    const from = item.pickupLocation.trim();
    const to = item.dropoffLocation.trim();
    return to && to !== from ? `${from || '?'} → ${to}` : from;
  }
  const from = placeCity(item.origin);
  const to = placeCity(item.destination);
  if (!from && !to) return '';
  return `${from || '?'} → ${to || '?'}`;
}

/** "dd/mm/aaaa hh:mm" da saída (carro: retirada) → chave de ordenação "aaaa-mm-dd hh:mm"; sem data, null */
export function transportSortKey(item: TransportItem): string | null {
  const when = item.type === 'carro-locado' ? item.pickupAt : item.departureAt;
  const m = when.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):?(\d{2}))?/);
  if (!m) return null;
  const time = m[4] ? `${m[4].padStart(2, '0')}:${m[5]}` : '99:99';
  return `${m[3]}-${m[2]}-${m[1]} ${time}`;
}
