import type { TransportType } from '../context/TripContext';

/**
 * Campos que o comprovante de cada tipo de transporte poderia preencher, na ordem da tela
 * (ajustes-108). Num lugar só desde o ajustes-116: o formulário usa pra marcar o que faltou e a
 * lista usa pra guardar o que faltou nos trechos adicionados direto do card "Encontramos N trechos".
 * `idSuffix`: o fim do id do campo na tela (data + hora: a marca fica na data). O custo nunca vem
 * do arquivo.
 */
export interface TransportFieldDef {
  key: string;
  label: string;
  idSuffix?: string;
}

const COST: TransportFieldDef = { key: 'cost-amount', label: 'Custo' };

export const TRANSPORT_FILE_FIELDS: Record<TransportType, TransportFieldDef[]> = {
  voo: [
    { key: 'company', label: 'Companhia aérea' },
    { key: 'flight-number', label: 'Número do voo' },
    { key: 'origin', label: 'Origem' },
    { key: 'destination', label: 'Destino' },
    { key: 'departure', label: 'Partida', idSuffix: 'departure-date' },
    { key: 'arrival', label: 'Chegada', idSuffix: 'arrival-date' },
    { key: 'locator', label: 'Localizador' },
    { key: 'flight-class', label: 'Classe' },
    { key: 'baggage', label: 'Bagagem' },
    COST,
  ],
  onibus: [
    { key: 'company', label: 'Empresa' },
    { key: 'origin', label: 'Origem' },
    { key: 'destination', label: 'Destino' },
    { key: 'departure', label: 'Saída', idSuffix: 'departure-date' },
    { key: 'arrival', label: 'Chegada', idSuffix: 'arrival-date' },
    COST,
  ],
  trem: [
    { key: 'company', label: 'Operadora' },
    { key: 'train-number', label: 'Número do trem' },
    { key: 'origin', label: 'Embarque' },
    { key: 'destination', label: 'Desembarque' },
    { key: 'departure', label: 'Partida', idSuffix: 'departure-date' },
    { key: 'arrival', label: 'Chegada', idSuffix: 'arrival-date' },
    { key: 'travel-class', label: 'Classe' },
    { key: 'seat', label: 'Vagão e assento' },
    { key: 'booking-code', label: 'Código da reserva' },
    COST,
  ],
  'carro-locado': [
    { key: 'company', label: 'Locadora' },
    { key: 'vehicle-category', label: 'Categoria do veículo' },
    { key: 'pickup-location', label: 'Local de retirada' },
    { key: 'pickup-at', label: 'Retirada', idSuffix: 'pickup-at-date' },
    { key: 'dropoff-location', label: 'Local de devolução' },
    { key: 'dropoff-at', label: 'Devolução', idSuffix: 'dropoff-at-date' },
    COST,
  ],
};

/** os campos que dá pra ler de um trecho (sem o custo), pelas mesmas chaves de TRANSPORT_FILE_FIELDS */
type LegLike =
  | { type: 'voo'; company: string; flightNumber: string; origin: string; destination: string; departureAt: string; arrivalAt: string; locator: string; travelClass: string; baggage: string }
  | { type: 'onibus'; company: string; origin: string; destination: string; departureAt: string; arrivalAt: string }
  | { type: 'trem'; company: string; trainNumber: string; origin: string; destination: string; departureAt: string; arrivalAt: string; travelClass: string; seat: string; bookingCode: string }
  | { type: 'carro-locado'; company: string; vehicleCategory: string; pickupLocation: string; pickupAt: string; dropoffLocation: string; dropoffAt: string };

export function transportFieldValues(leg: LegLike): Record<string, string> {
  switch (leg.type) {
    case 'voo':
      return {
        company: leg.company,
        'flight-number': leg.flightNumber,
        origin: leg.origin,
        destination: leg.destination,
        departure: leg.departureAt,
        arrival: leg.arrivalAt,
        locator: leg.locator,
        'flight-class': leg.travelClass,
        baggage: leg.baggage,
      };
    case 'onibus':
      return {
        company: leg.company,
        origin: leg.origin,
        destination: leg.destination,
        departure: leg.departureAt,
        arrival: leg.arrivalAt,
      };
    case 'trem':
      return {
        company: leg.company,
        'train-number': leg.trainNumber,
        origin: leg.origin,
        destination: leg.destination,
        departure: leg.departureAt,
        arrival: leg.arrivalAt,
        'travel-class': leg.travelClass,
        seat: leg.seat,
        'booking-code': leg.bookingCode,
      };
    case 'carro-locado':
      return {
        company: leg.company,
        'vehicle-category': leg.vehicleCategory,
        'pickup-location': leg.pickupLocation,
        'pickup-at': leg.pickupAt,
        'dropoff-location': leg.dropoffLocation,
        'dropoff-at': leg.dropoffAt,
      };
  }
}

/** campos que o arquivo não trouxe num trecho (o custo sempre entra: comprovante não diz quanto a pessoa pagou) */
export function missingFromLeg(leg: LegLike): TransportFieldDef[] {
  const values = transportFieldValues(leg);
  return TRANSPORT_FILE_FIELDS[leg.type].filter((f) => (values[f.key] ?? '').trim() === '');
}
