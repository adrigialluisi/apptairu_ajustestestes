import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  CalendarX,
  Camera,
  ChevronRight,
  List,
  Map as MapIcon,
  MapPin,
  Moon,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserRound,
  Route,
  SkipForward,
  Sun,
  Sunrise,
  TriangleAlert,
  Check,
  UserX,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppBar } from '../components/shell/AppBar';
import { ScreenShell } from '../components/shell/ScreenShell';
import { BottomNav } from '../components/shell/BottomNav';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ExpenseForm, type ExpensePrefill } from '../components/costs/ExpenseForm';
import { formatMoney, parseAmount, toBRL } from '../utils/money';
import { SaveToast } from '../components/shell/SaveToast';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { shortCityLabel } from '../utils/cityLabel';
import { SuggestionCard } from '../components/shell/SuggestionCard';
import { Tabs } from '../components/shell/Tabs';
import { EmptyTripState } from '../components/shell/EmptyTripState';
import { RouteMap, type RouteMapPin } from '../components/itinerary/RouteMap';
import { TimelineStop } from '../components/itinerary/TimelineStop';
import { AgendaRow } from '../components/itinerary/AgendaRow';
import { MapPinActions } from '../components/itinerary/MapPinActions';
import { MemberAvatars } from '../components/shell/MemberAvatars';
import { wantersOf } from '../utils/members';
import { MemberTag } from '../components/shell/MemberTag';
import { YOU, activeMembers, getMembers } from '../utils/costs';
import { joinPt } from '../utils/retrospective';
import { CategoryTags } from '../components/suggestions/CategoryTags';
import { GuestChoicesList, type GuestChoice } from '../components/suggestions/GuestChoicesList';
import { SuggestionsPanel } from '../components/suggestions/SuggestionsPanel';
import { SuggestionDetailSheet, type SuggestionDetailTarget } from '../components/suggestions/SuggestionDetailSheet';
import { AgendaAction } from '../components/suggestions/AgendaAction';
import { PlaceNote, PriceHoursLine } from '../components/suggestions/PriceHoursLine';
import { AddPlacesSheet } from '../components/itinerary/AddPlacesSheet';
import { FloatingActionButton } from '../components/shell/FloatingActionButton';
import { focusCard } from '../utils/focusCard';
import {
  INTEREST_LABELS,
  effectiveOpenDays,
  getEventById,
  getPlaceById,
  getPlaceDetails,
  placePhotoUrl,
  type EventEntry,
  type PlaceEntry,
} from '../data';
import {
  useTrip,
  type Expense,
  type ExpenseCategory,
  type QuizInterest,
  type RoteiroPart,
  type TripDestination,
  type TripPhoto,
  type TripPlaceSelection,
} from '../context/TripContext';
import { RESERVAS_LABELS } from '../utils/reservasLabels';
import { useSaveToast } from '../hooks/useSaveToast';
import { isRoteiroComplete } from '../utils/tripProgress';
import { useMarkSectionSeen } from '../hooks/useMarkSectionSeen';
import {
  computeDestinationAssignments,
  groupPlansOfCity,
  isMyPlace,
  proximityOptionsFor,
  selectionCoords,
  daysBetween,
  getTripEndISO,
  getTripStartISO,
  globalDayToISO,
  splitDaysByDestination,
  weekdayOfISO,
  type DestinationDayRange,
  type ItineraryItemAssignment,
} from '../utils/itinerary';
import { categoryIcon, placeIllustrationIcon } from '../utils/categoryVisuals';
import { buildAgenda, type AgendaItem } from '../utils/agenda';
import { getTripToday } from '../utils/tripToday';
import { activityConflict, firstTime, travelWindow } from '../utils/activityConflicts';
import {
  DAY_PERIODS,
  DAY_PERIOD_LABELS,
  buildDayPeriods,
  placesInOrder,
  reorderDay,
  type DayPeriod,
  type PeriodGroup,
  type PeriodPlace,
  type PeriodTimedItem,
  type ReorderAction,
} from '../utils/dayPeriods';
import { countActivities, dayLoadWarning, type DayLoad } from '../utils/dayLoad';
import { closedDayWarning, openDaysLabel } from '../utils/openDays';
import {
  formatISOToAgendaDay,
  formatISOToDayPill,
  formatISOToDisplay,
  formatISOToLongWeekday,
  formatISOToShortDay,
  formatISOToWeekdayDisplay,
} from '../utils/dateMask';
import { Icon } from '../components/shell/Icon';
import { Button } from '../components/shell/Button';
import { StopPhotos } from '../components/itinerary/StopPhotos';
import { PhotoViewer } from '../components/memories/PhotoViewer';
import { fileDateToISO, photosOfTarget, tripDays } from '../utils/photos';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { chipItemClass } from '../components/quiz/chipClasses';
import {
  agendaItemVisible,
  countsForLoad,
  stopVisible,
  whoGoesTag,
  type WhoFilter,
} from '../utils/itineraryFilter';
import styles from './Itinerary.module.css';

/** parada do roteiro ou evento a que as fotos vão se ligar (ajustes-75) */
interface StopPhotoTarget {
  /** "place:<id>" ou "event:<id>" */
  key: string;
  label: string;
  /** dia da parada no roteiro (ou a data do evento) — é o dia que a foto ganha */
  dayISO: string;
  placeSelectionId: string | null;
  eventId: string | null;
}

const ROTEIRO_PART_TABS_NAME = 'itinerary-part';
const ROTEIRO_VIEW_TABS_NAME = 'itinerary-roteiro-view';
/** bloco "Sugestões dos convidados" (ajustes-100): as Novidades da Início rolam até ele */
const GUEST_SUGGESTIONS_ID = 'sugestoes-convidados';

/**
 * Dias (índice global) que aparecem numa cidade nas abas do Roteiro (ajustes-95): os dela mais o
 * dia em que ela sai pra próxima — o dia de fronteira é de quem chega, mas aparece nas duas.
 */
function cityDays(destination: TripDestination, dayRanges: DestinationDayRange[], tripStartISO: string | null): number[] {
  const own = dayRanges.find((r) => r.destinationId === destination.id)?.globalDayIndexes ?? [];
  if (!tripStartISO || !destination.dateEnd) return own;
  const leavingDay = daysBetween(tripStartISO, destination.dateEnd) - 1;
  return own.includes(leavingDay) ? own : [...own, leavingDay].sort((a, b) => a - b);
}

/**
 * Lugar que só abre em alguns dias (ajustes-95): "Só aos domingos" na parada; se ela caiu num dia em
 * que o lugar não abre (nenhum dia da cidade servia, ou a pessoa mudou de dia), vira o aviso âmbar
 * "Só abre aos domingos" — --warning no branco 5.89:1, sempre com o ícone.
 * Desde o ajustes-105 os dias vêm de effectiveOpenDays (placeDetails.json primeiro) e a parada mostra
 * também preço e horário (PriceHoursLine) e a observação (PlaceNote; sem o link "Fonte" desde o ajustes-114). No dia em
 * que o lugar fecha, o aviso âmbar toma o lugar do horário; no dia em que abre, o "Só aos …" só
 * aparece quando não há horário (que já diz os dias).
 */
function placeInfoLines(place: PlaceEntry | undefined, dateISO: string): ReactNode {
  if (!place) return null;
  const details = getPlaceDetails(place.id);
  const openDays = effectiveOpenDays(place);
  const label = openDaysLabel(openDays);
  const closed = !!openDays && !!label && !openDays.includes(weekdayOfISO(dateISO));
  return (
    <>
      {details && <PriceHoursLine details={details} hideHours={closed} />}
      {closed ? (
        <p className="m-0 flex items-center gap-1 text-(length:--text-sm) font-medium text-warning">
          <Icon icon={TriangleAlert} /> {closedDayWarning(openDays)}
        </p>
      ) : (
        label &&
        !details?.hours && (
          <p className="m-0 flex items-center gap-1 text-(length:--text-sm) text-muted-foreground">
            <Icon icon={CalendarDays} /> {label}
          </p>
        )
      )}
      {details && <PlaceNote details={details} />}
    </>
  );
}

function placeLabel(selection: TripPlaceSelection): string {
  if (selection.customLabel) return selection.customLabel;
  return getPlaceById(selection.placeId ?? '')?.name ?? 'Lugar removido';
}

function findRangeForGlobalDay(ranges: DestinationDayRange[], globalDay: number): DestinationDayRange | undefined {
  return ranges.find((r) => r.globalDayIndexes.includes(globalDay));
}

/** Data ISO dentro das datas de algum destino da viagem com essa cidade (dia de fronteira conta pros dois). */
function cityIsInTripOn(destinations: TripDestination[], cityId: string, dateISO: string): boolean {
  return destinations.some(
    (d) => d.cityId === cityId && d.dateStart && d.dateEnd && d.dateStart <= dateISO && dateISO <= d.dateEnd,
  );
}

/** Eventos escolhidos (data fixa) — nunca entram na distribuição automática de dias. */
function selectedEvents(selectedEventIds: string[]): EventEntry[] {
  return selectedEventIds.map((id) => getEventById(id)).filter((e): e is EventEntry => Boolean(e));
}

/** "Sex 20/11" — legenda do mapa com as mesmas datas das pílulas (ajustes-88) */
function mapDayLabel(iso: string): string {
  return formatISOToShortDay(iso).replace(',', '');
}

/**
 * Lugares escritos à mão (sem placeId nem coordenada) ficam de fora do mapa, só na lista; o lugar
 * do OpenStreetMap (ajustes-97) entra com a coordenada e o endereço dele. Eventos escolhidos com lat/lng entram como pin no dia
 * deles; evento sem coordenada (ex.: Lua cheia) fica de fora.
 * Desde o ajustes-80: cada dia tem a sua cor (`colorIndex` = dia local do
 * destino), o número no pino é a ordem da parada no dia (a mesma "Parada N"
 * da lista: ativas na ordem da rota, depois as puladas) e o evento ganha pino
 * de calendário na cor do dia dele.
 */
function buildMapPins(
  range: DestinationDayRange | undefined,
  assignments: ItineraryItemAssignment[],
  events: EventEntry[],
  tripStartISO: string | null,
  /** parada só de convidado (ajustes-111): anel na cor da pessoa e a inicial */
  guestRing: (selection: TripPlaceSelection) => RouteMapPin['guest'] = () => undefined,
): { pins: RouteMapPin[]; missingCount: number } {
  if (!range) return { pins: [], missingCount: 0 };
  const pins: RouteMapPin[] = [];
  let missingCount = 0;
  const ordered = [...assignments.filter((a) => !a.skipped), ...assignments.filter((a) => a.skipped)];
  const nextOrder = new Map<number, number>();
  for (const a of ordered) {
    const order = (nextOrder.get(a.localDayIndex) ?? 0) + 1;
    nextOrder.set(a.localDayIndex, order);
    const place = a.place.placeId ? getPlaceById(a.place.placeId) : undefined;
    const coords = selectionCoords(a.place);
    if (!coords) {
      missingCount++;
      continue;
    }
    pins.push({
      id: a.place.id,
      name: place?.name ?? placeLabel(a.place),
      neighborhood: place?.neighborhood ?? a.place.address ?? '',
      lat: coords.lat,
      lng: coords.lng,
      dayNumber: range.globalDayIndexes[a.localDayIndex] + 1,
      dayLabel: tripStartISO ? mapDayLabel(globalDayToISO(tripStartISO, range.globalDayIndexes[a.localDayIndex])) : undefined,
      skipped: a.skipped,
      colorIndex: a.localDayIndex,
      order,
      kind: 'place',
      // "dom, 15/11 · Parada 3" no popup (ajustes-101b): o dia por escrito, que o "Mudar de dia" troca
      detail: tripStartISO
        ? `${formatISOToAgendaDay(globalDayToISO(tripStartISO, range.globalDayIndexes[a.localDayIndex]))} · ${a.skipped ? 'Pulado' : `Parada ${order}`}`
        : undefined,
      photoTitle: place ? (place.wikiTitle ?? place.name) : placeLabel(a.place),
      photoUrl: placePhotoUrl(place),
      guest: guestRing(a.place),
    });
  }
  if (tripStartISO) {
    for (const e of events) {
      if (e.cityId !== range.cityId || e.lat === null || e.lng === null) continue;
      const globalDay = daysBetween(tripStartISO, e.date) - 1;
      const local = range.globalDayIndexes.indexOf(globalDay);
      // dia de fronteira que o roteiro dá pro outro destino: usa a cor do dia mais perto deste destino
      const colorIndex = local >= 0 ? local : globalDay < range.globalDayIndexes[0] ? 0 : range.globalDayIndexes.length - 1;
      pins.push({
        id: e.id,
        name: e.name,
        neighborhood: e.neighborhood,
        lat: e.lat,
        lng: e.lng,
        dayNumber: globalDay + 1,
        dayLabel: mapDayLabel(e.date),
        skipped: false,
        colorIndex,
        kind: 'event',
        detail: `${formatISOToAgendaDay(e.date)} · Evento · ${e.time}`,
      });
    }
  }
  return { pins, missingCount };
}

