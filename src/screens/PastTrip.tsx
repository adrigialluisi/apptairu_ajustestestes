import { Camera, ChevronRight, ImagePlay, Landmark, List, Luggage, Map as MapIcon, MapPin, Route, Sparkles, Ticket, UtensilsCrossed, Wallet, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  RESERVATION_ICON,
  SuggestionDetailSheet,
  type SuggestionDetailTarget,
} from '../components/suggestions/SuggestionDetailSheet';
import { focusCard } from '../utils/focusCard';
import { cn } from '@/lib/utils';
import { AppBar } from '../components/shell/AppBar';
import { Button } from '../components/shell/Button';
import { Icon } from '../components/shell/Icon';
import { Switch } from '../components/shell/Switch';
import { ScreenShell } from '../components/shell/ScreenShell';
import { Tabs } from '../components/shell/Tabs';
import { RouteMap, type RouteMapPin } from '../components/itinerary/RouteMap';
import { StoryPlayer } from '../components/recap/StoryPlayer';
import { ExamplePhotoDialog, type AlbumPhoto, type AlbumPhotoItem } from '../components/recap/ExamplePhotoDialog';
import { TravelerAvatar } from '../components/recap/TravelerAvatar';
import {
  EXAMPLE_TRAVELERS,
  getExamplePastTrip,
  photosOfStop,
  type PastTripReservation,
  type PastTripStop,
  type PastTripStopKind,
} from '../data/examplePastTrips';
import { useMemories } from '../context/MemoriesContext';
import { usePlaceThumbnail } from '../hooks/usePlaceThumbnail';
import { formatISOToDayPill, formatISOToDisplay, formatISOToShortDay, formatISOToWeekdayDisplay } from '../utils/dateMask';
import { shortCityLabel } from '../utils/cityLabel';
import { formatMoney, formatRate, RATES_AS_OF, RATES_SOURCE_LABEL } from '../utils/money';
import { joinPt } from '../utils/retrospective';
import {
  brlDiffSentence,
  compareBRL,
  dayNumberOf,
  pastTripRate,
  reservationCost,
  reservationDates,
  shortName,
  STOP_KIND_COST_LABEL,
  stopCostLabel,
  stopLocation,
  stopsByDay,
  tripCostSummary,
  toBRLAtTrip,
  tripTotalCost,
} from '../utils/pastTrip';
import styles from './PastTrip.module.css';

const KIND_ICON: Record<PastTripStopKind, LucideIcon> = {
  lugar: Landmark,
  restaurante: UtensilsCrossed,
  evento: Ticket,
};

/** mais que isso no lugar: 5 fotos + um quadrado "+N" */
const MAX_TILES = 6;

/** O valor pago fica na moeda em que foi pago (euro); o real é referência, sempre dizendo de qual cotação (ajustes-120). */
function eur(amount: number): string {
  return formatMoney(amount, 'EUR');
}

/** "€ 1" — uma unidade da moeda, sem centavos */
function oneUnit(currencyCode: string): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currencyCode, maximumFractionDigits: 0 }).format(1);
}

interface AlbumDay {
  dayISO: string;
  number: number;
  city: string;
  cityId: string;
  stops: PastTripStop[];
}

