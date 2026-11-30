import { routeOf } from './proximityDays.ts';

/*
  O dia em ordem por período (ajustes-104). Módulo puro (só depende de proximityDays.ts, com a
  extensão no import) pra rodar no `npm test` — ver dayPeriods.test.ts.

  Lugar não tem hora e o app não inventa hora pra ele: o período (Manhã, Tarde, Noite) é o jeito
  honesto de pôr o dia numa sequência só, junto com o que tem hora marcada (voo, check-in, evento…).
*/

export type DayPeriod = 'manha' | 'tarde' | 'noite';

export const DAY_PERIODS: DayPeriod[] = ['manha', 'tarde', 'noite'];

export const DAY_PERIOD_LABELS: Record<DayPeriod, string> = {
  manha: 'Manhã',
  tarde: 'Tarde',
  noite: 'Noite',
};

/** fim (hh:mm, exclusivo) de cada período */
const PERIOD_END: Record<DayPeriod, string> = { manha: '12:00', tarde: '18:00', noite: '24:00' };

/** período de uma hora "hh:mm": antes de 12:00 Manhã, 12:00–17:59 Tarde, 18:00 em diante Noite */
export function periodOfTime(time: string): DayPeriod {
  if (time < '12:00') return 'manha';
  if (time < '18:00') return 'tarde';
  return 'noite';
}

/** item com hora marcada (da Agenda do dia: voo, check-in, evento…) */
export interface PeriodTimedItem {
  id: string;
  /** "hh:mm" ou "" (sem hora: vai pro fim do dia) */
  time: string;
  lat?: number | null;
  lng?: number | null;
}

/** ordem que a pessoa escolheu (Alterar → Mover / Período), válida só no dia em que foi feita */
export interface ManualOrder {
  period: DayPeriod;
  rank: number;
}

export interface PeriodPlace {
  id: string;
  lat?: number | null;
  lng?: number | null;
  /** categoria vida-noturna: vai pra Noite */
  nightlife?: boolean;
  manual?: ManualOrder | null;
}

/**
 * Janela em que a pessoa está na cidade nesse dia (activityConflicts.travelWindow, a mesma regra do
 * aviso "Nesse horário vocês já vão estar a caminho", ajustes-94): `until` = partida de um
 * voo/ônibus/trem saindo da cidade; `from` = chegada de um entrando nela.
 */
export interface TravelWindow {
  from?: string | null;
  until?: string | null;
}

export interface DayPeriodsInput<T extends PeriodTimedItem, P extends PeriodPlace> {
  timed: T[];
  /** lugares não pulados, na ordem da rota por proximidade (computeDestinationAssignments) */
  places: P[];
  window?: TravelWindow;
}

export type PeriodEntry<T, P> = { kind: 'timed'; item: T } | { kind: 'place'; place: P };

export interface PeriodGroup<T, P> {
  period: DayPeriod;
  entries: PeriodEntry<T, P>[];
}

type Located<P> = P & { lat: number; lng: number };
const hasCoords = <X extends { lat?: number | null; lng?: number | null }>(x: X): x is Located<X> =>
  typeof x.lat === 'number' && typeof x.lng === 'number';

/**
 * Períodos em que um lugar pode cair num dia de viagem (regra 5): com partida, só os que terminam
 * até a hora dela (partida às 14:00 → só Manhã); com chegada, só os que ainda têm tempo depois dela
 * (chegada às 15:00 → Tarde, depois da chegada, ou Noite). Nenhum serve (partida às 09:00): o
 * período da partida, pra o lugar não sumir.
 */
export function allowedPeriods(window: TravelWindow = {}): DayPeriod[] {
  const { from, until } = window;
  const ok = DAY_PERIODS.filter((p) => {
    const end = PERIOD_END[p];
    if (until && end > until) return false;
    if (from && end <= from) return false;
    return true;
  });
  if (ok.length > 0) return ok;
  if (until) return [periodOfTime(until)];
  if (from) return [periodOfTime(from)];
  return DAY_PERIODS;
}