/** id da parada na Lista — o "Adicionar" rola até ela e pisca (ajustes-97) */
const stopId = (selectionId: string) => `parada-${selectionId}`;
/** id do card do dia — o "Ver na agenda" de um evento rola até ele e pisca (ajustes-101) */
const dayCardId = (globalDay: number) => `dia-${globalDay}`;
/** id da linha em "Sugestões dos convidados" — a Novidade da Início rola até ela e pisca (ajustes-101f) */
const guestRowId = (selectionId: string) => `sugestao-convidado-${selectionId}`;

/**
 * Estado de navegação que o Roteiro entende (ajustes-100/101): a parte (Sugestões | Agenda), cidade
 * do select, dia das pílulas, Lista | Mapa e `section: 'convidados'` pra chegar já no bloco dos
 * convidados.
 */
export interface ItineraryNavState {
  part?: RoteiroPart;
  destinationId?: string;
  dayISO?: string;
  view?: 'lista' | 'mapa';
  section?: 'convidados';
  /** com `section: 'convidados'`: a linha desse plano pisca (Novidade "Marina adicionou …", ajustes-101f) */
  focusSelectionId?: string;
}

/**
 * Chips da parada: categorias do lugar do app; lugar que a pessoa trouxe por conta própria (escrito
 * à mão ou do OpenStreetMap, ajustes-97) leva o selo discreto "Adicionado por você".
 */
function stopTags(selection: TripPlaceSelection, place: PlaceEntry | undefined) {
  const toTag = (c: string) => ({ key: c, icon: categoryIcon(c), label: INTEREST_LABELS[c as QuizInterest] ?? c });
  if (place) return place.categories.map(toTag);
  const own = { key: 'own', icon: UserRound as LucideIcon, label: 'Adicionado por você' };
  return selection.category && selection.category !== 'lugar' ? [toTag(selection.category), own] : [own];
}

/** classe de item dos menus ⋯ (mesma de Convidados): 44px de toque */
const MENU_ITEM = 'min-h-11 px-3 text-(length:--text-base)';

/* --- o dia em ordem por período (ajustes-104) --- */

const PERIOD_ICONS: Record<DayPeriod, LucideIcon> = { manha: Sunrise, tarde: Sun, noite: Moon };

/** item da Agenda do dia nos períodos: o evento leva a coordenada (puxa a rota do período) */
interface TimedEntry extends PeriodTimedItem {
  item: AgendaItem;
}

interface StopEntry extends PeriodPlace {
  assignment: ItineraryItemAssignment;
}

/** o dia montado: períodos, a sequência dos lugares (pro reordenar), paradas em ordem e o aviso de dia cheio */
interface DayLayout {
  groups: PeriodGroup<TimedEntry, StopEntry>[];
  sequence: { id: string; period: DayPeriod }[];
  active: ItineraryItemAssignment[];
  skipped: ItineraryItemAssignment[];
  load: DayLoad | null;
}

function timedEntry(item: AgendaItem): TimedEntry {
  const event = item.kind === 'evento' ? getEventById(item.sourceId) : undefined;
  return { id: item.id, time: item.time, lat: event?.lat ?? null, lng: event?.lng ?? null, item };
}

/** lugar de vida noturna (categoria do app ou do lugar do OpenStreetMap) vai pra Noite */
function isNightlife(selection: TripPlaceSelection, place: PlaceEntry | undefined): boolean {
  return (place?.categories ?? selection.categories).includes('vida-noturna') || selection.category === 'vida-noturna';
}

/** categoria do gasto deduzida do lugar (ajustes-88): comer → Alimentação; ver → Passeios; comprar → Compras */
function expenseCategoryFor(place: PlaceEntry | undefined): ExpenseCategory | null {
  const first = place?.categories[0];
  if (!first) return null;
  if (first === 'gastronomia') return 'alimentacao';
  if (first === 'compras') return 'compras';
  return 'passeios';
}

