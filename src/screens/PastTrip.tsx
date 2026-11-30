import { Camera, ChevronDown, ChevronRight, ImagePlay, Landmark, List, Luggage, Map as MapIcon, Route, Sparkles, Ticket, UtensilsCrossed, Wallet, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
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
import { formatISOToDisplay, formatISOToShortDay } from '../utils/dateMask';
import { formatMoney, RATES_AS_OF, RATES_SOURCE_LABEL, toBRL } from '../utils/money';
import { joinPt } from '../utils/retrospective';
import {
  allStops,
  dayNumberOf,
  reservationCost,
  reservationDates,
  shortName,
  STOP_KIND_COST_LABEL,
  stopsByDay,
  stopWhereAndCost,
  tripCostSummary,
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

/** "€ 45,00" + "≈ R$ 264" — o valor pago fica na moeda em que foi pago, o real é só referência. */
function eur(amount: number): string {
  return formatMoney(amount, 'EUR');
}
function brlApprox(amountEUR: number): string {
  const brl = toBRL(amountEUR, 'EUR');
  return brl === null ? 'sem conversão' : `≈ ${formatMoney(brl, 'BRL')}`;
}

interface AlbumDay {
  dayISO: string;
  number: number;
  city: string;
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
const RESERVATIONS_ID = 'past-reservations';

/** grupos da seção Reservas, nessa ordem (ajustes-112) */
const RESERVATION_GROUPS: { key: string; title: string; kinds: PastTripReservation['kind'][] }[] = [
  { key: 'transporte', title: 'Transporte', kinds: ['voo', 'trem'] },
  { key: 'hospedagem', title: 'Hospedagem', kinds: ['hospedagem'] },
  { key: 'ingressos', title: 'Ingressos', kinds: ['ingresso'] },
];

/**
 * Viagem passada (rota /viagem-passada/:id) como ÁLBUM POR DIA (docs/ajustes-91-...md, que
 * substitui a lista com TimelineStop do ajustes-76/77): o que foi feito em cada dia e as fotos,
 * sem categoria por extenso nem ações de planejamento.
 * - Topo: cidades, datas, quem foi, o custo total e por pessoa ("Ver detalhes" rola até "Quanto
 *   custou", ajustes-107) e "Gerar recordação" — ou, já gerada, "Ver recordação" + "Trocar fotos".
 * - Filtro por pessoa (Todos · Você · Camila · Bruno) — só filtra as fotos que aparecem.
 * - Faixa presa no topo: pílulas "Dia 1 · 10/05" (tocar leva ao dia) + Lista/Mapa em ícone.
 * - Cada dia: cabeçalho forte que fica preso logo abaixo das pílulas enquanto se rola o dia,
 *   divisória, e cada lugar numa linha (ícone + nome, "Adicionar foto" à direita), com o que é
 *   e "bairro, cidade · valor" embaixo (ajustes-107), e as fotos em grade de 3, quadradas, com o
 *   avatar de quem adicionou.
 * - Tocar na foto abre em tela cheia, passando pelas fotos do mesmo dia.
 * O gasto da viagem (ajustes-77) continua, num cartão só, no fim.
 */
export function PastTrip() {
  const { id } = useParams();
  const navigate = useNavigate();
  const trip = getExamplePastTrip(id);
  const [view, setView] = useState<'lista' | 'mapa'>('lista');
  const [mapCity, setMapCity] = useState('todas');
  const [person, setPerson] = useState('todos');
  // fotos adicionadas agora (só no aparelho, como no roteiro em andamento) — por lugar
  const [added, setAdded] = useState<Record<string, AlbumPhoto[]>>({});
  const [viewer, setViewer] = useState<{ items: AlbumPhotoItem[]; index: number } | null>(null);
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const [barHeight, setBarHeight] = useState(60);
  const heroUrl = usePlaceThumbnail(trip?.cityForPhoto ?? '');
  const barRef = useRef<HTMLDivElement>(null);
  const albumRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const targetStop = useRef<PastTripStop | null>(null);
  const urlsRef = useRef<string[]>([]);
  const costsRef = useRef<HTMLDivElement>(null);
  const { recaps } = useMemories();
  const savedRecap = id ? recaps[id] : undefined;
  const [playing, setPlaying] = useState(false);
  // Reservas (ajustes-112): aberto por padrão; o toque numa linha abre a folha do ajustes-110
  const [reservationsOpen, setReservationsOpen] = useState(true);
  const [detail, setDetail] = useState<{ open: boolean; reservation: PastTripReservation | null }>({
    open: false,
    reservation: null,
  });

  useEffect(() => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)), []);

  // altura da faixa presa: o cabeçalho do dia prende logo abaixo dela
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBarHeight(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  // pílula do dia em que a pessoa está: o último dia cujo começo já passou da faixa
  useEffect(() => {
    const scroller = albumRef.current?.closest('main');
    if (!scroller || view !== 'lista') return;
    function onScroll() {
      const limit = (barRef.current?.getBoundingClientRect().bottom ?? 0) + 8;
      const sections = [...(albumRef.current?.querySelectorAll<HTMLElement>('[data-day]') ?? [])];
      const current = sections.filter((sec) => sec.getBoundingClientRect().top <= limit).pop();
      setActiveDay(current?.dataset.day ?? sections[0]?.dataset.day ?? null);
    }
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [view]);

  if (!trip?.cities) return <Navigate to="/inicio" replace />;

  const cities = trip.cities;
  const stops = allStops(trip);
  const costs = tripCostSummary(trip);
  // total com as reservas (ajustes-112): paradas + voos, trem e hospedagem; ingresso não soma 2 vezes
  const totals = tripTotalCost(trip);
  const reservations = [...(trip.reservations ?? [])].sort((a, b) => a.startISO.localeCompare(b.startISO));
  const maxKindTotal = Math.max(...costs.byKind.map((k) => k.total), 1);

  const days: AlbumDay[] = cities.flatMap((city) =>
    stopsByDay(city).map(({ dayISO, stops: dayStops }) => ({
      dayISO,
      number: dayNumberOf(trip, dayISO),
      city: city.city,
      stops: dayStops,
    })),
  );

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

  function goToCosts() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    costsRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    costsRef.current?.focus({ preventScroll: true });
  }

  const recapPath = `/viagem-passada/${trip.id}/recordacao`;

  function goToDay(dayISO: string) {
    const el = document.getElementById(dayId(dayISO));
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  function goToReservations() {
    const el = document.getElementById(RESERVATIONS_ID);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  /** "Ver no roteiro" do ingresso: fecha a folha, volta pro álbum e rola até a parada, que pisca */
  function viewStop(stopId: string) {
    setDetail((d) => ({ ...d, open: false }));
    setView('lista');
    setPerson('todos');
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
    enquadra os pinos da aba escolhida (fitBounds, com margem) a cada troca de aba.
  */
  const mapStops = (mapCity === 'todas' ? stops : (cities.find((c) => c.id === mapCity)?.stops ?? [])).filter(
    (s) => Number.isFinite(s.lat) && Number.isFinite(s.lng),
  );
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
            {/* custo logo de cara (ajustes-107); o detalhe continua no fim, em "Quanto custou" */}
            {/* com as reservas (ajustes-112) o valor ficou maior: ícone ao lado do texto e o link na linha de baixo */}
            <div className="flex flex-col items-start">
              <p className="m-0 flex items-start gap-1.5 text-(length:--text-sm) text-foreground">
                <Icon icon={Wallet} className="mt-0.5 shrink-0 text-muted-foreground" />
                <span>
                  Custou <strong className="font-semibold">{eur(totals.total)}</strong> no total · {eur(totals.perPerson)} por pessoa
                </span>
              </p>
              <Button variant="link" className="-my-1 gap-0.5 pl-5" onClick={goToCosts}>
                Ver detalhes <Icon icon={ChevronRight} />
              </Button>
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
          Reservas (ajustes-112): logo depois do topo, antes do álbum. Card que abre e fecha (aberto de
          início), em Transporte · Hospedagem · Ingressos, cada linha em ordem de data. Tocar abre a
          folha do ajuste 110 com tudo da reserva; no ingresso, "Ver no roteiro".
        */}
        {reservations.length > 0 && (
          <Collapsible open={reservationsOpen} onOpenChange={setReservationsOpen} asChild>
            <Card id={RESERVATIONS_ID} className="scroll-mt-4 gap-0 py-0" aria-labelledby="past-reservations-title">
              <CollapsibleTrigger className="flex min-h-14 w-full cursor-pointer items-center gap-2 border-0 bg-transparent px-4 text-left">
                <Icon icon={Luggage} />
                <h2 id="past-reservations-title" className="m-0 flex-1 text-(length:--text-lg) font-semibold text-foreground">
                  Reservas · {reservations.length}
                </h2>
                <ChevronDown
                  className={cn('size-5 text-muted-foreground transition-transform motion-reduce:transition-none', reservationsOpen && 'rotate-180')}
                  aria-hidden="true"
                />
              </CollapsibleTrigger>
              <CollapsibleContent className="flex flex-col gap-4 px-4 pb-4">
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
              </CollapsibleContent>
            </Card>
          </Collapsible>
        )}

        <Tabs name="past-person" label="Fotos de quem" value={person} onChange={setPerson} items={personItems} />

        {/* álbum: o pai da faixa presa e dos cabeçalhos de dia (o sticky só vale dentro dele) */}
        <section
          ref={albumRef}
          aria-label="Álbum da viagem por dia"
          className={styles.album}
          style={{ ['--bar-h' as string]: `${barHeight}px` }}
        >
          <div ref={barRef} className={styles.bar}>
            {view === 'lista' ? (
              <nav aria-label="Ir para o dia" className={styles.dayPills}>
                {reservations.length > 0 && (
                  <button type="button" className={styles.dayPill} onClick={goToReservations}>
                    Reservas
                  </button>
                )}
                {days.map((d) => (
                  <button
                    key={d.dayISO}
                    type="button"
                    className={cn(styles.dayPill, activeDay === d.dayISO && styles.dayPillActive)}
                    aria-current={activeDay === d.dayISO ? 'true' : undefined}
                    onClick={() => goToDay(d.dayISO)}
                  >
                    Dia {d.number} · {formatISOToDisplay(d.dayISO).slice(0, 5)}
                  </button>
                ))}
              </nav>
            ) : (
              <span className="flex-1 text-(length:--text-base) font-semibold text-foreground">Mapa da viagem</span>
            )}
            <Tabs
              name="past-view"
              label="Ver como"
              iconOnly
              value={view}
              onChange={(v) => setView(v as 'lista' | 'mapa')}
              items={[
                { value: 'lista', label: 'Álbum', icon: List },
                { value: 'mapa', label: 'Mapa', icon: MapIcon },
              ]}
            />
          </div>

          {view === 'lista' ? (
            <div id="past-view-panel-lista" role="tabpanel" aria-labelledby="past-view-tab-lista" className={styles.days}>
              {days.map((day) => (
                <section
                  key={day.dayISO}
                  id={dayId(day.dayISO)}
                  data-day={day.dayISO}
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
                            <div className={styles.placeText}>
                              <h3 className={styles.placeName}>{stop.name}</h3>
                              {/* o que é e onde/quanto (ajustes-107): memória "precisa", pra indicar a amigos */}
                              <p className={styles.placeInfo}>{stop.description}</p>
                              <p className={styles.placeInfo}>{stopWhereAndCost(stop, day.city)}</p>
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
              <Tabs
                name="past-map-city"
                label="Cidade no mapa"
                value={mapCity}
                onChange={setMapCity}
                items={[{ value: 'todas', label: 'Viagem toda' }, ...cities.map((c) => ({ value: c.id, label: c.city }))]}
              />
              <RouteMap
                key={mapCity}
                cityLabel={mapCity === 'todas' ? trip.destinationsLabel : mapCity}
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

        <Card
          ref={costsRef}
          id="past-costs"
          tabIndex={-1}
          className="scroll-mt-4 gap-4 p-4 outline-none"
          aria-labelledby="past-costs-title"
        >
          <div className="flex flex-col gap-0.5">
            <h2 id="past-costs-title" className="m-0 flex items-center gap-2 text-(length:--text-lg) font-semibold text-foreground">
              <Icon icon={Wallet} /> Quanto custou
            </h2>
            <p className="m-0 text-(length:--text-xl) font-semibold text-foreground">
              {eur(totals.total)}{' '}
              <span className="text-(length:--text-base) font-normal text-muted-foreground">{brlApprox(totals.total)}</span>
            </p>
            <p className="m-0 text-(length:--text-sm) text-muted-foreground">
              {eur(totals.perPerson)} por pessoa ({trip.travelers} pessoas)
            </p>
          </div>
          {/* roteiro × reservas (ajustes-112): os ingressos estão nas paradas, não somam de novo */}
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-(length:--text-base)">
            <li className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-2 text-foreground">
                <Icon icon={Route} /> No roteiro
              </span>
              <span className="font-medium text-foreground tabular-nums">{eur(totals.itinerary)}</span>
            </li>
            <li className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-2 text-foreground">
                <Icon icon={Luggage} /> Reservas
                <span className="text-(length:--text-sm) text-muted-foreground">voos, trem e hospedagem</span>
              </span>
              <span className="font-medium text-foreground tabular-nums">{eur(totals.reservations)}</span>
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
                  <span className="font-medium text-foreground tabular-nums">{eur(k.total)}</span>
                </div>
                <span className="block h-2 overflow-hidden rounded-full bg-(--bg-top)" aria-hidden="true">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(k.total / maxKindTotal) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-(length:--text-sm) text-muted-foreground">
            Valores ilustrativos deste exemplo, pagos em euro. Real aproximado pela cotação fixa de {RATES_AS_OF} (
            {RATES_SOURCE_LABEL}).
          </p>
        </Card>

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