/** primeiro item com hora e coordenada do período (evento, por exemplo): a rota dos lugares começa nele */
function anchorOf<T extends PeriodTimedItem>(timed: T[]): { lat: number; lng: number } | null {
  const found = timed.find(hasCoords);
  return found ? { lat: found.lat as number, lng: found.lng as number } : null;
}

/** rota a partir de `start`; lugar sem coordenada fica no fim, na ordem de entrada */
function routeFrom<P extends PeriodPlace>(places: P[], start: { lat: number; lng: number } | null): P[] {
  const located = places.filter(hasCoords);
  return [...routeOf(located, start), ...places.filter((p) => !hasCoords(p))];
}

/**
 * Monta o dia em Manhã / Tarde / Noite (ajustes-104):
 * 1. item com hora vai pro período da hora; sem hora, pro fim do dia;
 * 2. lugares seguem a rota e enchem Manhã e depois Tarde (a 1ª metade, pra cima, na Manhã);
 * 3. lugar `vida-noturna` vai pra Noite;
 * 4. no período, primeiro os itens com hora (em ordem de horário), depois os lugares; se o período
 *    tem item com hora e coordenada, a rota dos lugares dele começa nesse item (e é ele que escolhe
 *    quais lugares ficam no período: os mais perto dele);
 * 5. dia de viagem: lugar só em período em que a pessoa está na cidade (`allowedPeriods`);
 * 6. período sem nada não aparece.
 * Lugar com ordem manual fica no período e na posição que a pessoa escolheu; lugar novo num dia com
 * ordem manual entra no fim do período dele.
 */
export function buildDayPeriods<T extends PeriodTimedItem, P extends PeriodPlace>(
  input: DayPeriodsInput<T, P>,
): PeriodGroup<T, P>[] {
  const { timed, places, window } = input;
  const withTime = timed
    .filter((t) => t.time)
    .map((t, index) => ({ t, index }))
    .sort((a, b) => a.t.time.localeCompare(b.t.time) || a.index - b.index)
    .map(({ t }) => t);
  const withoutTime = timed.filter((t) => !t.time);

  const timedBy: Record<DayPeriod, T[]> = { manha: [], tarde: [], noite: [] };
  for (const t of withTime) timedBy[periodOfTime(t.time)].push(t);
  const anchors: Record<DayPeriod, { lat: number; lng: number } | null> = {
    manha: anchorOf(timedBy.manha),
    tarde: anchorOf(timedBy.tarde),
    noite: anchorOf(timedBy.noite),
  };

  const allowed = allowedPeriods(window);
  const fit = (wanted: DayPeriod): DayPeriod => {
    if (allowed.includes(wanted)) return wanted;
    // o mais perto do pedido entre os permitidos (depois tem prioridade sobre antes: Noite → Tarde)
    const order = DAY_PERIODS.indexOf(wanted);
    return [...allowed].sort(
      (a, b) => Math.abs(DAY_PERIODS.indexOf(a) - order) - Math.abs(DAY_PERIODS.indexOf(b) - order),
    )[0];
  };

  const manual = places.filter((p) => p.manual);
  const auto = places.filter((p) => !p.manual);
  const night = auto.filter((p) => p.nightlife);
  const day = auto.filter((p) => !p.nightlife);

  const autoBy: Record<DayPeriod, P[]> = { manha: [], tarde: [], noite: [] };
  // 2. Manhã e Tarde (só as permitidas); sem nenhuma das duas, a Noite
  const dayPeriods = (['manha', 'tarde'] as DayPeriod[]).filter((p) => allowed.includes(p));
  if (dayPeriods.length === 0) {
    autoBy[fit('noite')].push(...day);
  } else if (dayPeriods.length === 1) {
    autoBy[dayPeriods[0]].push(...day);
  } else {
    const morningCount = Math.ceil(day.length / 2);
    if (anchors.manha) {
      // os mais perto do item da manhã ficam na Manhã
      const morning = routeFrom(day, anchors.manha).slice(0, morningCount);
      autoBy.manha.push(...morning);
      // o resto continua na ordem da rota do dia
      autoBy.tarde.push(...day.filter((p) => !morning.includes(p)));
    } else if (anchors.tarde) {
      const route = routeFrom(day, anchors.tarde);
      const afternoon = route.slice(0, day.length - morningCount);
      autoBy.tarde.push(...afternoon);
      autoBy.manha.push(...day.filter((p) => !afternoon.includes(p)));
    } else {
      autoBy.manha.push(...day.slice(0, morningCount));
      autoBy.tarde.push(...day.slice(morningCount));
    }
  }
  // 3. vida noturna
  for (const p of night) autoBy[fit('noite')].push(p);

  const groups: PeriodGroup<T, P>[] = [];
  for (const period of DAY_PERIODS) {
    // 4. rota do período a partir do item com hora (senão do hotel); sem âncora, a ordem da rota do dia
    const anchor = anchors[period];
    const autoPlaces = anchor ? routeFrom(autoBy[period], anchor) : autoBy[period];
    const manualPlaces = manual
      .filter((p) => p.manual!.period === period)
      .sort((a, b) => a.manual!.rank - b.manual!.rank);
    // com ordem manual, os novos entram no fim do período
    const periodPlaces = [...manualPlaces, ...autoPlaces];
    const entries: PeriodEntry<T, P>[] = [
      ...timedBy[period].map((item) => ({ kind: 'timed' as const, item })),
      ...periodPlaces.map((place) => ({ kind: 'place' as const, place })),
    ];
    if (entries.length > 0) groups.push({ period, entries });
  }

  // 1. sem hora: no fim do dia (no último período que aparece; dia só com eles, na Noite)
  if (withoutTime.length > 0) {
    const tail = withoutTime.map((item) => ({ kind: 'timed' as const, item }));
    if (groups.length === 0) groups.push({ period: 'noite', entries: tail });
    else groups[groups.length - 1].entries.push(...tail);
  }
  return groups;
}