/** até 2 bairros do dia ("Baixa e Alfama"); sem bairro, a cidade */
function dayPlaces(day: AlbumDay): string {
  const counts = new Map<string, number>();
  for (const s of day.stops) if (s.neighborhood) counts.set(s.neighborhood, (counts.get(s.neighborhood) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => n);
  return top.length > 0 ? joinPt(top) : day.city;
}

const dayId = (dayISO: string) => `dia-${dayISO}`;
/** id da linha do lugar no álbum — o "Ver no roteiro" de um ingresso rola até ela (ajustes-112) */
const stopAnchor = (stopId: string) => `parada-${stopId}`;

/** abas da viagem passada (ajustes-118); a escolhida vai pra URL (`?aba=`) */
type PastTripTab = 'roteiro' | 'reservas' | 'custos';
const PAST_TABS: PastTripTab[] = ['roteiro', 'reservas', 'custos'];
const TABS_NAME = 'past-tab';
const isPastTab = (v: string | null): v is PastTripTab => PAST_TABS.includes(v as PastTripTab);

/** grupos da seção Reservas, nessa ordem (ajustes-112) */
const RESERVATION_GROUPS: { key: string; title: string; kinds: PastTripReservation['kind'][] }[] = [
  { key: 'transporte', title: 'Transporte', kinds: ['voo', 'trem'] },
  { key: 'hospedagem', title: 'Hospedagem', kinds: ['hospedagem'] },
  { key: 'ingressos', title: 'Ingressos', kinds: ['ingresso'] },
];

/**
 * Viagem passada (rota /viagem-passada/:id). Desde o ajustes-118, em ABAS, no lugar da página longa:
 * - Topo: cidades, datas e quem foi (o custo fica só na aba Custos) e
 *   "Gerar recordação" — ou, já gerada, "Ver recordação" + "Trocar fotos".
 * - Abas presas no topo: Roteiro · Reservas · Custos (`?aba=`, pra voltar da recordação na mesma aba).
 * - Roteiro: o álbum por dia do ajustes-91 — filtro por pessoa (só filtra as fotos), faixa presa
 *   logo abaixo das abas igual à da Agenda do Roteiro (ajustes-119: cidade + Lista | Mapa com texto e
 *   as pílulas de dia com "Todos", que filtram a Lista e o Mapa), cabeçalho do dia preso abaixo dela, e cada lugar numa linha (ícone, nome · localização, "Foto" à direita) com as fotos em grade
 *   de 3. Sem descrição nem custo no lugar (ajustes-118).
 * - Reservas: o conteúdo do card do ajustes-112, sem o Collapsible.
 * - Custos: o "Quanto custou" (ajustes-77/112) e o detalhe por dia; o nome do lugar leva ao Roteiro.
 */
export function PastTrip() {
  const { id } = useParams();
  const navigate = useNavigate();
  const trip = getExamplePastTrip(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const abaParam = searchParams.get('aba');
  const tab: PastTripTab = isPastTab(abaParam) ? abaParam : 'roteiro';
  const [view, setView] = useState<'lista' | 'mapa'>('lista');
  // faixa da aba Roteiro (ajustes-119, igual à da Agenda): cidade ('all' = Todas) e dia ('all' = Todos), que filtram
  const [cityFilter, setCityFilter] = useState('all');
  const [dayFilter, setDayFilter] = useState('all');
  const [person, setPerson] = useState('todos');
  // fotos adicionadas agora (só no aparelho, como no roteiro em andamento) — por lugar
  const [added, setAdded] = useState<Record<string, AlbumPhoto[]>>({});
  const [viewer, setViewer] = useState<{ items: AlbumPhotoItem[]; index: number } | null>(null);
  const [barHeight, setBarHeight] = useState(60);
  const heroUrl = usePlaceThumbnail(trip?.cityForPhoto ?? '');
  const barRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const targetStop = useRef<PastTripStop | null>(null);
  const urlsRef = useRef<string[]>([]);
  const tabsRef = useRef<HTMLDivElement>(null);
  const tabsBarRef = useRef<HTMLDivElement>(null);
  const [tabsHeight, setTabsHeight] = useState(60);
  const { recaps } = useMemories();
  const savedRecap = id ? recaps[id] : undefined;
  const [playing, setPlaying] = useState(false);
  /** aba Custos (ajustes-120): mostrar cada valor em reais pela cotação da época — estado da tela, não vai pra URL */
  const [showBRL, setShowBRL] = useState(false);
  // Reservas (ajustes-112): o toque numa linha abre a folha do ajustes-110
  const [detail, setDetail] = useState<{ open: boolean; reservation: PastTripReservation | null }>({
    open: false,
    reservation: null,
  });

  useEffect(() => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)), []);

  // altura da faixa das abas: a faixa do álbum prende logo abaixo dela
  useEffect(() => {
    const el = tabsBarRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTabsHeight(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // altura da faixa presa do álbum: o cabeçalho do dia prende logo abaixo dela
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBarHeight(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, tab]);

  if (!trip?.cities) return <Navigate to="/inicio" replace />;

  const cities = trip.cities;
  const costs = tripCostSummary(trip);
  // total com as reservas (ajustes-112): paradas + voos, trem e hospedagem; ingresso não soma 2 vezes
  const totals = tripTotalCost(trip);
  const reservations = [...(trip.reservations ?? [])].sort((a, b) => a.startISO.localeCompare(b.startISO));
  const maxKindTotal = Math.max(...costs.byKind.map((k) => k.total), 1);
  // em reais (ajustes-120): cotação da época da viagem (pastTripRates.json) × a cotação fixa do app, com data
  const rate = pastTripRate(trip.id);
  const brl = rate ? compareBRL(totals.total, rate) : null;
  /** com o interruptor ligado, o valor em reais pela cotação da época, logo abaixo do euro */
  const atTrip = (amountEUR: number) =>
    showBRL && rate && amountEUR > 0 ? (
      <span className="block text-(length:--text-sm) font-normal text-muted-foreground tabular-nums">
        <span className="visually-hidden">na época: </span>
        {formatMoney(toBRLAtTrip(amountEUR, rate), 'BRL')}
      </span>
    ) : null;

  const days: AlbumDay[] = cities.flatMap((city) =>
    stopsByDay(city).map(({ dayISO, stops: dayStops }) => ({
      dayISO,
      number: dayNumberOf(trip, dayISO),
      city: city.city,
      cityId: city.id,
      stops: dayStops,
    })),
  );
  // filtro da faixa (ajustes-119): a cidade deixa só os dias dela nas pílulas; o dia deixa só ele
  const cityDaysList = cityFilter === 'all' ? days : days.filter((d) => d.cityId === cityFilter);
  const shownDays = dayFilter === 'all' ? cityDaysList : cityDaysList.filter((d) => d.dayISO === dayFilter);
  const selectedCity = cities.find((c) => c.id === cityFilter);

  function chooseCity(next: string) {
    setCityFilter(next);
    // o dia escolhido só continua se for da cidade nova
    if (next !== 'all' && !days.some((d) => d.dayISO === dayFilter && d.cityId === next)) setDayFilter('all');
  }

  const photosOf = (stop: PastTripStop): AlbumPhoto[] => {
    const all: AlbumPhoto[] = [...photosOfStop(stop.id), ...(added[stop.id] ?? [])];
    return person === 'todos' ? all : all.filter((p) => p.addedBy === person);
  };

  const dayLabel = (day: AlbumDay) => `Dia ${day.number} · ${formatISOToShortDay(day.dayISO)}`;

  function openPhoto(day: AlbumDay, photoId: string) {
    const items: AlbumPhotoItem[] = day.stops.flatMap((stop) =>
      photosOf(stop).map((photo) => ({ photo, placeName: stop.name, dayLabel: dayLabel(day) })),
    );
    const index = items.findIndex((it) => it.photo.id === photoId);
    if (index >= 0) setViewer({ items, index });
  }

  /**
   * Troca de aba (ajustes-118): vai pra URL sem empilhar no histórico e sem o "volta pro topo" de toda
   * navegação (`keepScroll`). Se a página já rolou além do começo das abas, volta pra ele — a aba
   * nova começa do começo, logo abaixo da faixa presa; com o topo à vista, nada se mexe.
   */
  function changeTab(next: PastTripTab) {
    setSearchParams({ aba: next }, { replace: true, state: { keepScroll: true } });
    requestAnimationFrame(() => {
      const el = tabsRef.current;
      const scroller = el?.closest('main');
      if (!el || !scroller) return;
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      if (top >= 0) return;
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }

  const recapPath = `/viagem-passada/${trip.id}/recordacao?aba=${tab}`;

  /**
   * "Ver no roteiro" do ingresso e o nome do lugar no detalhe por dia de Custos: troca pra aba
   * Roteiro, no álbum, e rola até o lugar, que pisca
   */
  function viewStop(stopId: string) {
    setDetail((d) => ({ ...d, open: false }));
    setView('lista');
    setPerson('todos');
    // o lugar precisa aparecer: a faixa volta pra Todas as cidades e Todos os dias
    setCityFilter('all');
    setDayFilter('all');
    if (tab !== 'roteiro') changeTab('roteiro');
    setTimeout(() => focusCard(stopAnchor(stopId)), 250);
  }

  const detailTarget: SuggestionDetailTarget | null = detail.reservation
    ? { kind: 'reservation', reservation: detail.reservation, cost: reservationCost(trip, detail.reservation) }
    : null;
  const detailStopId = detail.reservation?.kind === 'ingresso' ? detail.reservation.stopId : undefined;

  function pickPhotos(stop: PastTripStop) {
    targetStop.current = stop;
    fileRef.current?.click();
  }

  function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const stop = targetStop.current;
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    if (!stop || files.length === 0) return;
    const photos: AlbumPhoto[] = files.map((file) => {
      const url = URL.createObjectURL(file);
      urlsRef.current.push(url);
      return {
        id: `album-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        stopId: stop.id,
        url,
        author: '',
        license: '',
        sourcePage: '',
        addedBy: 'voce',
        local: true,
      };
    });
    setAdded((prev) => ({ ...prev, [stop.id]: [...(prev[stop.id] ?? []), ...photos] }));
  }

  /*
    Mapa da viagem (ajustes-94): um pino por LUGAR, com o número do dia; o popup mostra o lugar e as
    fotos dele. Em ordem de visita (a linha tracejada liga os lugares nessa ordem). O RouteMap
    enquadra os pinos da cidade e do dia da faixa (fitBounds, com margem) a cada troca (ajustes-119).
  */
  const mapStops = shownDays
    .flatMap((d) => d.stops)
    .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  const pins: RouteMapPin[] = [...mapStops]
    .sort((a, b) => a.dayISO.localeCompare(b.dayISO))
    .map((s) => {
      const photos = photosOf(s).map((p) => p.url);
      const day = dayNumberOf(trip, s.dayISO);
      return {
        id: s.id,
        name: s.name,
        neighborhood: s.neighborhood,
        lat: s.lat,
        lng: s.lng,
        dayNumber: day,
        skipped: false,
        photos,
        detail: `Dia ${day}${photos.length > 0 ? ` · ${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'}` : ''}`,
      };
    });

  const personItems = [
    { value: 'todos', label: 'Todos' },
    ...EXAMPLE_TRAVELERS.map((t) => ({ value: t.id, label: t.id === 'voce' ? 'Você' : shortName(t.id) })),
  ];

  return (
    <ScreenShell appBar={<AppBar title={trip.name} subtitle="Viagem passada" onBack={() => navigate('/inicio')} />}>
      <input ref={fileRef} type="file" accept="image/*" multiple className="visually-hidden" tabIndex={-1} onChange={handleFiles} />
      <div className="flex flex-col gap-6">
        {/* topo: cidades, datas, quem foi e a recordação */}
        <Card className="gap-0 overflow-hidden py-0">
          <div className="relative h-36 bg-(--placeholder)">
            {heroUrl && <img src={heroUrl} alt="" className="size-full object-cover" />}
            <Badge variant="neutral" className="absolute top-3 left-3">
              Exemplo
            </Badge>
          </div>
          <div className="flex flex-col gap-3 p-4">
            <div className="flex flex-col gap-1">
              <p className="m-0 text-(length:--text-lg) font-semibold text-foreground">{trip.destinationsLabel}</p>
              <div className="flex items-center gap-2">
                <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                  {formatISOToDisplay(trip.startISO)} – {formatISOToDisplay(trip.endISO)} · {trip.companionsLabel}
                </p>
                {/* quem viajou (fictícios, ajustes-79): os mesmos avatares das fotos */}
                <span
                  className="flex -space-x-1"
                  role="img"
                  aria-label={`Viajaram: ${EXAMPLE_TRAVELERS.map((t) => shortName(t.id)).join(', ')}`}
                >
                  {EXAMPLE_TRAVELERS.map((t) => (
                    <TravelerAvatar key={t.id} travelerId={t.id} />
                  ))}
                </span>
              </div>
            </div>
            {savedRecap ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <Button variant="primary" className="min-w-0 flex-1" onClick={() => setPlaying(true)}>
                    <Icon icon={ImagePlay} /> Ver recordação
                  </Button>
                  <Button variant="link" className="flex-none px-2" onClick={() => navigate(recapPath)}>
                    Trocar fotos
                  </Button>
                </div>
                <p className="m-0 text-(length:--text-sm) text-muted-foreground">Sua recordação fica salva aqui na viagem.</p>
              </div>
            ) : (
              <Button variant="primary" fullWidth onClick={() => navigate(recapPath)}>
                <Icon icon={Sparkles} /> Gerar recordação
              </Button>
            )}
          </div>
        </Card>

        {/*
          Abas (ajustes-118): Roteiro · Reservas · Custos, presas no topo ao rolar. Este bloco é o pai da
          faixa e de todo o conteúdo que as abas trocam (o sticky só vale dentro dele); --tabs-h é a
          altura da faixa, pra faixa do álbum e o cabeçalho do dia prenderem logo abaixo dela.
        */}
        <div ref={tabsRef} className="flex flex-col" style={{ ['--tabs-h' as string]: `${tabsHeight}px` }}>
          <div ref={tabsBarRef} className="sticky -top-6 z-30 -mx-4 -my-2 bg-(--page) px-4 py-2">
            <Tabs
              name={TABS_NAME}
              label="Seções da viagem"
              variant="full"
              value={tab}
              onChange={(v) => changeTab(v as PastTripTab)}
              items={[
                { value: 'roteiro', label: 'Roteiro', icon: Route },
                { value: 'reservas', label: 'Reservas', icon: Luggage },
                { value: 'custos', label: 'Custos', icon: Wallet },
              ]}
            />
          </div>

          <div
            id={`${TABS_NAME}-panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`${TABS_NAME}-tab-${tab}`}
            className="flex flex-col gap-6 pt-6"
          >
            {tab === 'roteiro' && (
              <>
                <Tabs name="past-person" label="Fotos de quem" value={person} onChange={setPerson} items={personItems} />

                {/* álbum: o pai da faixa presa e dos cabeçalhos de dia (o sticky só vale dentro dele) */}
                <section
                  aria-label="Álbum da viagem por dia"
                  className={styles.album}
                  style={{ ['--bar-h' as string]: `${barHeight}px` }}
                >
                  {/*
                    faixa presa (ajustes-119): a mesma da Agenda do Roteiro (ajustes-103) — cidade + Lista | Mapa
                    e, embaixo, as pílulas de dia com "Todos", que filtram (não rolam)
                  */}
                  <div ref={barRef} className={styles.bar}>
                    <div className="flex items-center gap-2">
                      {/* select da cidade: igual ao do Roteiro (40px, pino 18px, 16px pela regra do iPhone) */}
                      <div className="relative min-w-0 flex-1">
                        <MapPin
                          className="pointer-events-none absolute top-1/2 left-3 z-10 size-[18px] -translate-y-1/2 text-(--accent-dark)"
                          aria-hidden="true"
                        />
                        <NativeSelect
                          className="w-full"
                          selectClassName="h-10 truncate rounded-md bg-background pr-9 pl-9 text-(length:--text-base) font-semibold text-foreground focus-visible:ring-0"
                          aria-label="Cidade do roteiro"
                          value={cityFilter}
                          onChange={(e) => chooseCity(e.target.value)}
                        >
                          <NativeSelectOption value="all" aria-label="Todas as cidades">
                            Todas
                          </NativeSelectOption>
                          {cities.map((c) => (
                            <NativeSelectOption key={c.id} value={c.id}>
                              {shortCityLabel(c.city)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </div>
                      <Tabs
                        name="past-view"
                        label="Visualização do roteiro"
                        variant="soft"
                        compact
                        value={view}
                        onChange={(v) => setView(v as 'lista' | 'mapa')}
                        items={[
                          { value: 'lista', label: 'Lista', icon: List },
                          { value: 'mapa', label: 'Mapa', icon: MapIcon },
                        ]}
                      />
                    </div>
                    {cityDaysList.length > 1 && (
                      <Tabs
                        name="past-day"
                        label="Dia do roteiro"
                        variant="pill-date"
                        compact
                        items={[
                          { value: 'all', label: 'Todos', ariaLabel: 'Todos os dias' },
                          ...cityDaysList.map((d) => {
                            const { monthAbbrev, day } = formatISOToDayPill(d.dayISO);
                            return {
                              value: d.dayISO,
                              label: formatISOToWeekdayDisplay(d.dayISO),
                              pillTop: monthAbbrev,
                              pillBottom: day,
                            };
                          }),
                        ]}
                        value={dayFilter}
                        onChange={setDayFilter}
                      />
                    )}
                  </div>

                  {view === 'lista' ? (
                    <div id="past-view-panel-lista" role="tabpanel" aria-labelledby="past-view-tab-lista" className={styles.days}>
                      {shownDays.map((day) => (
                        <section
                          key={day.dayISO}
                          id={dayId(day.dayISO)}
                          className={styles.day}
                          aria-labelledby={`${dayId(day.dayISO)}-title`}
                        >
                          <header className={styles.dayHeader}>
                            <h2 id={`${dayId(day.dayISO)}-title`} className={styles.dayTitle}>
                              {dayLabel(day)}
                            </h2>
                            <p className={styles.dayPlaces}>{dayPlaces(day)}</p>
                          </header>
                          <ul className={styles.places}>
                            {day.stops.map((stop) => {
                              const photos = photosOf(stop);
                              const overflow = photos.length > MAX_TILES;
                              const tiles = overflow ? photos.slice(0, MAX_TILES - 1) : photos;
                              return (
                                <li key={stop.id} id={stopAnchor(stop.id)} className={cn(styles.place, 'rounded-md')}>
                                  <div className={styles.placeRow}>
                                    <Icon icon={KIND_ICON[stop.kind]} className={styles.placeIcon} />
                                    {/* só nome e localização (ajustes-118): sem descrição e sem custo (o custo fica na aba Custos) */}
                                    <div className={styles.placeText}>
                                      <h3 className={styles.placeName}>{stop.name}</h3>
                                      <span className={styles.placeWhere}> · {stopLocation(stop, day.city)}</span>
                                    </div>
                                    <button
                                      type="button"
                                      className={styles.addPhoto}
                                      onClick={() => pickPhotos(stop)}
                                      aria-label={`Adicionar foto de ${stop.name}`}
                                    >
                                      <Icon icon={Camera} /> Foto
                                    </button>
                                  </div>
                                  {photos.length > 0 && (
                                    <ul className={styles.grid} aria-label={`Fotos de ${stop.name}`}>
                                      {tiles.map((p) => (
                                        <li key={p.id}>
                                          <button
                                            type="button"
                                            className={styles.tile}
                                            onClick={() => openPhoto(day, p.id)}
                                            aria-label={`${stop.name}, foto adicionada por ${shortName(p.addedBy)}: ver em tela cheia`}
                                          >
                                            <img src={p.url} alt="" loading="lazy" className={styles.tileImg} />
                                            <span className={styles.tileAvatar}>
                                              <TravelerAvatar travelerId={p.addedBy} />
                                            </span>
                                          </button>
                                        </li>
                                      ))}
                                      {overflow && (
                                        <li>
                                          <button
                                            type="button"
                                            className={styles.tile}
                                            onClick={() => openPhoto(day, photos[MAX_TILES - 1].id)}
                                            aria-label={`Ver mais ${photos.length - (MAX_TILES - 1)} fotos de ${stop.name}`}
                                          >
                                            <img src={photos[MAX_TILES - 1].url} alt="" loading="lazy" className={styles.tileImg} />
                                            {/* escuro a 60%: "+N" branco ≥ 5.74:1 mesmo sobre foto clara */}
                                            <span className={styles.more} aria-hidden="true">
                                              +{photos.length - (MAX_TILES - 1)}
                                            </span>
                                          </button>
                                        </li>
                                      )}
                                    </ul>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </section>
                      ))}
                      <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                        Fotos de exemplo: imagens do Wikimedia Commons. Os créditos ficam em "Créditos das fotos", no menu do ícone do celular, no topo da tela (toque e segure).
                      </p>
                    </div>
                  ) : (
                    <div id="past-view-panel-mapa" role="tabpanel" aria-labelledby="past-view-tab-mapa" className="flex flex-col gap-3">
                      <RouteMap
                        key={`${cityFilter}-${dayFilter}`}
                        cityLabel={selectedCity ? selectedCity.city : trip.destinationsLabel}
                        pins={pins}
                        missingCount={0}
                        showRoute
                      />
                      <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                        O número no pino é o dia da viagem. A linha segue a ordem em que os lugares foram visitados.
                      </p>
                    </div>
                  )}
                </section>
              </>
            )}

            {/*
              Reservas (ajustes-112, aba desde o 118): em Transporte · Hospedagem · Ingressos, cada linha
              em ordem de data. Tocar abre a folha do ajuste 110; no ingresso, "Ver no roteiro".
            */}
            {tab === 'reservas' && (
              <Card className="gap-4 p-4" aria-labelledby="past-reservations-title">
                <h2 id="past-reservations-title" className="m-0 flex items-center gap-2 text-(length:--text-lg) font-semibold text-foreground">
                  <Icon icon={Luggage} /> Reservas · {reservations.length}
                </h2>
                {RESERVATION_GROUPS.map((group) => {
                  const list = reservations.filter((r) => group.kinds.includes(r.kind));
                  if (list.length === 0) return null;
                  return (
                    <section key={group.key} className="flex flex-col gap-1" aria-labelledby={`res-${group.key}`}>
                      <h3
                        id={`res-${group.key}`}
                        className="m-0 text-(length:--text-sm) font-semibold tracking-wide text-muted-foreground uppercase"
                      >
                        {group.title}
                      </h3>
                      <ul className="m-0 flex list-none flex-col p-0">
                        {list.map((r) => (
                          <li key={r.id} className="border-t border-border first:border-t-0">
                            <button
                              type="button"
                              className="flex min-h-14 w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-0 py-2 text-left"
                              onClick={() => setDetail({ open: true, reservation: r })}
                              aria-label={`${r.title}, ${reservationDates(r)}: ver detalhes`}
                            >
                              <Icon icon={RESERVATION_ICON[r.kind]} className="flex-none text-muted-foreground" />
                              <span className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate text-(length:--text-base) font-semibold text-foreground">{r.title}</span>
                                <span className="truncate text-(length:--text-sm) text-muted-foreground">{r.detail}</span>
                                <span className="text-(length:--text-sm) text-muted-foreground">{reservationDates(r)}</span>
                              </span>
                              <Icon icon={ChevronRight} className="flex-none text-muted-foreground" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
                <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                  Hotéis, endereços e horários dos hotéis reais. Os outros horários, o localizador e os valores são de exemplo.
                </p>
              </Card>
            )}

            {tab === 'custos' && (
              <Card className="gap-4 p-4" aria-labelledby="past-costs-title">
                <div className="flex flex-col gap-0.5">
                  <h2 id="past-costs-title" className="m-0 flex items-center gap-2 text-(length:--text-lg) font-semibold text-foreground">
                    <Icon icon={Wallet} /> Quanto custou
                  </h2>
                  <p className="m-0 text-(length:--text-xl) font-semibold text-foreground">{eur(totals.total)}</p>
                  <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                    {eur(totals.perPerson)} por pessoa ({trip.travelers} pessoas)
                  </p>
                </div>
                {/* em reais (ajustes-120): na época da viagem × cotação fixa do app, sempre com a data — nunca "hoje" solto */}
                {rate && brl && (
                  <section className="flex flex-col gap-3 rounded-md border border-border p-3" aria-labelledby="past-brl-title">
                    <h3 id="past-brl-title" className="m-0 text-(length:--text-sm) font-semibold tracking-wide text-muted-foreground uppercase">
                      Em reais
                    </h3>
                    <dl className="m-0 flex flex-col gap-3">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-(length:--text-base) text-foreground">Na época da viagem</dt>
                          <dd className="m-0 font-semibold text-foreground tabular-nums">{formatMoney(brl.thenBRL, 'BRL')}</dd>
                        </div>
                        <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                          {oneUnit(rate.currency)} = {formatRate(rate.rateBRL, 'BRL')} · média de {rate.periodLabel} ({rate.sourceLabel})
                        </p>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-(length:--text-base) text-foreground">Com a cotação de {brl.nowAsOf}</dt>
                          <dd className="m-0 font-semibold text-foreground tabular-nums">{formatMoney(brl.nowBRL, 'BRL')}</dd>
                        </div>
                        <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                          {oneUnit(rate.currency)} = {formatRate(brl.nowRateBRL, 'BRL')} ({RATES_SOURCE_LABEL})
                        </p>
                      </div>
                    </dl>
                    <p className="m-0 text-(length:--text-base) font-medium text-foreground">{brlDiffSentence(brl)}</p>
                    <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                      Por pessoa: {formatMoney(toBRLAtTrip(totals.perPerson, rate), 'BRL')} na época
                    </p>
                  </section>
                )}
                {rate && (
                  <Switch
                    label="Mostrar os valores em reais (cotação da época)"
                    labelPosition="start"
                    checked={showBRL}
                    onChange={setShowBRL}
                  />
                )}
                {/* roteiro × reservas (ajustes-112): os ingressos estão nas paradas, não somam de novo */}
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-(length:--text-base)">
                  <li className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-2 text-foreground">
                      <Icon icon={Route} /> No roteiro
                    </span>
                    <span className="text-right font-medium text-foreground tabular-nums">
                      {eur(totals.itinerary)}
                      {atTrip(totals.itinerary)}
                    </span>
                  </li>
                  <li className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-2 text-foreground">
                      <Icon icon={Luggage} /> Reservas
                      <span className="text-(length:--text-sm) text-muted-foreground">voos, trem e hospedagem</span>
                    </span>
                    <span className="text-right font-medium text-foreground tabular-nums">
                      {eur(totals.reservations)}
                      {atTrip(totals.reservations)}
                    </span>
                  </li>
                </ul>
                <h3 className="m-0 text-(length:--text-sm) font-semibold tracking-wide text-muted-foreground uppercase">No roteiro, por tipo</h3>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {costs.byKind.map((k) => (
                    <li key={k.kind} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-(length:--text-base)">
                        <span className="flex items-center gap-2 text-foreground">
                          <Icon icon={KIND_ICON[k.kind]} /> {STOP_KIND_COST_LABEL[k.kind]}
                          <span className="text-(length:--text-sm) text-muted-foreground">· {k.count}</span>
                        </span>
                        <span className="text-right font-medium text-foreground tabular-nums">
                          {eur(k.total)}
                          {atTrip(k.total)}
                        </span>
                      </div>
                      <span className="block h-2 overflow-hidden rounded-full bg-(--bg-top)" aria-hidden="true">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${(k.total / maxKindTotal) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
                {/* detalhe por dia (ajustes-118): o que cada lugar custou; o nome leva ao lugar na aba Roteiro */}
                <h3 className="m-0 text-(length:--text-sm) font-semibold tracking-wide text-muted-foreground uppercase">No roteiro, por dia</h3>
                <div className="flex flex-col gap-4">
                  {days.map((day) => (
                    <section key={day.dayISO} className="flex flex-col gap-1" aria-labelledby={`custo-${day.dayISO}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 id={`custo-${day.dayISO}`} className="m-0 text-(length:--text-base) font-semibold text-foreground">
                          {dayLabel(day)}
                        </h4>
                        <span className="text-right font-medium text-foreground tabular-nums">
                          {eur(day.stops.reduce((sum, st) => sum + st.cost, 0))}
                          {atTrip(day.stops.reduce((sum, st) => sum + st.cost, 0))}
                        </span>
                      </div>
                      <ul className="m-0 flex list-none flex-col p-0">
                        {day.stops.map((stop) => (
                          <li key={stop.id} className="flex items-start justify-between gap-2 border-t border-border py-1 first:border-t-0">
                            <span className="flex min-w-0 flex-col">
                              <Button
                                variant="link"
                                className="h-auto min-h-11 justify-start p-0 text-left whitespace-normal"
                                onClick={() => viewStop(stop.id)}
                                aria-label={`${stop.name}: ver no roteiro`}
                              >
                                {stop.name}
                              </Button>
                              {stop.costNote && (
                                <span className="-mt-2 pb-1 text-(length:--text-sm) text-muted-foreground">{stop.costNote}</span>
                              )}
                            </span>
                            <span className="flex min-h-11 flex-none flex-col items-end justify-center text-right text-(length:--text-base) text-foreground tabular-nums">
                              {stopCostLabel(stop)}
                              {atTrip(stop.cost)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
                <p className="m-0 text-(length:--text-sm) text-muted-foreground">
                  Valores ilustrativos deste exemplo, pagos em euro. No app de verdade, cada gasto seria convertido pela cotação do
                  dia em que foi pago; aqui, uma cotação média da viagem. A cotação de {RATES_AS_OF} é fixa: o app não tem câmbio ao
                  vivo.
                </p>
              </Card>
            )}
          </div>
        </div>
      </div>
      <SuggestionDetailSheet
        target={detailTarget}
        open={detail.open}
        onOpenChange={(open) => setDetail((d) => ({ ...d, open }))}
        action={
          detailStopId ? (
            <Button variant="secondary" fullWidth className="h-11" onClick={() => viewStop(detailStopId)}>
              <Icon icon={Route} /> Ver no roteiro
            </Button>
          ) : undefined
        }
      />
      <ExamplePhotoDialog
        items={viewer?.items ?? []}
        index={viewer?.index ?? null}
        onIndexChange={(index) => setViewer((v) => (v ? { ...v, index } : v))}
        onClose={() => setViewer(null)}
      />
      {playing && savedRecap && (
        <StoryPlayer
          trip={trip as typeof trip & { cities: typeof cities }}
          photos={savedRecap.photos}
          onClose={() => setPlaying(false)}
        />
      )}
    </ScreenShell>
  );
}