/** Até 2 bairros mais frequentes entre os lugares do dia (empate: o que aparece primeiro na rota) — ajustes-80. */
function dayNeighborhoods(assignments: ItineraryItemAssignment[]): string {
  const counts = new Map<string, number>();
  for (const a of assignments) {
    const place = a.place.placeId ? getPlaceById(a.place.placeId) : undefined;
    if (place?.neighborhood) counts.set(place.neighborhood, (counts.get(place.neighborhood) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([name]) => name);
  return joinPt(top);
}

export function Itinerary() {
  const trip = useTrip();
  /*
    Visão da convidada (ajustes-121): ela adiciona, vai junto, não vai, põe foto e gasto, mas só
    muda de dia, reordena e fixa os lugares que ela mesma pôs no roteiro.
  */
  const isGuestView = trip.viewer === 'convidado';
  const canArrange = (selection: TripPlaceSelection) => !isGuestView || selection.addedBy === YOU;
  const reservas = RESERVAS_LABELS;
  const navigate = useNavigate();
  // "Novidades na viagem" da Início (ajustes-89) abre em Sugestões, na cidade das novidades, no bloco
  // dos convidados; "Ver o dia de hoje" (ajustes-94) abre na Agenda, na cidade e no dia de hoje; a
  // tela de Dicas volta pra cá com a parte, a cidade, o dia e a visualização de antes (ajustes-100/101)
  const navState = (useLocation().state as ItineraryNavState | null) ?? {};
  /*
    "Sugestões | Agenda" (ajustes-101). Abre na parte pedida pela navegação; senão, na última que a
    pessoa escolheu (lembrada no TripContext, só em memória); senão, em Sugestões com a agenda vazia
    e na Agenda com pelo menos 1 lugar.
  */
  const [part, setPart] = useState<RoteiroPart>(
    () => navState.part ?? trip.roteiroPart ?? (trip.selectedPlaces.some(isMyPlace) ? 'agenda' : 'sugestoes'),
  );
  // miolo rolável da tela (o <main> do ScreenShell): trocar de parte ou de Lista | Mapa volta pro topo (ajustes-101e)
  const screenTopRef = useRef<HTMLDivElement>(null);
  function scrollContentTop() {
    screenTopRef.current?.closest('main')?.scrollTo({ top: 0 });
  }
  function choosePart(next: RoteiroPart) {
    if (next !== part) scrollContentTop();
    setPart(next);
    trip.setRoteiroPart(next);
  }
  function chooseView(next: 'lista' | 'mapa') {
    if (next !== roteiroView) scrollContentTop();
    setRoteiroView(next);
  }
  /*
    Pílula de dia (ajustes-103): com a faixa fixa, a lista volta pro começo do dia, logo abaixo da
    faixa (não escondido atrás dela). Se o começo já está visível, não mexe.
  */
  const dayListRef = useRef<HTMLUListElement>(null);
  function chooseDay(next: 'all' | number) {
    setDayFilter(next);
    requestAnimationFrame(() => {
      const list = dayListRef.current;
      const bar = stickyBarRef.current;
      const main = list?.closest('main');
      if (!list || !bar || !main) return;
      const gap = 16;
      const offset = list.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - gap;
      if (offset < 0) main.scrollBy({ top: offset });
    });
  }
  // a parte pedida pela navegação também passa a ser a lembrada
  useEffect(() => {
    if (navState.part) trip.setRoteiroPart(navState.part);
    // só na chegada à tela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // "Simular: durante a viagem" (ajustes-94): o Roteiro abre no dia de hoje, na cidade de hoje
  const today = getTripToday(trip.destinations, trip.simulatedTodayISO);
  // ajustes-89: lugares dos convidados são novidade até a pessoa sair do Roteiro
  useMarkSectionSeen('roteiro');
  // Novidades e banner da Início (ajustes-94/101f) chegam direto em "Sugestões dos convidados";
  // "Marina adicionou La Cabrera" rola até a linha dela e pisca
  useEffect(() => {
    if (navState.section !== 'convidados') return;
    const rowId = navState.focusSelectionId ? guestRowId(navState.focusSelectionId) : null;
    if (rowId) {
      focusCard(rowId);
      return;
    }
    requestAnimationFrame(() =>
      document.getElementById(GUEST_SUGGESTIONS_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
    // só na chegada à tela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [roteiroView, setRoteiroView] = useState<'lista' | 'mapa'>(navState.view ?? 'lista');

  /*
    Faixa fixa compacta (ajustes-103). A sombra fina na borda de baixo só aparece quando o conteúdo
    passa por baixo dela: um sentinela no topo do conteúdo sai da área visível do miolo ao rolar
    (IntersectionObserver, sem escutar scroll).
  */
  const stickyBarRef = useRef<HTMLDivElement>(null);
  const stickySentinelRef = useRef<HTMLDivElement>(null);
  const [barStuck, setBarStuck] = useState(false);
  useEffect(() => {
    const sentinel = stickySentinelRef.current;
    const root = sentinel?.closest('main');
    if (!sentinel || !root) return;
    const observer = new IntersectionObserver(([entry]) => setBarStuck(!entry.isIntersecting), { root });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  /*
    Mapa da Agenda (ajustes-103): ocupa o espaço entre a faixa fixa e o menu, sem rolagem dupla — a
    altura é o que sobra do miolo abaixo de tudo que vem antes do mapa (faixa, link do guia), menos o
    que vem depois dele (aviso de lugares sem localização) e o padding de baixo do miolo.
  */
  const mapPanelRef = useRef<HTMLDivElement>(null);
  const [mapHeight, setMapHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (part !== 'agenda' || roteiroView !== 'mapa') return;
    const panel = mapPanelRef.current;
    const main = panel?.closest('main');
    if (!panel || !main) return;
    const measure = () => {
      const box = panel.querySelector<HTMLElement>('[data-map-box]');
      if (!box) return;
      const mainRect = main.getBoundingClientRect();
      const boxRect = box.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      // posição "natural" do mapa (como se o miolo estivesse no topo): o sticky só desloca a faixa
      const boxTop = boxRect.top - mainRect.top + main.scrollTop;
      const after = panelRect.bottom - boxRect.bottom;
      const padBottom = parseFloat(getComputedStyle(main).paddingBottom) || 0;
      const next = Math.max(280, Math.floor(main.clientHeight - boxTop - after - padBottom));
      setMapHeight((prev) => (prev === next ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    if (stickyBarRef.current) observer.observe(stickyBarRef.current);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [part, roteiroView]);
  /*
    Tela única (ajustes-100; cidade + dia do ajustes-95): cidade do select ('all' = Todas as cidades)
    + dia (índice global), os mesmos na Lista, no Mapa, no bloco dos convidados e na folha
    "Adicionar". Com a viagem "acontecendo", abre na cidade e no dia de hoje.
  */
  const [roteiroCity, setRoteiroCity] = useState<string>(() =>
    navState.destinationId && trip.destinations.some((d) => d.id === navState.destinationId)
      ? navState.destinationId
      : (today?.destinationId ?? 'all'),
  );
  const [dayFilter, setDayFilter] = useState<'all' | number>(() => {
    const startISO = getTripStartISO(trip.destinations);
    if (navState.dayISO && startISO) return daysBetween(startISO, navState.dayISO) - 1;
    return today ? today.globalDay : 'all';
  });
  // plano que acabou de virar seu: a linha mostra o ✓ por um instante antes de sair do bloco (ajustes-100)
  const [justJoined, setJustJoined] = useState<string[]>([]);
  /*
    De quem é o roteiro que estou vendo (ajustes-111): Todos · Meu roteiro · um convidado. Estado da
    tela (não do TripContext): fica enquanto a pessoa está no Roteiro; "Recomeçar teste" volta a Todos.
  */
  const [whoFilter, setWhoFilter] = useState<WhoFilter>('todos');
  // parada com o formulário de gasto aberto (ajustes-88)
  const [expenseStopId, setExpenseStopId] = useState<string | null>(null);
  /*
    Reordenar (ajustes-104): depois de mover, o foco volta pro "Alterar" do mesmo lugar, na posição
    nova (se ele trocou de período, o botão é outro elemento), e o leitor de tela ouve "{lugar} agora
    é a parada N".
  */
  const [liveMessage, setLiveMessage] = useState('');
  const [movedStop, setMovedStop] = useState<{ id: string; seq: number } | null>(null);
  const moveFocusRef = useRef<string | null>(null);
  useEffect(() => {
    if (!movedStop) return;
    const frame = requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-alter-for="${movedStop.id}"]`)?.focus();
      moveFocusRef.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [movedStop]);
  const { message, visible, show, action: toastAction, hide: hideToast } = useSaveToast();
  /*
    Lugar adicionado sem dia — busca das Sugestões (ajustes-101b) ou "App escolhe" do "+ Adicionar"
    (ajustes-101d): o dia só existe depois de a divisão por proximidade rodar com ele, então o toast
    espera o desenho seguinte. Os refs levam a conta do dia e o "Ver" (calculados mais abaixo,
    depois do retorno antecipado da tela vazia).
  */
  const [addedWithoutDay, setAddedWithoutDay] = useState<string | null>(null);
  const dayOfRef = useRef<(selectionId: string) => string | null>(() => null);
  const viewRef = useRef<(dayISO: string, selectionId?: string) => void>(() => {});
  useEffect(() => {
    if (!addedWithoutDay) return;
    const id = addedWithoutDay;
    setAddedWithoutDay(null);
    const dayISO = dayOfRef.current(id);
    // sem a data no texto (ajustes-101c): o "Ver" leva ao dia que a proximidade escolheu
    show('Adicionado à agenda', dayISO ? { label: 'Ver', onClick: () => viewRef.current(dayISO, id) } : undefined);
    // `show` é recriado a cada desenho; o que importa é a chegada de um lugar novo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addedWithoutDay]);
  /*
    "Adicionar" (ajustes-97/100/101): a chave remonta a folha a cada abertura (começa limpa, no dia da
    tela). `origin`: do "+ Adicionar" da Agenda (ao adicionar, vai até a parada) ou do campo de busca
    das Sugestões (ao adicionar, fica nas Sugestões com o toast "Ver na agenda").
  */
  const [addSheet, setAddSheet] = useState<{
    open: boolean;
    key: number;
    dayISO?: string | null;
    destinationId?: string;
    origin?: RoteiroPart;
  }>({
    open: false,
    key: 0,
  });
  // parada pra rolar e piscar depois que a tela renderizar com ela
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  // pino recém-adicionado na Agenda → Mapa (ajustes-101e): o mapa vai até ele e ele pulsa
  const [flashPin, setFlashPin] = useState<{ id: string; seq: number } | null>(null);
  useEffect(() => {
    if (!pendingFocus) return;
    focusCard(pendingFocus);
    setPendingFocus(null);
  }, [pendingFocus]);

  // --- fotos por atração (docs/ajustes-75-fotos-por-atracao.md) ---
  // um <input type="file"> só pra tela toda; a parada/evento que pediu fica guardada até o arquivo chegar
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoTargetRef = useRef<StopPhotoTarget | null>(null);
  const [viewer, setViewer] = useState<{ key: string; photoId: string } | null>(null);
  /*
    Detalhe do lugar/evento (ajustes-110), aberto pelo nome da parada, pelo evento da Agenda e pela
    linha de "Sugestões dos convidados". Guarda só o id: o conteúdo e o rodapé vêm do estado atual.
    O alvo fica enquanto a folha fecha (animação).
  */
  const [detail, setDetail] = useState<{
    open: boolean;
    ref: { kind: 'place'; selectionId: string } | { kind: 'event'; eventId: string } | null;
  }>({ open: false, ref: null });
  const openPlaceDetail = (selectionId: string) => setDetail({ open: true, ref: { kind: 'place', selectionId } });
  const closeDetail = () => setDetail((d) => ({ ...d, open: false }));

  function pickPhotosFor(target: StopPhotoTarget) {
    photoTargetRef.current = target;
    photoInputRef.current?.click();
  }

  function handleStopPhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const target = photoTargetRef.current;
    if (!target || files.length === 0) return;
    // o dia é o da parada no roteiro (não a data do arquivo): a pessoa está registrando aquele lugar
    const added: TripPhoto[] = files.map((file) => ({
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      url: URL.createObjectURL(file),
      fileName: file.name,
      fileDateISO: fileDateToISO(file.lastModified),
      dayISO: target.dayISO,
      dayManual: true,
      placeLabel: target.label,
      placeSelectionId: target.placeSelectionId,
      eventId: target.eventId,
      caption: '',
      favorite: false,
    }));
    trip.addPhotos(added);
    show(`${added.length} ${added.length === 1 ? 'foto adicionada' : 'fotos adicionadas'} em ${target.label}`);
  }

  /** botão + miniaturas de uma parada/evento (na parada, o botão é o "Foto" compacto da faixa de ações, ajustes-88) */
  function stopPhotoParts(target: StopPhotoTarget, compact = false) {
    const photos = photosOfTarget(trip.photos, target.key);
    return {
      button: compact ? (
        <Button
          variant="secondary"
          className={styles.stopAction}
          onClick={() => pickPhotosFor(target)}
          aria-label={`Adicionar foto de ${target.label}`}
        >
          <Icon icon={Camera} /> Foto
        </Button>
      ) : (
        <Button variant="link" onClick={() => pickPhotosFor(target)} aria-label={`Adicionar foto de ${target.label}`}>
          <Icon icon={Camera} /> Adicionar foto
        </Button>
      ),
      thumbs: (
        <StopPhotos
          photos={photos}
          placeName={target.label}
          onOpen={(photoId) => setViewer({ key: target.key, photoId })}
        />
      ),
    };
  }

  /** mover a parada não muda o dia das fotos dela (a foto é registro do que aconteceu) — avisa no toast */
  function moveStop(selection: TripPlaceSelection, newDayIndex: number) {
    const linked = photosOfTarget(trip.photos, `place:${selection.id}`);
    trip.moveItineraryItem(selection.id, newDayIndex);
    if (linked.length === 0) return;
    const photoDays = [...new Set(linked.map((p) => p.dayISO).filter((d): d is string => Boolean(d)))];
    show(
      photoDays.length === 1
        ? `Lugar movido. As fotos continuam no dia ${formatISOToDisplay(photoDays[0]).slice(0, 5)}.`
        : 'Lugar movido. As fotos continuam nos dias em que foram tiradas.',
    );
  }

  /**
   * "Gasto" de uma parada ou de um evento (ajustes-88; evento desde o ajustes-101b): o botão abre o
   * ExpenseForm ali mesmo, já preenchido; os gastos lançados por ele aparecem como "ARS 120.000 · ≈
   * R$ 409", que leva ao lançamento em Custos. `key` identifica qual formulário está aberto.
   */
  function expenseParts({
    key,
    label,
    linked,
    prefill,
  }: {
    key: string;
    label: string;
    linked: Expense[];
    prefill: ExpensePrefill;
  }) {
    const formOpen = expenseStopId === key;
    return {
      extra:
        linked.length > 0 || formOpen ? (
          <>
            {linked.map((e) => {
              const amount = parseAmount(e.amount);
              const brl = amount !== null && e.currencyCode !== 'BRL' ? toBRL(amount, e.currencyCode) : null;
              return (
                <button
                  key={e.id}
                  type="button"
                  className={styles.stopExpense}
                  onClick={() => navigate('/custos', { replace: true, state: { expenseId: e.id } })}
                  aria-label={`Gasto em ${label}: ${amount !== null ? formatMoney(amount, e.currencyCode) : e.amount}. Ver em Custos`}
                >
                  <Icon icon={Wallet} />
                  <span>
                    {amount !== null ? formatMoney(amount, e.currencyCode) : `${e.currencyCode} ${e.amount}`}
                    {brl !== null && ` · ≈ ${formatMoney(brl, 'BRL')}`}
                  </span>
                  <Icon icon={ChevronRight} />
                </button>
              );
            })}
            {formOpen && (
              <div className={styles.stopExpenseForm}>
                <ExpenseForm
                  destinations={trip.destinations}
                  members={activeMembers(members)}
                  initialExpense={null}
                  prefill={prefill}
                  onSave={(expense) => {
                    trip.saveExpense(expense);
                    setExpenseStopId(null);
                    show('Gasto salvo');
                  }}
                  onCancel={() => setExpenseStopId(null)}
                />
              </div>
            )}
          </>
        ) : undefined,
      button: (
        <Button
          variant="secondary"
          className={styles.stopAction}
          aria-expanded={formOpen}
          onClick={() => setExpenseStopId(formOpen ? null : key)}
          aria-label={`Lançar gasto em ${label}`}
        >
          <Icon icon={Wallet} /> Gasto
        </Button>
      ),
    };
  }

  /**
   * Alterar → Mover para cima / para baixo / Período (ajustes-104): grava a ordem do dia (período e
   * posição de cada lugar) e fixa o lugar no dia, pra a divisão por proximidade não o levar embora.
   */
  function reorderStop(
    assignment: ItineraryItemAssignment,
    dateISO: string,
    layout: DayLayout,
    action: ReorderAction,
  ) {
    const id = assignment.place.id;
    const next = reorderDay(layout.sequence, id, action);
    if (!next) return;
    trip.setDayOrder(dateISO, next);
    trip.moveItineraryItem(id, assignment.localDayIndex);
    moveFocusRef.current = id;
    setMovedStop({ id, seq: Date.now() });
    setLiveMessage(`${placeLabel(assignment.place)} agora é a parada ${next.findIndex((s) => s.id === id) + 1}`);
    show('Ordem salva · fixado neste dia');
  }

  /*
    Ações da parada (ajustes-88). Normal: faixa única [Foto] [Gasto] [Alterar] — o seletor de dia não
    cabia junto em 375px, então foi pro menu como "Mudar de dia", com o "Pulei"; o ⋯ solto que abria
    esse menu virou o botão "Alterar" no ajustes-95. Pulada: só o nome
    riscado e "Desfazer" à direita. "Gasto" abre o ExpenseForm ali mesmo, já preenchido com o lugar,
    a cidade, a moeda, o dia e a categoria — a pessoa só digita o valor. O gasto guarda a parada
    (placeSelectionId) e aparece nela como "ARS 120.000 · ≈ R$ 409", que leva ao lançamento em Custos.
  */
  function stopControls({
    assignment,
    range,
    dateISO,
    place,
    photoButton,
    layout,
  }: {
    assignment: ItineraryItemAssignment;
    range: DestinationDayRange;
    dateISO: string;
    place: PlaceEntry | undefined;
    photoButton: ReactNode;
    /** o dia montado, pro Mover / Período (ajustes-104) */
    layout: DayLayout;
  }) {
    const label = placeLabel(assignment.place);
    if (assignment.skipped) {
      return {
        titleAction: (
          <Button
            variant="secondary"
            className={styles.stopAction}
            onClick={() => trip.toggleItinerarySkipped(assignment.place.id)}
            aria-label={`Desfazer: ${label} volta pro roteiro`}
          >
            <Icon icon={RotateCcw} /> Desfazer
          </Button>
        ),
      };
    }
    const startISO = getTripStartISO(trip.destinations);
    const arrange = canArrange(assignment.place);
    const orderIndex = layout.sequence.findIndex((s) => s.id === assignment.place.id);
    const currentPeriod = layout.sequence[orderIndex]?.period;
    /*
      Visão da convidada (ajustes-121, revisão 06/dez): ela não responde ao que os outros puseram —
      sem "Eu também" e "Eu não vou"; sem nenhum item que caiba a ela, o "Alterar" não aparece.
    */
    const answers = !isGuestView;
    const hasAlter =
      !isGuestView || arrange || (isMyPlace(assignment.place) && !!today && dateISO <= today.dateISO);
    const gasto = expenseParts({
      key: assignment.place.id,
      label,
      linked: trip.expenses.filter((e) => e.placeSelectionId === assignment.place.id),
      prefill: {
        description: label,
        destinationId: range.destinationId,
        date: dateISO,
        category: expenseCategoryFor(place),
        placeSelectionId: assignment.place.id,
      },
    });
    return {
      extra: gasto.extra,
      actions: (
        <>
          {photoButton}
          {gasto.button}
          {hasAlter && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              {/* "Alterar" no lugar do ⋯ solto (ajustes-95): mesmo estilo e tamanho de Foto e Gasto */}
              <Button
                variant="secondary"
                className={styles.stopAction}
                data-alter-for={assignment.place.id}
                aria-label={`Alterar ${label}: mudar de dia, mudar a ordem, deixar o app escolher ou marcar como pulei`}
              >
                <Icon icon={Pencil} /> Alterar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-auto min-w-52"
              // depois de mover, o foco vai pro "Alterar" na posição nova (efeito do movedStop), não pro antigo
              onCloseAutoFocus={(e) => {
                if (moveFocusRef.current === assignment.place.id) e.preventDefault();
              }}
            >
              {arrange && startISO && range.globalDayIndexes.length > 1 && (
                <>
                  <DropdownMenuLabel className="px-3 text-(length:--text-sm) text-muted-foreground">
                    Mudar de dia
                  </DropdownMenuLabel>
                  {/* mudar de dia FIXA o lugar no dia novo (ajustes-97) */}
                  <DropdownMenuRadioGroup
                    value={String(assignment.localDayIndex)}
                    onValueChange={(v) => moveStop(assignment.place, Number(v))}
                  >
                    {range.globalDayIndexes.map((globalDay, i) => (
                      <DropdownMenuRadioItem key={i} value={String(i)} className={MENU_ITEM}>
                        {formatISOToShortDay(globalDayToISO(startISO, globalDay))} (dia {i + 1})
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                  <DropdownMenuSeparator />
                </>
              )}
              {/* ordem no dia (ajustes-104): mover troca com o vizinho e atravessa períodos; fixa o lugar no dia */}
              {arrange && (
              <>
              <DropdownMenuItem
                className={MENU_ITEM}
                disabled={orderIndex <= 0}
                onSelect={() => reorderStop(assignment, dateISO, layout, { kind: 'up' })}
              >
                <Icon icon={ArrowUp} /> Mover para cima
              </DropdownMenuItem>
              <DropdownMenuItem
                className={MENU_ITEM}
                disabled={orderIndex < 0 || orderIndex === layout.sequence.length - 1}
                onSelect={() => reorderStop(assignment, dateISO, layout, { kind: 'down' })}
              >
                <Icon icon={ArrowDown} /> Mover para baixo
              </DropdownMenuItem>
              <DropdownMenuLabel className="px-3 text-(length:--text-sm) text-muted-foreground">Período</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={currentPeriod ?? ''}
                onValueChange={(v) =>
                  reorderStop(assignment, dateISO, layout, { kind: 'period', period: v as DayPeriod })
                }
              >
                {DAY_PERIODS.map((period) => (
                  <DropdownMenuRadioItem key={period} value={period} className={MENU_ITEM}>
                    {DAY_PERIOD_LABELS[period]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              </>
              )}
              {arrange && assignment.pinned && (
                <DropdownMenuItem className={MENU_ITEM} onSelect={() => trip.unpinItineraryItem(assignment.place.id)}>
                  <Icon icon={PinOff} /> Deixar o app escolher o dia
                </DropdownMenuItem>
              )}
              {/* "Pulei" é seu: na parada só de convidado não aparece. Só durante a viagem (ajustes-114):
                  com a viagem já começada e em parada de hoje ou de um dia que já passou */}
              {isMyPlace(assignment.place) && !!today && dateISO <= today.dateISO && (
                <DropdownMenuItem className={MENU_ITEM} onSelect={() => trip.toggleItinerarySkipped(assignment.place.id)}>
                  <Icon icon={SkipForward} /> Pulei
                </DropdownMenuItem>
              )}
              {/* quem vai (ajustes-111): ninguém tira do roteiro o que o outro quer fazer */}
              {answers && !isMyPlace(assignment.place) && (
                <DropdownMenuItem className={MENU_ITEM} onSelect={() => alsoGoing(assignment.place)}>
                  <Icon icon={Check} /> Eu também
                </DropdownMenuItem>
              )}
              {answers &&
                guestOf(assignment.place).guests.length > 0 &&
                (isMyPlace(assignment.place) || !trip.answeredPlanIds.includes(assignment.place.id)) && (
                  <DropdownMenuItem className={MENU_ITEM} onSelect={() => notGoing(assignment.place)}>
                    <Icon icon={UserX} /> Eu não vou
                  </DropdownMenuItem>
                )}
              {/* lugar só seu: sai do roteiro aqui (a seção "Adicionados" das Sugestões saiu no ajustes-97) */}
              {assignment.place.addedBy === YOU && assignment.place.alsoWantedBy.length === 0 && (
                <DropdownMenuItem className={MENU_ITEM} onSelect={() => trip.removeSelectedPlace(assignment.place.id)}>
                  <Icon icon={Trash2} /> Tirar do roteiro
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          )}
        </>
      ),
    };
  }

  // visualizador aberto a partir das miniaturas: navega só entre as fotos daquela parada
  const viewerSequence = viewer ? photosOfTarget(trip.photos, viewer.key) : [];
  const viewerPhoto = viewer ? (trip.photos.find((p) => p.id === viewer.photoId) ?? null) : null;

  function removeViewerPhoto(photo: TripPhoto) {
    const index = viewerSequence.findIndex((p) => p.id === photo.id);
    const next = viewerSequence[index + 1] ?? viewerSequence[index - 1] ?? null;
    trip.removePhoto(photo.id);
    setViewer(next && viewer ? { key: viewer.key, photoId: next.id } : null);
    show('Foto removida');
  }

  const bottomNav = <BottomNav />;

  if (trip.destinations.length === 0) {
    return (
      <ScreenShell
        appBar={
          <AppBar title="Roteiro da viagem" subtitle={trip.name || undefined} onHome={() => navigate('/inicio')} />
        }
        bottomNav={bottomNav}
      >
        <EmptyTripState message="Essa viagem ainda não tem destinos cadastrados. Volte e cadastre a viagem primeiro." />
      </ScreenShell>
    );
  }

  const dayRanges = splitDaysByDestination(trip.destinations);
  const tripStartISO = getTripStartISO(trip.destinations);
  const tripEndISO = getTripEndISO(trip.destinations);
  const totalDays = tripStartISO && tripEndISO ? daysBetween(tripStartISO, tripEndISO) : 0;
  // dias de deslocamento, hotel e datas de cada destino (proximityOptionsFor), calculados uma vez
  const optionsByDestination = new Map(dayRanges.map((range) => [range.destinationId, proximityOptionsFor(trip, range.destinationId)]));
  const assignmentsByDestination = new Map(
    dayRanges.map((range) => [
      range.destinationId,
      computeDestinationAssignments(
        range.destinationId,
        range.globalDayIndexes.length,
        trip.selectedPlaces,
        trip.itineraryOverrides,
        optionsByDestination.get(range.destinationId),
      ),
    ]),
  );

  const members = getMembers(trip);
  // quem está na viagem agora (com convite pendente também) — o "todos" da tag de quem vai
  const tripMembers = activeMembers(members);
  // o filtro só existe com pelo menos um convidado que já entrou (ajustes-111)
  const joinedGuests = tripMembers.filter((m) => m.id !== YOU && !m.pending);
  const activeWho: WhoFilter =
    whoFilter === 'todos' || whoFilter === 'meu' || joinedGuests.some((g) => g.id === whoFilter) ? whoFilter : 'todos';
  const whoName = activeWho === 'meu' ? 'do seu roteiro' : `de ${joinedGuests.find((g) => g.id === activeWho)?.shortName ?? ''}`;
  // eventos são escolha sua: somem no filtro de um convidado
  const chosenEvents = agendaItemVisible(activeWho, 'evento') ? selectedEvents(trip.selectedEventIds) : [];

  // --- Agenda do dia (ajustes-63): tudo com data/hora marcada, vindo da Central e dos eventos ---
  const agenda = buildAgenda(trip);
  const agendaOutsideTrip =
    tripStartISO && tripEndISO ? agenda.filter((a) => a.dateISO < tripStartISO || a.dateISO > tripEndISO) : [];

  /*
    O dia em ordem por período (ajustes-104): uma sequência só, em Manhã / Tarde / Noite, com o que
    tem hora (da Agenda do dia) e os lugares (rota por proximidade, sem hora inventada). A Lista, o
    Mapa (numeração dos pinos) e o aviso de dia cheio leem daqui.
  */
  function layoutDay(globalDay: number): DayLayout {
    const dateISO = tripStartISO ? globalDayToISO(tripStartISO, globalDay) : '';
    const range = findRangeForGlobalDay(dayRanges, globalDay);
    // filtro de quem (ajustes-111): Reservas em todos; evento só em Todos / Meu roteiro
    const dayAgenda = agenda.filter((a) => a.dateISO === dateISO && agendaItemVisible(activeWho, a.kind));
    const timed = dayAgenda.map(timedEntry);
    if (!range) return { groups: buildDayPeriods({ timed, places: [] }), sequence: [], active: [], skipped: [], load: null };
    const localDay = range.globalDayIndexes.indexOf(globalDay);
    const dayItems = (assignmentsByDestination.get(range.destinationId) ?? []).filter(
      (a) => a.localDayIndex === localDay && stopVisible(activeWho, a.place),
    );
    const places: StopEntry[] = dayItems
      .filter((a) => !a.skipped)
      .map((a) => {
        const coords = selectionCoords(a.place);
        const place = a.place.placeId ? getPlaceById(a.place.placeId) : undefined;
        const manual = trip.itineraryOrder.find((o) => o.placeSelectionId === a.place.id && o.dayISO === dateISO);
        return {
          id: a.place.id,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          nightlife: isNightlife(a.place, place),
          manual: manual ? { period: manual.period, rank: manual.rank } : null,
          assignment: a,
        };
      });
    // dia de viagem: lugar só no período em que a pessoa está na cidade (a regra do aviso do ajustes-94)
    const groups = buildDayPeriods({ timed, places, window: travelWindow(trip, range.cityId, dateISO) });
    const ordered = placesInOrder(groups);
    const isTravelDay = optionsByDestination.get(range.destinationId)?.lightDays?.includes(localDay) ?? false;
    return {
      groups,
      sequence: ordered.map((o) => ({ id: o.place.id, period: o.period })),
      active: ordered.map((o) => o.place.assignment),
      skipped: dayItems.filter((a) => a.skipped),
      // dia cheio (ajustes-104): só as paradas de quem está no filtro — em Todos e Meu roteiro, as suas;
      // as "Só Marina" nunca acendem o aviso (ajustes-111)
      load: dayLoadWarning(
        trip.quiz.rhythm,
        isTravelDay,
        countActivities(
          dayItems.filter((a) => countsForLoad(activeWho, a.place)),
          dayAgenda.map((a) => a.kind),
        ),
      ),
    };
  }
  const dayLayouts = new Map(Array.from({ length: totalDays }, (_, g) => [g, layoutDay(g)] as const));
  // paradas de cada destino na ordem dos períodos (a mesma "Parada N" da Lista nos pinos do Mapa)
  const orderedAssignmentsByDestination = new Map(
    dayRanges.map((range) => [
      range.destinationId,
      range.globalDayIndexes.flatMap((g) => {
        const layout = dayLayouts.get(g);
        return layout ? [...layout.active, ...layout.skipped] : [];
      }),
    ]),
  );

  /**
   * Linha da Central (voo, check-in…) leva pra Central na aba certa. O evento não leva a lugar nenhum
   * desde o ajustes-101b (abria a folha de busca, sem sentido pra algo já agendado): ganhou as
   * próprias ações embaixo, como uma parada.
   */
  function centralLink(item: AgendaItem) {
    const { link } = item;
    if (link.path !== '/central') return {};
    return {
      onOpen: () => navigate('/central', { replace: true, state: { tab: link.tab } }),
      openHint: `abrir ${reservas.inSection}`,
    };
  }

  function renderAgenda(items: AgendaItem[], withDate = false) {
    return (
      <ul className={styles.agendaList}>
        {items.map((item, index) => renderAgendaRow(item, index === items.length - 1, withDate))}
      </ul>
    );
  }

  function renderAgendaRow(item: AgendaItem, isLast: boolean, withDate = false, rail = false) {
    return (
      <AgendaRow
        key={item.id}
        item={item}
        isLast={isLast}
        rail={rail}
        {...centralLink(item)}
        {...(item.kind === 'evento' && !withDate
          ? {
              onOpen: () => setDetail({ open: true, ref: { kind: 'event', eventId: item.sourceId } }),
              openHint: 'ver detalhes',
            }
          : {})}
        dateLabel={withDate ? formatISOToDisplay(item.dateISO).slice(0, 5) : undefined}
        warning={
          // evento, passeio ou ingresso da cidade depois do voo que sai dela (ajustes-94)
          activityConflict(trip, { cityId: item.cityId, dateISO: item.dateISO, time: item.time })?.agendaBadge
        }
        action={
          // no card "Fora das datas da viagem" o evento continua só com o "Remover"
          item.kind === 'evento' && withDate ? (
            <button
              type="button"
              className={styles.skipButton}
              onClick={() => trip.toggleEvent(item.sourceId)}
              aria-label={`Remover ${item.title} do roteiro`}
            >
              <Icon icon={X} />
              Remover
            </button>
          ) : undefined
        }
        below={item.kind === 'evento' && !withDate ? eventControls(item) : undefined}
        belowFullWidth={item.kind === 'evento' && !withDate}
      />
    );
  }

  /*
    Evento na Agenda do dia com as ações de uma parada (ajustes-101b): fotos, gasto lançado por ele e
    a faixa [Foto] [Gasto] [Alterar]. No "Alterar", só "Tirar da agenda": a data é a do evento.
  */
  function eventControls(item: AgendaItem) {
    const event = getEventById(item.sourceId);
    const label = event?.name ?? item.title;
    const destination = item.cityId
      ? trip.destinations.find((d) => cityIsInTripOn([d], item.cityId as string, item.dateISO))
      : undefined;
    const parts = stopPhotoParts(
      { key: `event:${item.sourceId}`, label, dayISO: item.dateISO, placeSelectionId: null, eventId: item.sourceId },
      true,
    );
    const gasto = expenseParts({
      key: `event:${item.sourceId}`,
      label,
      linked: trip.expenses.filter((e) => e.eventId === item.sourceId),
      prefill: {
        description: label,
        destinationId: destination?.id,
        date: item.dateISO,
        category: 'passeios',
        eventId: item.sourceId,
      },
    });
    return (
      <>
        {parts.thumbs}
        {gasto.extra}
        <div className={styles.eventActions}>
          {parts.button}
          {gasto.button}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" className={styles.stopAction} aria-label={`Alterar ${label}: tirar da agenda`}>
                <Icon icon={Pencil} /> Alterar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-52">
              <DropdownMenuItem
                className={MENU_ITEM}
                onSelect={() => {
                  trip.toggleEvent(item.sourceId);
                  show('Saiu da agenda');
                }}
              >
                <Icon icon={Trash2} /> Tirar da agenda
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </>
    );
  }

  // --- cidade + dia (ajustes-95; no select desde o ajustes-100) ---
  const roteiroDestination = trip.destinations.find((d) => d.id === roteiroCity);
  // opções do select: as cidades na ordem das datas (sem data, no fim, na ordem do cadastro)
  const citiesByDate = [...trip.destinations].sort((a, b) =>
    a.dateStart && b.dateStart ? a.dateStart.localeCompare(b.dateStart) : a.dateStart ? -1 : b.dateStart ? 1 : 0,
  );
  const allDays = Array.from({ length: totalDays }, (_, i) => i);
  // dias da cidade escolhida; o dia de troca de cidade ("Buenos Aires → Santiago") aparece nas duas
  const visibleDays = roteiroDestination ? cityDays(roteiroDestination, dayRanges, tripStartISO) : allDays;
  const activeDayFilter = dayFilter !== 'all' && visibleDays.includes(dayFilter) ? dayFilter : 'all';

  function handleRoteiroCityChange(id: string) {
    setRoteiroCity(id);
    const nextDestination = trip.destinations.find((d) => d.id === id);
    const nextDays = nextDestination ? cityDays(nextDestination, dayRanges, tripStartISO) : allDays;
    // com a viagem acontecendo, a cidade de hoje volta pro dia de hoje; senão, todos os dias
    setDayFilter(today && nextDays.includes(today.globalDay) ? today.globalDay : 'all');
  }

  // mapa: os pinos de cada cidade no escopo (Todas = todas as cidades da viagem)
  const mapScope = roteiroDestination ? [roteiroDestination] : trip.destinations;
  const mapPins: RouteMapPin[] = [];
  let mapMissingCount = 0;
  for (const d of mapScope) {
    const built = buildMapPins(
      dayRanges.find((r) => r.destinationId === d.id),
      orderedAssignmentsByDestination.get(d.id) ?? [],
      chosenEvents.filter((e) => cityIsInTripOn([d], d.cityId, e.date)),
      tripStartISO,
      (selection) => {
        const color = guestOnlyColor(selection);
        const who = guestOf(selection).guests[0];
        return color && who ? { color, initial: who.shortName.charAt(0).toUpperCase() } : undefined;
      },
    );
    // em "Todas", a cor segue o dia da viagem, pra 2 cidades não repetirem a cor do mesmo dia local
    mapPins.push(...(roteiroDestination ? built.pins : built.pins.map((p) => ({ ...p, colorIndex: p.dayNumber - 1 }))));
    mapMissingCount += built.missingCount;
  }
  const filteredMapPins =
    activeDayFilter === 'all' ? mapPins : mapPins.filter((p) => p.dayNumber === activeDayFilter + 1);

  /*
    Cidade da parte Sugestões (ajustes-101): sugestão é sempre de uma cidade, então o select dela não
    tem "Todas as cidades". Com a Agenda em "Todas", vale a cidade do dia selecionado, senão a primeira
    com dias, senão a primeira cadastrada.
  */
  const sugDestination =
    roteiroDestination ??
    trip.destinations.find(
      (d) =>
        d.id ===
        ((activeDayFilter !== 'all' && findRangeForGlobalDay(dayRanges, activeDayFilter)?.destinationId) ||
          dayRanges[0]?.destinationId),
    ) ??
    citiesByDate[0];
  /** cidade que o select mostra e que o "Dicas" abre, na parte atual */

  /*
    Quem vai em cada parada (ajustes-111, roteiro único do grupo; antes, ajustes-95b, a parada do
    convidado ficava à parte como "plano do grupo"). Todos → nada; você e parte do grupo → avatares
    + "Você e Marina"; só você → "Só você"; só convidado → "Só Marina" e a borda tracejada na cor dele.
  */
  function guestOf(selection: TripPlaceSelection) {
    const suggestedBy = selection.addedBy !== YOU ? members.find((m) => m.id === selection.addedBy) : undefined;
    const wanters = wantersOf(selection, members);
    const guests = wanters.filter((m) => m.id !== YOU);
    return { suggestedBy, wanters, guests };
  }

  function groupLine(selection: TripPlaceSelection) {
    const tag = whoGoesTag(selection, tripMembers, members);
    if (!tag.text) return null;
    return (
      <p className={styles.groupLine}>
        <MemberAvatars members={tag.guests} />
        <span>{tag.text}</span>
      </p>
    );
  }

  /** cor do convidado da parada só dele (borda tracejada, anel no mapa) — undefined se você vai */
  function guestOnlyColor(selection: TripPlaceSelection): string | undefined {
    if (isMyPlace(selection)) return undefined;
    return guestOf(selection).guests[0]?.color;
  }

  /** "Eu também": você entra na parada do convidado (e ela sai das Novidades dos convidados) */
  function alsoGoing(selection: TripPlaceSelection) {
    if (isMyPlace(selection)) return;
    trip.toggleMyInterest(selection.id);
    show(`Você também vai a ${placeLabel(selection)}`);
  }

  /*
    "Eu não vou" (ajustes-111; substitui o "Não vamos" do 106): você sai (se ia) e a parada fica com
    quem continua indo — "Só Marina". Sai das pendentes. "Desfazer" volta como estava.
  */
  function notGoing(selection: TripPlaceSelection) {
    const wasGoing = isMyPlace(selection);
    trip.answerNotGoing(selection.id);
    show('Você não vai', { label: 'Desfazer', onClick: () => trip.undoNotGoing(selection.id, wasGoing) });
  }

  // dia (yyyy-mm-dd) de cada parada no roteiro — "Já no seu roteiro" da folha e o bloco dos convidados
  const daysWithPlaces = new Map<string, string>();
  if (tripStartISO) {
    for (const range of dayRanges) {
      for (const a of assignmentsByDestination.get(range.destinationId) ?? []) {
        daysWithPlaces.set(a.place.id, globalDayToISO(tripStartISO, range.globalDayIndexes[a.localDayIndex]));
      }
    }
  }

  /*
    "Novidades dos convidados" (ajustes-111; eram as "Sugestões dos convidados" do 100/101f): o que
    os convidados puseram no roteiro da cidade das Sugestões e a que você ainda não respondeu. O
    lugar já está na Agenda; a linha pede "Eu também" ou "Eu não vou" e sai. groupPlansOfCity dá os
    pendentes da CIDADE, cada um com o dia dele no roteiro.
  */
  const sugCityId = sugDestination?.cityId;
  const isSugCity = (destinationId: string) =>
    trip.destinations.find((d) => d.id === destinationId)?.cityId === sugCityId;
  const guestRows: { selection: TripPlaceSelection; place: PlaceEntry | undefined; globalDay: number | null }[] = sugCityId
    ? groupPlansOfCity(
        sugCityId,
        trip.destinations,
        trip.selectedPlaces,
        trip.itineraryOverrides,
        (id) => proximityOptionsFor(trip, id),
        trip.answeredPlanIds,
      ).map(({ selection, globalDay }) => ({
        selection,
        place: selection.placeId ? getPlaceById(selection.placeId) : undefined,
        globalDay,
      }))
    : [];
  // os que acabaram de virar seus continuam na linha (com o ✓) até o tempo do justJoined passar
  for (const id of justJoined) {
    const selection = trip.selectedPlaces.find((s) => s.id === id);
    if (!selection || !isSugCity(selection.destinationId)) continue;
    const place = selection.placeId ? getPlaceById(selection.placeId) : undefined;
    guestRows.push({ selection, place, globalDay: daysWithPlacesOf(selection.id) });
  }
  guestRows.sort((a, b) => (a.globalDay ?? Infinity) - (b.globalDay ?? Infinity));
  const pendingGuestCount = guestRows.filter((r) => !isMyPlace(r.selection)).length;
  const guestChoices: GuestChoice[] = guestRows.map(({ selection, place, globalDay }) => ({
    place,
    title: placeLabel(selection),
    wanters: wantersOf(selection, members),
    mine: isMyPlace(selection),
    cardId: selection.id,
    suggestedBy: guestOf(selection).suggestedBy,
    dayLabel:
      globalDay !== null && tripStartISO ? formatISOToShortDay(globalDayToISO(tripStartISO, globalDay)).toLowerCase() : null,
  }));

  /** "Eu também" na linha: o ✓ fica um instante (justJoined) e a linha sai */
  function joinGuestChoice(choice: GuestChoice) {
    const selection = trip.selectedPlaces.find((s) => s.id === choice.cardId);
    if (!selection || isMyPlace(selection)) return;
    alsoGoing(selection);
    setJustJoined((prev) => [...prev, selection.id]);
    setTimeout(() => setJustJoined((prev) => prev.filter((id) => id !== selection.id)), 900);
  }

  /** "Ver na agenda" da linha (e o toque no plano escrito à mão): Agenda → Lista, no dia da parada, rola e pisca */
  function showGuestPlan(choice: GuestChoice) {
    const row = guestRows.find((r) => r.selection.id === choice.cardId);
    if (!row) return;
    choosePart('agenda');
    setRoteiroView('lista');
    // o filtro não pode esconder a parada que a pessoa pediu pra ver
    if (!stopVisible(activeWho, row.selection)) setWhoFilter('todos');
    if (activeDayFilter !== 'all' && row.globalDay !== null) setDayFilter(row.globalDay);
    setPendingFocus(stopId(row.selection.id));
  }

  // --- "Adicionar" (ajustes-97/100) ---
  /** dia global (índice) em que a parada está no roteiro, ou null */
  function daysWithPlacesOf(selectionId: string): number | null {
    const iso = daysWithPlaces.get(selectionId);
    return iso && tripStartISO ? daysBetween(tripStartISO, iso) - 1 : null;
  }
  const selectedDayISO = tripStartISO && activeDayFilter !== 'all' ? globalDayToISO(tripStartISO, activeDayFilter) : null;
  // aba "Todas": a folha sugere a cidade do dia selecionado (ou a primeira com dias)
  const sheetFallbackDestination =
    (activeDayFilter !== 'all' && findRangeForGlobalDay(dayRanges, activeDayFilter)?.destinationId) ||
    dayRanges[0]?.destinationId ||
    '';

  /** abre a folha; dia e cidade vêm de um evento da Agenda ou do campo de busca das Sugestões (senão, o dia das pílulas) */
  function openAddSheet(dayISO?: string | null, destinationId?: string, origin: RoteiroPart = 'agenda') {
    setAddSheet((prev) => ({
      open: true,
      key: prev.key + 1,
      dayISO: dayISO === undefined ? selectedDayISO : dayISO,
      destinationId,
      origin,
    }));
  }

  /** depois de adicionar ou de tocar em "Já no seu roteiro": Agenda → Lista, no dia certo, rola e pisca */
  function showStop(selectionId: string, destinationId: string, dayISO: string | null) {
    setAddSheet((prev) => ({ ...prev, open: false }));
    choosePart('agenda');
    setRoteiroView('lista');
    if (roteiroCity !== 'all' && roteiroCity !== destinationId) setRoteiroCity(destinationId);
    if (dayFilter !== 'all') {
      // com um dia escolhido nas pílulas, vai pro dia do lugar; "o app escolhe" → todos os dias
      setDayFilter(dayISO && tripStartISO ? daysBetween(tripStartISO, dayISO) - 1 : 'all');
    }
    setPendingFocus(stopId(selectionId));
  }

  /**
    "Ver na agenda" (toast e menu do cartão das Sugestões, ajustes-101): Agenda → Lista, no dia; a
    parada (ou, num evento, o card do dia) pisca. Com a Agenda numa cidade, vai pra do dia.
  */
  function viewInAgenda(dayISO: string, selectionId?: string) {
    if (!tripStartISO) return;
    const globalDay = daysBetween(tripStartISO, dayISO) - 1;
    choosePart('agenda');
    setRoteiroView('lista');
    const destinationId =
      trip.selectedPlaces.find((s) => s.id === selectionId)?.destinationId ??
      findRangeForGlobalDay(dayRanges, globalDay)?.destinationId;
    if (roteiroCity !== 'all' && destinationId && destinationId !== roteiroCity) setRoteiroCity(destinationId);
    setDayFilter(globalDay);
    setPendingFocus(selectionId ? stopId(selectionId) : dayCardId(globalDay));
  }

  /** dia de uma seleção pras Sugestões: o da agenda ou, num plano de convidado, o dia sugerido do plano */
  const agendaDayOf = (selectionId: string) => daysWithPlaces.get(selectionId) ?? null;
  dayOfRef.current = (selectionId) => daysWithPlaces.get(selectionId) ?? null;
  viewRef.current = viewInAgenda;

  /** "Tirar da agenda" (mapa): lugar que um convidado também quer volta a ser plano dele; senão sai */
  function removeFromAgenda(selection: TripPlaceSelection) {
    // outra pessoa também vai: você sai e a parada fica com ela ("Eu não vou", ajustes-111)
    if (guestOf(selection).guests.length > 0) {
      notGoing(selection);
      return;
    }
    trip.removeSelectedPlace(selection.id);
    show('Saiu da agenda');
  }

  /*
    Ações do pino na Agenda → Mapa (ajustes-101b): "Mudar de dia" com as pílulas da cidade (o mesmo
    "Mudar de dia" da lista: fixa o lugar no dia novo — o pino troca de cor e número) e "Tirar da
    agenda". Evento: só "Tirar da agenda". Parada pulada: sem ações (o "Desfazer" fica na lista).
  */
  function mapPinActions(pin: RouteMapPin, close: () => void): ReactNode {
    if (pin.kind === 'event') {
      return (
        <MapPinActions
          name={pin.name}
          days={[]}
          currentDay={null}
          onMove={() => {}}
          onRemove={() => {
            close();
            trip.toggleEvent(pin.id);
            show('Saiu da agenda');
          }}
        />
      );
    }
    const range = dayRanges.find((r) => (assignmentsByDestination.get(r.destinationId) ?? []).some((a) => a.place.id === pin.id));
    const assignment = range && assignmentsByDestination.get(range.destinationId)?.find((a) => a.place.id === pin.id);
    if (!range || !assignment || assignment.skipped || !tripStartISO) return null;
    // visão da convidada: lugar de outra pessoa em que ela não vai não tem ação no pino
    if (isGuestView && !canArrange(assignment.place) && !isMyPlace(assignment.place)) return null;
    const startISO = tripStartISO;
    return (
      <MapPinActions
        name={pin.name}
        days={
          canArrange(assignment.place)
            ? range.globalDayIndexes.map((g, i) => ({ value: String(i), label: mapDayLabel(globalDayToISO(startISO, g)) }))
            : []
        }
        currentDay={String(assignment.localDayIndex)}
        onMove={(localDay) => {
          close();
          trip.moveItineraryItem(assignment.place.id, localDay);
          const globalDay = range.globalDayIndexes[localDay];
          const dayISO = globalDayToISO(startISO, globalDay);
          // com o mapa filtrado por um dia, o lugar some dele: o "Ver" leva ao dia novo
          show(`Movido pra ${formatISOToAgendaDay(dayISO)}`, { label: 'Ver', onClick: () => setDayFilter(globalDay) });
        }}
        // visão da convidada (revisão 06/dez): só tira da agenda o lugar em que ela vai
        onRemove={
          isGuestView && !isMyPlace(assignment.place)
            ? undefined
            : () => {
                close();
                removeFromAgenda(assignment.place);
              }
        }
      />
    );
  }

  // a agenda da cidade (ou da viagem, em "Todas") ainda sem nenhum lugar: um card só no topo (ajustes-101)
  const agendaScope = roteiroDestination ? [roteiroDestination.id] : dayRanges.map((r) => r.destinationId);
  const agendaEmpty = agendaScope.every((id) => (assignmentsByDestination.get(id) ?? []).length === 0);

  /**
    "Dicas" (ajustes-100): tela própria da cidade. Antes de empilhar, guarda parte, cidade, dia e
    Lista | Mapa no state desta entrada do histórico — o voltar (da AppBar ou o deslize do Safari)
    reabre igual.
  */
  function openTips(destinationId: string) {
    const state: ItineraryNavState = {
      part,
      // nas Sugestões em "Todas", a Agenda continua em "Todas"
      destinationId: roteiroDestination?.id ?? (part === 'sugestoes' ? undefined : destinationId),
      view: roteiroView,
      ...(selectedDayISO ? { dayISO: selectedDayISO } : {}),
    };
    navigate('/roteiro', { replace: true, state });
    navigate(`/roteiro/dicas/${destinationId}`);
  }

  /** parada na sequência do dia (ajustes-104: no trilho, numerada no dia todo) */
  function renderStop(
    assignment: ItineraryItemAssignment,
    number: number,
    isLast: boolean,
    range: DestinationDayRange,
    dateISO: string,
    layout: DayLayout,
  ) {
    const place = assignment.place.placeId ? getPlaceById(assignment.place.placeId) : undefined;
    const tags = stopTags(assignment.place, place);
    const isOsm = assignment.place.source === 'osm';
    const stopParts = stopPhotoParts(
      {
        key: `place:${assignment.place.id}`,
        label: placeLabel(assignment.place),
        dayISO: dateISO,
        placeSelectionId: assignment.place.id,
        eventId: null,
      },
      true,
    );
    const guest = guestOf(assignment.place);
    return (
      <TimelineStop
        key={assignment.place.id}
        id={stopId(assignment.place.id)}
        rail
        titleAdornment={
          assignment.pinned && (
            <span className={styles.pinned} role="img" aria-label="Fixado neste dia">
              <Icon icon={Pin} />
            </span>
          )
        }
        guestTag={guest.suggestedBy && <MemberTag member={guest.suggestedBy} />}
        guestOnlyColor={guestOnlyColor(assignment.place)}
        orderLabel={`Parada ${number}`}
        title={placeLabel(assignment.place)}
        onTitleClick={place ? () => openPlaceDetail(assignment.place.id) : undefined}
        tags={
          <>
            <CategoryTags tags={tags} />
            {placeInfoLines(place, dateISO)}
            {groupLine(assignment.place)}
          </>
        }
        description={place?.description ?? assignment.place.address}
        photoSearchTitle={place ? (place.wikiTitle ?? place.name) : isOsm ? placeLabel(assignment.place) : undefined}
        photoUrl={placePhotoUrl(place) ?? undefined}
        fallbackIcon={placeIllustrationIcon(place?.categories ?? (isOsm ? assignment.place.categories : undefined))}
        skipped={assignment.skipped}
        isLast={isLast}
        photos={stopParts.thumbs}
        isNew={trip.unseenUpdates.roteiro.includes(assignment.place.id)}
        {...stopControls({ assignment, range, dateISO, place, photoButton: stopParts.button, layout })}
      />
    );
  }

  /*
    O dia numa sequência só (ajustes-104): Manhã / Tarde / Noite, só os períodos com algo. Rótulo no
    estilo do blockLabel, com o ícone sobre a linha do dia, que segue contínua entre os períodos. Os
    itens com hora ficam com a hora à esquerda; as paradas, numeradas no dia todo (só os lugares).
    Paradas puladas no fim do dia, como antes.
  */
  function renderDayTimeline(layout: DayLayout, globalDay: number, dateISO: string, range?: DestinationDayRange) {
    const { groups, skipped } = layout;
    const total = groups.reduce((n, g) => n + g.entries.length, 0) + skipped.length;
    let position = 0;
    let stopNumber = 0;
    const renderSkipped = () =>
      range
        ? skipped.map((a) => {
            position++;
            stopNumber++;
            return renderStop(a, stopNumber, position === total, range, dateISO, layout);
          })
        : null;
    return (
      <div className={styles.dayTimeline}>
        {groups.map((group, gi) => {
          const labelId = `periodo-${globalDay}-${group.period}`;
          return (
            <section key={group.period} className={styles.periodGroup} aria-labelledby={labelId}>
              <h4 id={labelId} className={styles.periodLabel}>
                <span className={styles.periodIcon}>
                  <Icon icon={PERIOD_ICONS[group.period]} />
                </span>
                {DAY_PERIOD_LABELS[group.period]}
              </h4>
              <ul className={styles.timelineList}>
                {group.entries.map((entry) => {
                  position++;
                  const isLast = position === total;
                  if (entry.kind === 'timed') return renderAgendaRow(entry.item.item, isLast, false, true);
                  stopNumber++;
                  return range ? renderStop(entry.place.assignment, stopNumber, isLast, range, dateISO, layout) : null;
                })}
                {gi === groups.length - 1 && renderSkipped()}
              </ul>
            </section>
          );
        })}
        {groups.length === 0 && skipped.length > 0 && <ul className={styles.timelineList}>{renderSkipped()}</ul>}
      </div>
    );
  }

  // --- detalhe do lugar/evento (ajustes-110): alvo e rodapé montados do estado atual ---
  let detailTarget: SuggestionDetailTarget | null = null;
  let detailAction: ReactNode = undefined;
  if (detail.ref?.kind === 'place') {
    const selection = trip.selectedPlaces.find((s) => s.id === (detail.ref as { selectionId: string }).selectionId);
    const place = selection?.placeId ? getPlaceById(selection.placeId) : undefined;
    if (selection && place) {
      const mine = isMyPlace(selection);
      detailTarget = { kind: 'place', place, wanters: wantersOf(selection, members) };
      detailAction = (
        <AgendaAction
          name={place.name}
          inAgenda={mine}
          onAdd={() => alsoGoing(selection)}
          onView={() => {
            closeDetail();
            const dayISO = daysWithPlaces.get(selection.id);
            if (dayISO) viewInAgenda(dayISO, selection.id);
          }}
          onRemove={() => removeFromAgenda(selection)}
        />
      );
    }
  } else if (detail.ref?.kind === 'event') {
    const event = getEventById(detail.ref.eventId);
    if (event) {
      const conflict = activityConflict(trip, { cityId: event.cityId, dateISO: event.date, time: firstTime(event.time) });
      detailTarget = {
        kind: 'event',
        event,
        conflict: conflict ? { badge: conflict.eventBadge, message: conflict.message } : undefined,
      };
      detailAction = (
        <AgendaAction
          name={event.name}
          inAgenda={trip.selectedEventIds.includes(event.id)}
          onAdd={() => {
            trip.toggleEvent(event.id);
            show('Adicionado à agenda');
          }}
          onView={() => {
            closeDetail();
            viewInAgenda(event.date);
          }}
          onRemove={() => {
            trip.toggleEvent(event.id);
            show('Saiu da agenda');
          }}
        />
      );
    }
  }

  return (
    <ScreenShell
      appBar={<AppBar title="Roteiro da viagem" subtitle={trip.name || undefined} onHome={() => navigate('/inicio')} />}
      bottomNav={bottomNav}
      toast={<SaveToast visible={visible} message={message} action={toastAction} onDone={hideToast} />}
      fab={
        // "+ Adicionar" (ajustes-100; era "Adicionar lugares", ajustes-97): só na Agenda desde o 101
        part === 'agenda' && tripStartISO && dayRanges.length > 0 ? (
          <FloatingActionButton icon={Plus} label="Adicionar" onClick={() => openAddSheet()} raised={visible} />
        ) : undefined
      }
    >
      {/*
        Roteiro em duas partes (ajustes-101, muda a tela única do ajustes-100). Faixa fixa compacta
        (ajustes-103; regra do ajustes-85): na Agenda, 3 linhas — "Sugestões | Agenda" (44px), cidade +
        Lista | Mapa (40px) e as pílulas de dia (48px) —; nas Sugestões, 2 — "Sugestões | Agenda" e
        cidade + Guia prático. Sugestões: convidados → busca → seções do perfil e eventos. Agenda: link
        do Guia prático (rola com a página) → dias → "+ Adicionar".
      */}
      <div ref={screenTopRef} className={`${styles.viewPanel} relative`}>
        {/* sentinela da sombra da faixa (fora do fluxo, não entra no gap) */}
        <div ref={stickySentinelRef} className={styles.stickySentinel} aria-hidden="true" />
        <div ref={stickyBarRef} className={`${styles.stickyBar} ${barStuck ? styles.stickyBarStuck : ''}`}>
          <Tabs
            name={ROTEIRO_PART_TABS_NAME}
            label="Parte do roteiro"
            variant="main"
            items={[
              { value: 'sugestoes', label: 'Sugestões', icon: Sparkles },
              { value: 'agenda', label: 'Agenda', icon: CalendarDays },
            ]}
            value={part}
            onChange={(v) => choosePart(v as RoteiroPart)}
          />
          <div className="flex items-center gap-2">
            {/*
              select da cidade (ajustes-103: 40px, era 48; pino 18px; flexível, trunca nome longo sem
              empurrar o vizinho). A fonte fica em 16px pela regra do iPhone (global.css): abaixo disso o
              Safari dá zoom ao tocar.
            */}
            <div className="relative min-w-0 flex-1">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3 z-10 size-[18px] -translate-y-1/2 text-(--accent-dark)"
                aria-hidden="true"
              />
              <NativeSelect
                className="w-full"
                selectClassName="h-10 truncate rounded-md bg-background pr-9 pl-9 text-(length:--text-base) font-semibold text-foreground focus-visible:ring-0"
                aria-label={part === 'sugestoes' ? 'Cidade das sugestões' : 'Cidade da agenda'}
                value={part === 'sugestoes' ? (sugDestination?.id ?? '') : roteiroCity}
                onChange={(e) => handleRoteiroCityChange(e.target.value)}
              >
                {/* sugestão é sempre de uma cidade: "Todas" só na Agenda (ajustes-101; "Todas as cidades" até o 103) */}
                {part === 'agenda' && (
                  <NativeSelectOption value="all" aria-label="Todas as cidades">
                    Todas
                  </NativeSelectOption>
                )}
                {citiesByDate.map((d) => (
                  <NativeSelectOption key={d.id} value={d.id}>
                    {shortCityLabel(d.city)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            {/* Agenda: Lista | Mapa na linha da cidade (ajustes-103; antes tinha linha própria, ajustes-101d) */}
            {part === 'agenda' && (
              <Tabs
                name={ROTEIRO_VIEW_TABS_NAME}
                label="Visualização da agenda"
                variant="soft"
                compact
                items={[
                  { value: 'lista', label: 'Lista', icon: List },
                  { value: 'mapa', label: 'Mapa', icon: MapIcon },
                ]}
                value={roteiroView}
                onChange={(v) => chooseView(v as 'lista' | 'mapa')}
              />
            )}
            {/* Sugestões: Guia prático (era "Dicas", ajustes-102) ao lado do select; na Agenda vira link abaixo da faixa */}
            {part === 'sugestoes' && sugDestination && (
              <Button
                variant="secondary"
                className={`relative h-10 shrink-0 max-[359px]:px-3 ${styles.hit44}`}
                onClick={() => openTips(sugDestination.id)}
                aria-label={`Guia prático de ${sugDestination.city}`}
              >
                <Icon icon={BookOpen} />
                <span className="max-[359px]:sr-only">Guia prático</span>
              </Button>
            )}
          </div>
          {/* pílulas de dia (ajustes-103: presas na faixa, 48px, "Todos") */}
          {part === 'agenda' && tripStartISO && visibleDays.length > 1 && (
            <Tabs
              name="itinerary-day"
              label="Dia do roteiro"
              variant="pill-date"
              compact
              items={[
                { value: 'all', label: 'Todos', ariaLabel: 'Todos os dias' },
                ...visibleDays.map((globalDay) => {
                  const { monthAbbrev, day } = formatISOToDayPill(globalDayToISO(tripStartISO, globalDay));
                  // a pílula de hoje diz "Hoje" no lugar do mês (ajustes-94)
                  const isToday = today?.globalDay === globalDay;
                  // dia cheio pro ritmo (ajustes-104): pontinho âmbar e ", dia cheio" pro leitor de tela
                  const full = Boolean(dayLayouts.get(globalDay)?.load);
                  return {
                    value: String(globalDay),
                    label: `${isToday ? 'Hoje, ' : ''}${formatISOToWeekdayDisplay(globalDayToISO(tripStartISO, globalDay))}${full ? ', dia cheio' : ''}`,
                    pillTop: isToday ? 'Hoje' : monthAbbrev,
                    pillBottom: day,
                    alert: full,
                  };
                }),
              ]}
              value={activeDayFilter === 'all' ? 'all' : String(activeDayFilter)}
              onChange={(v) => chooseDay(v === 'all' ? 'all' : Number(v))}
            />
          )}
        </div>

        {part === 'sugestoes' && sugDestination && (
          <div
            role="tabpanel"
            id={`${ROTEIRO_PART_TABS_NAME}-panel-sugestoes`}
            aria-labelledby={`${ROTEIRO_PART_TABS_NAME}-tab-sugestoes`}
            className={styles.partPanel}
          >
            {/* Sugestões dos convidados (ajustes-100): só com plano sem resposta na cidade */}
            {/* a convidada não responde ao que os outros puseram (ajustes-121, revisão 06/dez) */}
            {!isGuestView && guestChoices.length > 0 && (
              <Card asChild className="gap-3 px-4">
                <section id={GUEST_SUGGESTIONS_ID} aria-labelledby={`${GUEST_SUGGESTIONS_ID}-titulo`}>
                  <h3 id={`${GUEST_SUGGESTIONS_ID}-titulo`} className={styles.guestTitle}>
                    <Icon icon={Users} /> Novidades dos convidados · {pendingGuestCount}
                  </h3>
                  <GuestChoicesList
                    choices={guestChoices}
                    onOpen={(id) => {
                      const choice = guestChoices.find((c) => c.cardId === id);
                      if (!choice) return;
                      // lugar do app: o detalhe (ajustes-110); plano escrito à mão: a parada na Agenda
                      if (choice.place) openPlaceDetail(choice.cardId);
                      else showGuestPlan(choice);
                    }}
                    onJoin={joinGuestChoice}
                    onNotGoing={(choice) => {
                      const selection = trip.selectedPlaces.find((s) => s.id === choice.cardId);
                      if (selection) notGoing(selection);
                    }}
                    onView={showGuestPlan}
                    rowId={guestRowId}
                  />
                </section>
              </Card>
            )}

            {/* abre a folha de busca dos ajustes 97/99 (busca ao vivo, prévia, "Em qual dia?") — só com a cidade com datas */}
            {tripStartISO && dayRanges.some((r) => r.destinationId === sugDestination.id) && (
              <Button
                variant="secondary"
                fullWidth
                className="h-12 justify-start font-normal text-muted-foreground"
                onClick={() => openAddSheet(null, sugDestination.id, 'sugestoes')}
              >
                <Icon icon={Search} /> Buscar um lugar em {sugDestination.city}
              </Button>
            )}

            <SuggestionsPanel
              key={sugDestination.id}
              destination={sugDestination}
              onToast={show}
              dayOfSelection={agendaDayOf}
              onViewInAgenda={viewInAgenda}
            />
          </div>
        )}

        {part === 'agenda' && (
          <div
            role="tabpanel"
            id={`${ROTEIRO_PART_TABS_NAME}-panel-agenda`}
            aria-labelledby={`${ROTEIRO_PART_TABS_NAME}-tab-agenda`}
            className={styles.viewPanel}
          >
            {/*
              De quem é o roteiro (ajustes-111): logo abaixo da faixa fixa, na Lista e no Mapa; só com
              convidado que já entrou. Chips do ToggleGroup (os do Perfil: 40px, alvo de 44px), seleção
              única que nunca fica vazia; rolam pro lado se não couberem.
            */}
            {joinedGuests.length > 0 && (
              <ScrollArea type="scroll" orientation="horizontal" className="-mx-4">
                <ToggleGroup
                  type="single"
                  variant="outline"
                  spacing={2}
                  className="w-max flex-nowrap rounded-none px-4 py-1"
                  aria-label="Roteiro de quem"
                  value={activeWho}
                  onValueChange={(v) => v && setWhoFilter(v)}
                >
                  {[
                    { value: 'todos', label: 'Todos' },
                    { value: 'meu', label: 'Meu roteiro' },
                    ...joinedGuests.map((g) => ({ value: g.id, label: g.shortName })),
                  ].map((o) => (
                    <ToggleGroupItem key={o.value} value={o.value} className={`${chipItemClass} whitespace-nowrap`}>
                      {o.value === activeWho && <Icon icon={Check} />}
                      {o.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </ScrollArea>
            )}

            {/* Guia prático na Agenda (ajustes-103): link discreto logo abaixo da faixa, rola com a página; some em "Todas" */}
            {roteiroDestination && (
              <button
                type="button"
                className={styles.guideLink}
                onClick={() => openTips(roteiroDestination.id)}
              >
                <Icon icon={BookOpen} /> Guia prático de {roteiroDestination.city}
                <Icon icon={ChevronRight} />
              </button>
            )}

            {/* agenda vazia (ajustes-101): um card só no topo, nada repetido dia a dia */}
            {tripStartISO && dayRanges.length > 0 && agendaEmpty && (
              <Card className="gap-3 px-4">
                <p className={styles.emptyAgendaTitle}>
                  {roteiroDestination
                    ? `A agenda de ${roteiroDestination.city} ainda está vazia`
                    : 'A agenda da viagem ainda está vazia'}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Button onClick={() => choosePart('sugestoes')}>
                    <Icon icon={Sparkles} /> Ver sugestões
                  </Button>
                  <span className="text-(length:--text-sm) text-muted-foreground">ou toque em + Adicionar</span>
                </div>
              </Card>
            )}

            {!tripStartISO || !tripEndISO || dayRanges.length === 0 ? (
              <EmptyTripState message="Nenhum destino com datas completas ainda. Preencha as datas em Destinos pra ver o roteiro dia a dia." />
            ) : (
              <>
                {roteiroView === 'mapa' && (
                  <div
                    role="tabpanel"
                    id={`${ROTEIRO_VIEW_TABS_NAME}-panel-mapa`}
                    aria-labelledby={`${ROTEIRO_VIEW_TABS_NAME}-tab-mapa`}
                    className={styles.viewPanel}
                    ref={mapPanelRef}
                  >
                    <RouteMap
                      cityLabel={roteiroDestination?.city ?? 'esta viagem'}
                      pins={filteredMapPins}
                      missingCount={mapMissingCount}
                      routeByDay
                      pinActions={mapPinActions}
                      controlsSide="left"
                      flashPin={flashPin}
                      height={mapHeight}
                    />
                  </div>
                )}

                {roteiroView === 'lista' && (
                  <div
                    role="tabpanel"
                    id={`${ROTEIRO_VIEW_TABS_NAME}-panel-lista`}
                    aria-labelledby={`${ROTEIRO_VIEW_TABS_NAME}-tab-lista`}
                    className={styles.viewPanel}
                  >
                    {trip.selectedPlaces.some(isMyPlace) && (
                      <p className="m-0 flex items-start gap-2 text-(length:--text-sm) text-muted-foreground">
                        <Icon icon={Route} className="mt-0.5" />
                        <span>
                          Organizamos os dias juntando os lugares que ficam perto. Quando você escolhe o dia de um lugar, ele fica fixo nesse dia{' '}
                          <Icon icon={Pin} />.
                        </span>
                      </p>
                    )}

                    <ul ref={dayListRef} className={styles.dayList}>
                      {visibleDays
                        .filter((globalDay) => activeDayFilter === 'all' || globalDay === activeDayFilter)
                        .map((globalDay) => {
                          const dateISO = globalDayToISO(tripStartISO, globalDay);
                          const range = findRangeForGlobalDay(dayRanges, globalDay);

                          if (!range) {
                            const freeLayout = dayLayouts.get(globalDay) ?? layoutDay(globalDay);
                            return (
                              <Card asChild className="px-4">
                              <li key={`free-${globalDay}`} className={styles.dayCard}>
                                <div className={styles.dayHeader}>
                                  <h3 className={styles.dayTitle}>
                                    <Icon icon={CalendarDays} />{' '}
                                    {formatISOToLongWeekday(dateISO)}
                                  </h3>
                                  <span className={styles.daySubtitle}>
                                    Dia livre — nenhum destino cadastrado pra esse dia
                                  </span>
                                </div>
                                {freeLayout.groups.length > 0 && renderDayTimeline(freeLayout, globalDay, dateISO)}
                              </li>
                              </Card>
                            );
                          }

                          const localDay = range.globalDayIndexes.indexOf(globalDay);
                          const dayLayout = dayLayouts.get(globalDay) ?? layoutDay(globalDay);
                          const dayItems = [...dayLayout.active, ...dayLayout.skipped];
                          const neighborhoods = dayNeighborhoods(dayLayout.active);
                          // Agenda entra pela data (evento, voo, check-in…), mesmo num dia de fronteira
                          // que o roteiro atribui ao destino seguinte (ex.: Feira de San Telmo no 22/11).
                          const dayAgenda = agenda.filter((a) => a.dateISO === dateISO && agendaItemVisible(activeWho, a.kind));
                          // dia de fronteira (ajustes-94): continua contando pra cidade de chegada, mas o
                          // cabeçalho diz de onde se sai — "Buenos Aires → Santiago"
                          const leaving = trip.destinations.find(
                            (d) => d.id !== range.destinationId && d.dateEnd === dateISO && d.dateStart !== dateISO,
                          );

                          return (
                            <Card asChild className="px-4">
                            <li key={`${range.destinationId}-${localDay}`} id={dayCardId(globalDay)} className={styles.dayCard}>
                              <div className={styles.dayHeader}>
                                <h3 className={styles.dayTitle}>
                                  <Icon icon={CalendarDays} />{' '}
                                  {formatISOToLongWeekday(dateISO)}
                                  {/* bairro(s) onde o dia se concentra (ajustes-80) */}
                                  {neighborhoods && <span className="font-normal"> · {neighborhoods}</span>}
                                </h3>
                                <span className={styles.daySubtitle}>
                                  <Icon icon={MapPin} />{' '}
                                  {leaving ? `${leaving.city} → ${range.city}` : range.city} · Dia {globalDay + 1} de{' '}
                                  {totalDays}
                                </span>
                                {/* dia cheio pro ritmo do Perfil (ajustes-104): só informa — --warning 5.89:1, com ícone */}
                                {dayLayout.load && (
                                  <p className="m-0 mt-1 flex items-start gap-1 text-(length:--text-sm) font-medium text-warning">
                                    <Icon icon={TriangleAlert} className="mt-0.5 shrink-0" /> {dayLayout.load.message}
                                  </p>
                                )}
                              </div>

                              <div className={styles.dayBlocks}>
                                {/* Manhã / Tarde / Noite, uma sequência só (ajustes-104; eram os blocos Agenda do dia e Lugares) */}
                                {(dayLayout.groups.length > 0 || dayLayout.skipped.length > 0) &&
                                  renderDayTimeline(dayLayout, globalDay, dateISO, range)}

                                {/* filtro de quem (ajustes-111): dia sem parada dessa pessoa, sem esconder o dia */}
                                {activeWho !== 'todos' && dayItems.length === 0 && (
                                  <p className={styles.freeDay}>Nada {whoName} neste dia.</p>
                                )}

                                {/* dia sem nada (ajustes-101): só a linha discreta, sem mensagem nem botão repetidos */}
                                {activeWho === 'todos' && dayAgenda.length === 0 && dayItems.length === 0 && (
                                  <p className={styles.freeDay}>Dia livre</p>
                                )}
                              </div>
                            </li>
                            </Card>
                          );
                        })}

                      {activeDayFilter === 'all' && !roteiroDestination && agendaOutsideTrip.length > 0 && (
                        <Card asChild className="px-4">
                        <li className={styles.dayCard}>
                          <div className={styles.dayHeader}>
                            <h3 className={styles.dayTitle}>
                              <Icon icon={CalendarX} />{' '}Fora das datas da viagem
                            </h3>
                            <span className={styles.daySubtitle}>
                              Confira se a data foi digitada certa — a viagem vai de {formatISOToDisplay(tripStartISO)} a{' '}
                              {formatISOToDisplay(tripEndISO)}.
                            </span>
                          </div>
                          {renderAgenda(agendaOutsideTrip, true)}
                        </li>
                        </Card>
                      )}
                    </ul>
                  </div>
                )}
              </>
            )}

            {/* espaço no fim pro botão flutuante não cobrir o último item (ajustes-97) */}
            <div className={styles.fabSpace} aria-hidden="true" />
          </div>
        )}

        {!isGuestView && isRoteiroComplete(trip) && trip.companions.length === 0 && (
          <SuggestionCard
            message="Já tem lugares escolhidos. Quer convidar alguém pra essa viagem?"
            actionLabel="Convidar companheiros"
            to="/convidar"
            storageKey="convidar-companheiros"
          />
        )}

        <SuggestionDetailSheet
          target={detailTarget}
          open={detail.open}
          onOpenChange={(open) => setDetail((d) => ({ ...d, open }))}
          action={detailAction}
          budget={trip.quiz.budget}
        />

        {tripStartISO && dayRanges.length > 0 && (
          <AddPlacesSheet
            key={addSheet.key}
            open={addSheet.open}
            onOpenChange={(open) => setAddSheet((prev) => ({ ...prev, open }))}
            destinations={trip.destinations.filter((d) => dayRanges.some((r) => r.destinationId === d.id))}
            dayRanges={dayRanges}
            tripStartISO={tripStartISO}
            cityId={
              // o evento da Agenda e a busca das Sugestões mandam a cidade deles (ajustes-100/101)
              addSheet.destinationId ??
              (roteiroDestination && dayRanges.some((r) => r.destinationId === roteiroDestination.id) ? roteiroDestination.id : null)
            }
            fallbackDestinationId={addSheet.destinationId ?? sheetFallbackDestination}
            selectedDayISO={addSheet.dayISO ?? null}
            dayOfSelection={(id) => daysWithPlaces.get(id) ?? null}
            askDay={addSheet.origin !== 'sugestoes'}
            onAdded={(id, destinationId, dayISO) => {
              if (addSheet.origin !== 'sugestoes' && roteiroView === 'mapa') {
                // "+ Adicionar" no Mapa (ajustes-101e): continua no mapa, no dia do lugar (se as
                // pílulas estão num dia) e o pino novo pulsa; sem dia, o toast "Ver" leva ao dia calculado
                setAddSheet((prev) => ({ ...prev, open: false }));
                if (roteiroCity !== 'all' && roteiroCity !== destinationId) setRoteiroCity(destinationId);
                if (dayISO && dayFilter !== 'all' && tripStartISO) setDayFilter(daysBetween(tripStartISO, dayISO) - 1);
                setFlashPin({ id, seq: Date.now() });
                if (dayISO) show('Salvo');
                else setAddedWithoutDay(id);
                return;
              }
              if (!dayISO) {
                // sem dia — busca das Sugestões (ajustes-101b) ou "App escolhe" da Agenda (101d): entra
                // pela proximidade, a folha fecha e o toast "Adicionado à agenda · Ver" leva ao dia calculado
                setAddSheet((prev) => ({ ...prev, open: false }));
                setAddedWithoutDay(id);
                return;
              }
              showStop(id, destinationId, dayISO);
              show('Salvo');
            }}
            onGoTo={(id, destinationId) => showStop(id, destinationId, daysWithPlaces.get(id) ?? null)}
            onShowSuggestions={
              // "Ver sugestões pra {cidade}" no fim da folha da Agenda: fecha e troca pra Sugestões nessa cidade
              addSheet.origin === 'sugestoes'
                ? undefined
                : (destinationId) => {
                    setAddSheet((prev) => ({ ...prev, open: false }));
                    if (roteiroCity !== 'all') setRoteiroCity(destinationId);
                    choosePart('sugestoes');
                  }
            }
          />
        )}
    </div>

      {/* "{lugar} agora é a parada N" depois de mover (ajustes-104) */}
      <p className="visually-hidden" aria-live="polite">
        {liveMessage}
      </p>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={handleStopPhotos}
        aria-hidden="true"
        tabIndex={-1}
      />

      {viewer && viewerPhoto && (
        <PhotoViewer
          photo={viewerPhoto}
          sequence={viewerSequence.some((p) => p.id === viewerPhoto.id) ? viewerSequence : [viewerPhoto]}
          days={tripDays(trip.destinations)}
          onNavigate={(photoId) => setViewer({ key: viewer.key, photoId })}
          onRemove={removeViewerPhoto}
          onClose={() => setViewer(null)}
        />
      )}
    </ScreenShell>
  );
}
