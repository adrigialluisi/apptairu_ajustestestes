/*
  Viagem do cenário fixo (ajustes-121, revisão 06/dez/2026): o que "Ver como convidado" monta antes
  de trocar a perspectiva quando a viagem ainda não tem destino com datas — a Marina sempre vê uma
  viagem completa. Só dado que já existe no projeto: cidades do cities.json, lugares do places.json,
  reservas dos vouchers de exemplo (mockVouchers.ts, que apontam pro hotels.json). Nada inventado:
  os vouchers não trazem valor, então o custo das reservas fica vazio, como quando a pessoa envia o
  arquivo. O voo de ida (AR 1241) não tem voucher e fica de fora.

  Cenário: ../Instrucoes/15-roteiro-teste-usabilidade-mes2.md ("Latam", 14 a 27/11/2026) e o perfil
  da seção 1b. Módulo puro (só `import type` do TripContext), testado em mockScenarioTrip.test.ts.
*/
import type {
  QuizAnswers,
  StayItem,
  TransportItem,
  TripDestination,
  TripPlaceSelection,
} from '../context/TripContext';
import { destinationForTransport } from '../utils/transportDestination';
import { cities, getPlaceById } from './index';
import { MOCK_STAY_VOUCHERS, readTransportFile } from './mockVouchers';

export const SCENARIO_TRIP_NAME = 'Latam';

const SCENARIO_DESTINATIONS: { cityId: string; dateStart: string; dateEnd: string }[] = [
  { cityId: 'buenos-aires-ar', dateStart: '2026-11-14', dateEnd: '2026-11-19' },
  { cityId: 'santiago-cl', dateStart: '2026-11-19', dateEnd: '2026-11-23' },
  { cityId: 'san-pedro-de-atacama-cl', dateStart: '2026-11-23', dateEnd: '2026-11-27' },
];

/**
 * Perfil da seção 1b do roteiro: clássicos e fora do roteiro, nem corrida nem parada, nem mochilão
 * nem luxo (Confortável, como no teste de 26/out), três amigos, comer bem, história e museus,
 * natureza, primeira vez de todo mundo.
 */
export const SCENARIO_QUIZ: QuizAnswers = {
  discovery: ['turistico', 'fora-do-circuito'],
  rhythm: 'moderado',
  budget: 'confortavel',
  companionType: ['amigos'],
  interests: ['gastronomia', 'cultura', 'natureza'],
  knowsDestination: 'nao',
};

/** vouchers de exemplo em ordem de saída: voos, trem, carro e transfer (o de volta tem 2 trechos) */
export const SCENARIO_TRANSPORT_FILES = [
  'voucher-trem-buenosaires-tigre.pdf',
  'voucher-voo-buenosaires-santiago.pdf',
  'voucher-carro-santiago-vinadelmar.pdf',
  'voucher-voo-santiago-calama.pdf',
  'voucher-transfer-calama-sanpedro.pdf',
  'voucher-voo-volta-calama-saopaulo.pdf',
];

/** hospedagem de cada cidade, pelos vouchers de exemplo (hotéis do hotels.json) */
export const SCENARIO_STAY_FILES: Record<string, string> = {
  'buenos-aires-ar': 'voucher-hotel-buenosaires-magnolia.pdf',
  'santiago-cl': 'voucher-hotel-santiago-cumbreslastarria.pdf',
  'san-pedro-de-atacama-cl': 'voucher-pousada-sanpedro-casasolcor.pdf',
};

/**
 * Lugares que a organizadora já escolheu (places.json), por cidade. Nenhum é dos que a Marina e o
 * Rodrigo trazem na simulação nem das reservas deles (mockCompanions.ts), pra as novidades
 * continuarem aparecendo como deles.
 */
export const SCENARIO_ORGANIZER_PLACES: Record<string, string[]> = {
  'buenos-aires-ar': ['ba-malba', 'ba-recoleta-cemiterio', 'ba-feria-san-telmo'],
  'santiago-cl': ['sc-palacio-la-moneda', 'sc-museu-precolombino', 'sc-cerro-san-cristobal'],
  'san-pedro-de-atacama-cl': ['atc-pukara-de-quitor', 'atc-iglesia-san-pedro'],
};

export interface ScenarioTrip {
  name: string;
  destinations: TripDestination[];
  quiz: QuizAnswers;
  transportItems: TransportItem[];
  stayItems: StayItem[];
  selectedPlaces: TripPlaceSelection[];
}

function defaultId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** monta a viagem do cenário; `newId` só existe pro teste ter ids previsíveis */
export function buildScenarioTrip(newId: (prefix: string) => string = defaultId): ScenarioTrip {
  const destinations: TripDestination[] = SCENARIO_DESTINATIONS.map((d) => {
    const city = cities.find((c) => c.id === d.cityId);
    if (!city) throw new Error(`cidade do cenário fora do cities.json: ${d.cityId}`);
    return {
      id: newId(d.cityId),
      cityId: city.id,
      city: city.city,
      country: city.country,
      currencyCode: city.currencyCode,
      dateStart: d.dateStart,
      dateEnd: d.dateEnd,
    };
  });

  const transportItems: TransportItem[] = SCENARIO_TRANSPORT_FILES.flatMap((fileName) =>
    readTransportFile({ name: fileName }, destinations).legs.map((leg): TransportItem => {
      const item = {
        ...leg,
        id: newId('transporte'),
        destinationId: null,
        costAmount: '',
        costCurrencyCode: 'BRL',
        voucherFileName: fileName,
      } as TransportItem;
      return { ...item, destinationId: destinationForTransport(item, destinations) };
    }),
  );

  const stayItems: StayItem[] = destinations.map((d) => {
    const fileName = SCENARIO_STAY_FILES[d.cityId];
    return {
      ...MOCK_STAY_VOUCHERS[fileName],
      id: newId('hospedagem'),
      destinationId: d.id,
      costAmount: '',
      costCurrencyCode: 'BRL',
      voucherFileName: fileName,
    };
  });

  const selectedPlaces: TripPlaceSelection[] = destinations.flatMap((d) =>
    (SCENARIO_ORGANIZER_PLACES[d.cityId] ?? []).map((placeId): TripPlaceSelection => {
      const place = getPlaceById(placeId);
      if (!place) throw new Error(`lugar do cenário fora do places.json: ${placeId}`);
      return {
        id: newId(`lugar-${placeId}`),
        destinationId: d.id,
        placeId,
        customLabel: null,
        categories: [...place.categories],
        addedBy: 'voce',
        alsoWantedBy: [],
      };
    }),
  );

  return {
    name: SCENARIO_TRIP_NAME,
    destinations,
    quiz: SCENARIO_QUIZ,
    transportItems,
    stayItems,
    selectedPlaces,
  };
}