/** lugares do dia na ordem em que aparecem nos períodos (a mesma "Parada N" da lista e do mapa) */
export function placesInOrder<T, P>(groups: PeriodGroup<T, P>[]): { place: P; period: DayPeriod }[] {
  return groups.flatMap((g) =>
    g.entries.flatMap((e) => (e.kind === 'place' ? [{ place: e.place, period: g.period }] : [])),
  );
}

export type ReorderAction = { kind: 'up' } | { kind: 'down' } | { kind: 'period'; period: DayPeriod };

/**
 * Alterar → Mover para cima / para baixo / Período (ajustes-104), sobre a sequência de lugares do dia.
 * Mover troca com o vizinho no mesmo período; o primeiro (ou último) do período passa pro período
 * vizinho, sem mudar de posição (subir o primeiro da Tarde leva ao fim da Manhã). Período: vai pro
 * fim do período escolhido. Devolve a sequência nova (período + ordem de cada lugar) ou null se não
 * dá pra mover (primeiro do dia pra cima, último pra baixo).
 */
export function reorderDay(
  sequence: { id: string; period: DayPeriod }[],
  id: string,
  action: ReorderAction,
): { id: string; period: DayPeriod }[] | null {
  const index = sequence.findIndex((s) => s.id === id);
  if (index < 0) return null;
  const next = sequence.map((s) => ({ ...s }));
  const current = next[index];
  const p = DAY_PERIODS.indexOf(current.period);

  if (action.kind === 'period') {
    if (action.period === current.period) return null;
    next.splice(index, 1);
    const target = DAY_PERIODS.indexOf(action.period);
    // fim do período escolhido = antes do primeiro lugar de um período depois dele
    const at = next.findIndex((s) => DAY_PERIODS.indexOf(s.period) > target);
    next.splice(at < 0 ? next.length : at, 0, { id, period: action.period });
    return next;
  }

  if (action.kind === 'up') {
    if (index === 0) return null;
    const prev = next[index - 1];
    if (prev.period === current.period) {
      next[index - 1] = current;
      next[index] = prev;
    } else {
      current.period = DAY_PERIODS[Math.max(0, p - 1)];
    }
    return next;
  }

  if (index === next.length - 1) return null;
  const after = next[index + 1];
  if (after.period === current.period) {
    next[index + 1] = current;
    next[index] = after;
  } else {
    current.period = DAY_PERIODS[Math.min(DAY_PERIODS.length - 1, p + 1)];
  }
  return next;
}
