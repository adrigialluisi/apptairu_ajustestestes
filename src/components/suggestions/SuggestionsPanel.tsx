import { CalendarDays } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '../shell/Button';
import { EmptyState } from '../shell/EmptyState';
import { ConflictDialog } from '../shell/ConflictDialog';
import { activityConflict, firstTime } from '../../utils/activityConflicts';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { CategoryTags, type CategoryTag } from './CategoryTags';
import { SuggestionDetailSheet, type SuggestionDetailTarget } from './SuggestionDetailSheet';
import { EventCard } from './EventCard';
import { AgendaAction } from './AgendaAction';
import { PlaceCard } from './PlaceCard';
import { SuggestionCarousel, SuggestionSection } from './SuggestionSection';
import { placeCardId } from '../../utils/focusCard';
import {
  INTEREST_LABELS,
  getEventsForDestination,
  getPlacesForCity,
  rankPlacesByProfile,
  type EventEntry,
  type PlaceEntry,
} from '../../data';
import { useTrip, type QuizInterest, type TripDestination } from '../../context/TripContext';
import { EQUILIBRADO_ICON, SECTION_ICONS } from '../../utils/categoryVisuals';
import { formatISOToWeekdayShortDate, fromISODate } from '../../utils/dateMask';
import type { ToastAction } from '../../hooks/useSaveToast';
import { YOU, getMembers } from '../../utils/costs';
import { joinPt } from '../../utils/retrospective';
import { wantersOf } from '../../utils/members';
import { Icon } from '../shell/Icon';
import styles from './SuggestionsPanel.module.css';

/** Ordem fixa das seções de interesse (mesma da tabela do ajustes-60). */
const INTEREST_ORDER: QuizInterest[] = ['gastronomia', 'cultura', 'natureza', 'vida-noturna', 'compras'];

type PlaceSectionKey = 'turistico' | 'fora-do-circuito' | QuizInterest;

interface PlaceSection {
  key: PlaceSectionKey;
  title: string;
  description: string;
  places: PlaceEntry[];
}

function countLabel(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** "de 14 a 19/11" (mesmo mês) ou "de 28/11 a 03/12" — linha de apoio do bloco de eventos (ajustes-110) */
function dateSpan(startISO: string, endISO: string): string {
  const a = fromISODate(startISO);
  const b = fromISODate(endISO);
  const dd = (n: number) => String(n).padStart(2, '0');
  if (a.month === b.month && a.year === b.year) return `de ${a.day} a ${dd(b.day)}/${dd(b.month)}`;
  return `de ${dd(a.day)}/${dd(a.month)} a ${dd(b.day)}/${dd(b.month)}`;
}

interface SuggestionsPanelProps {
  destination: TripDestination;
  /** toast da tela (useSaveToast do Itinerary), com ação opcional ("Ver na agenda") */
  onToast: (message: string, action?: ToastAction) => void;
  /** dia (yyyy-mm-dd) da seleção na agenda — só pro "Ver" levar ao dia certo; o cartão não mostra data (ajustes-101c) */
  dayOfSelection: (selectionId: string) => string | null;
  /** "Ver na agenda": a tela troca pra Agenda nesse dia; com `selectionId`, a parada pisca */
  onViewInAgenda: (dayISO: string, selectionId?: string) => void;
}

/**
 * Parte "Sugestões" do Roteiro (ajustes-101; era a sub-aba "Sugestões do app", e no ajustes-100
 * morou dentro da folha "Adicionar"): sugestões do app de uma cidade, por seções do perfil da viagem
 * + eventos nas datas do destino (docs/ajustes-60-sugestoes-por-categoria-e-eventos.md). Cada
 * cartão tem no rodapé "Adicionar à agenda", que desde o ajustes-101b adiciona na hora, sem pedir o
 * dia: o lugar entra SEM fixação e a divisão por proximidade escolhe o dia (o evento, no dia dele).
 * Desde o ajustes-101c as Sugestões não mostram data nenhuma: o toast diz só "Adicionado à agenda ·
 * Ver" e o rodapé vira "✓ Na agenda", com o menu "Ver na agenda" / "Tirar da agenda" — mudar de dia
 * é na Agenda (lista ou mapa). As "Sugestões dos convidados" ficam acima, no Itinerary.
 * Desde o ajustes-110, dois blocos com título (h2): "O que está acontecendo em {cidade} nos seus dias
 * de viagem" (eventos) e, depois de uma linha fina, "Sugestões para conhecer de acordo com seu
 * perfil" (tags do perfil, atalhos só das seções do perfil e as seções, h3). Cartões iguais
 * (SuggestionTile) e o detalhe ao tocar (SuggestionDetailSheet).
 */
export function SuggestionsPanel({ destination, onToast, dayOfSelection, onViewInAgenda }: SuggestionsPanelProps) {
  const trip = useTrip();
  const navigate = useNavigate();

  const { discovery, interests } = trip.quiz;
  const profileEmpty = discovery.length === 0 && interests.length === 0;

  const cityPlaces = getPlacesForCity(destination.cityId);
  const ranked = rankPlacesByProfile(cityPlaces, interests, discovery);
  const cityEvents = getEventsForDestination(destination.cityId, destination.dateStart, destination.dateEnd, destination.city);


  // Convidados (ajustes-67): quem quer cada lugar desta cidade e o que eles adicionaram
  const members = getMembers(trip);
  const selectionByPlaceId = new Map(
    trip.selectedPlaces
      .filter((s) => s.destinationId === destination.id && s.placeId)
      .map((s) => [s.placeId as string, s]),
  );
  const wantersFor = (placeId: string) => {
    const sel = selectionByPlaceId.get(placeId);
    return sel ? wantersOf(sel, members) : [];
  };
  /** convidado que escolheu primeiro (ajustes-94): a tag e a cor do cartão */
  const suggestedByFor = (placeId: string) => {
    const sel = selectionByPlaceId.get(placeId);
    return sel && sel.addedBy !== YOU ? members.find((m) => m.id === sel.addedBy) : undefined;
  };
  /** você escolheu (adicionou ou tocou "Eu também") — o ✓ bordô do cartão */
  const isMine = (placeId: string) => {
    const sel = selectionByPlaceId.get(placeId);
    return !!sel && (sel.addedBy === YOU || sel.alsoWantedBy.includes(YOU));
  };
  /*
    Visão da convidada (ajustes-121, revisão 06/dez): o que qualquer pessoa do grupo já pôs aparece
    como já na agenda (o mesmo "✓ Na agenda" dos seus), sem tag de quem sugeriu e sem pedir resposta;
    "Tirar da agenda" só no que é dela. A visão da organizadora não muda.
  */
  const isGuestView = trip.viewer === 'convidado';
  const shownInAgenda = (placeId: string) => isMine(placeId) || (isGuestView && selectionByPlaceId.has(placeId));
  // escolhidos por algum convidado (ficam também na categoria deles, exceção do ajustes-87)
  const groupPlaces = cityPlaces.filter((p) => wantersFor(p.id).some((m) => m.id !== YOU));

  // --- quais seções de lugar entram (perfil vazio → todas, nunca tela vazia) ---
  const wantTuristico = profileEmpty || discovery.includes('turistico') || discovery.includes('equilibrado');
  const wantFora = profileEmpty || discovery.includes('fora-do-circuito') || discovery.includes('equilibrado');
  const interestSections = profileEmpty ? INTEREST_ORDER : INTEREST_ORDER.filter((i) => interests.includes(i));

  /*
    Cada lugar aparece em UMA seção de cartões só (docs/ajustes-73-...md, item 4) — antes a
    Feira de San Telmo estava em Pontos turísticos, Cultura e Compras ao mesmo
    tempo, e marcar numa acendia o ✓ nas outras, parecendo que o app marcava
    sozinho. Prioridade: primeira seção de interesse do perfil que bate com uma
    categoria do lugar (na ordem da tela) > Pontos turísticos / Fora do circuito
    pela `popularity`, se a seção estiver ativa. Com o perfil vazio a ordem inverte
    (decisão da Adriana, ajuste 73b): Pontos turísticos / Fora do circuito primeiro,
    depois os interesses. O que não cabe em nenhuma seção ativa não aparece.
    Exceção (ajustes-87): o escolhido por convidado fica na categoria dele E na lista
    compacta "Escolhas dos convidados" (com o "+" / ✓ dela); e, se não
    couber em nenhuma seção ativa, entra na seção da sua `popularity` mesmo assim —
    a linha da lista sempre tem um cartão pra onde levar.
  */
  const groupPlaceIds = new Set(groupPlaces.map((p) => p.id));
  const placesBySection = new Map<PlaceSectionKey, PlaceEntry[]>();
  /*
    Reserva (08/out/2026): com interesses marcados, eles "puxavam" quase todos os
    lugares e as seções Pontos turísticos / Fora do circuito sumiam (em Buenos
    Aires 15 de 22 lugares são de cultura). Agora, antes dos interesses, cada
    seção de popularidade ativa fica com os POPULARITY_RESERVE lugares mais bem
    ranqueados daquele tipo; o resto segue a regra de sempre.
  */
  const POPULARITY_RESERVE = 4;
  const reserved = new Set<string>();
  if (!profileEmpty) {
    for (const [key, want] of [['turistico', wantTuristico], ['fora-do-circuito', wantFora]] as const) {
      if (!want) continue;
      const picks = ranked
        .filter((p) => p.popularity === key)
        .slice(0, POPULARITY_RESERVE);
      for (const p of picks) reserved.add(p.id);
      placesBySection.set(key, picks);
    }
  }
  for (const place of ranked) {
    if (reserved.has(place.id)) continue;
    const interest = interestSections.find((i) => place.categories.includes(i));
    const byPopularity: PlaceSectionKey | undefined =
      place.popularity === 'turistico' && wantTuristico
        ? 'turistico'
        : place.popularity === 'fora-do-circuito' && wantFora
          ? 'fora-do-circuito'
          : undefined;
    const key =
      (profileEmpty ? (byPopularity ?? interest) : (interest ?? byPopularity)) ??
      (groupPlaceIds.has(place.id) ? place.popularity : undefined);
    if (key) placesBySection.set(key, [...(placesBySection.get(key) ?? []), place]);
  }

  const placeSections: PlaceSection[] = [];
  if (wantTuristico || placesBySection.has('turistico')) {
    placeSections.push({
      key: 'turistico',
      title: 'Pontos turísticos',
      description: 'Os lugares mais conhecidos da cidade.',
      places: placesBySection.get('turistico') ?? [],
    });
  }
  if (wantFora || placesBySection.has('fora-do-circuito')) {
    placeSections.push({
      key: 'fora-do-circuito',
      title: 'Fora do circuito',
      description: 'O que os moradores frequentam.',
      places: placesBySection.get('fora-do-circuito') ?? [],
    });
  }
  for (const interest of interestSections) {
    const label = INTEREST_LABELS[interest];
    placeSections.push({
      key: interest,
      title: label,
      description: profileEmpty
        ? `Lugares de ${label.toLowerCase()} em ${destination.city}.`
        : `Porque você marcou ${label} no perfil.`,
      places: placesBySection.get(interest) ?? [],
    });
  }
  // seção sem nenhum lugar nessa cidade some (Eventos é a exceção, tem estado vazio próprio)
  const visibleSections = placeSections.filter((s) => s.places.length > 0);

  const sectionId = (key: string) => `sugestoes-${destination.id}-${key}`;

  const profileTags: CategoryTag[] = [
    ...(['turistico', 'equilibrado', 'fora-do-circuito'] as const)
      .filter((d) => discovery.includes(d))
      .map((d) => ({
        key: d,
        icon: d === 'equilibrado' ? EQUILIBRADO_ICON : SECTION_ICONS[d],
        label: d === 'turistico' ? 'Turístico' : d === 'equilibrado' ? 'Equilibrado' : 'Fora do circuito',
      })),
    ...INTEREST_ORDER.filter((i) => interests.includes(i)).map((i) => ({
      key: i,
      icon: SECTION_ICONS[i],
      label: INTEREST_LABELS[i],
    })),
  ];

  // atalhos só das seções do perfil: os eventos já ficam no topo, no bloco próprio (ajustes-110)
  const shortcuts = visibleSections.map((s) => ({
    key: s.key,
    icon: SECTION_ICONS[s.key],
    label: s.title,
    count: s.places.length,
  }));

  function scrollToSection(key: string) {
    document.getElementById(sectionId(key))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** "Voltou a ser plano da Marina" — o lugar sai do seu roteiro e fica só como plano do grupo (ajustes-95b) */
  const backToPlanToast = (placeId: string) => {
    const guests = wantersFor(placeId).filter((m) => m.id !== YOU);
    return `Saiu do seu roteiro. Continua como plano ${guests.length === 1 ? 'da' : 'de'} ${joinPt(guests.map((m) => m.shortName))}.`;
  };

  const viewAction = (dayISO: string, selectionId?: string): ToastAction => ({
    label: 'Ver',
    onClick: () => onViewInAgenda(dayISO, selectionId),
  });

  /*
    "Adicionar à agenda" (ajustes-101b): na hora, sem fixação — plano de convidado vira seu
    (alsoWantedBy). O dia só existe depois de a divisão por proximidade rodar com o lugar novo, então
    o toast espera o próximo desenho (`justAdded`) pra o "Ver" levar ao dia calculado (o texto não
    diz a data desde o ajustes-101c).
  */
  const [justAdded, setJustAdded] = useState<string | null>(null);
  function addPlace(place: PlaceEntry) {
    trip.addPlaceToItinerary(destination.id, { kind: 'app', placeId: place.id, categories: place.categories }, null);
    setJustAdded(place.id);
  }
  useEffect(() => {
    if (!justAdded) return;
    const sel = selectionByPlaceId.get(justAdded);
    if (!sel || !isMine(justAdded)) return;
    setJustAdded(null);
    const dayISO = dayOfSelection(sel.id);
    // cidade ainda sem datas: entra na agenda, mas não tem dia pra onde o "Ver" levar
    onToast('Adicionado à agenda', dayISO ? viewAction(dayISO, sel.id) : undefined);
  });

  /*
    "Tirar da agenda". Lugar que um convidado também quer: só tira VOCÊ — ele sai da sua agenda e
    volta a ser plano provisório do convidado (ajustes-95b). Sem convidado, sai de vez.
  */
  function removePlace(place: PlaceEntry) {
    const sel = selectionByPlaceId.get(place.id);
    if (!sel) return;
    const guests = wantersFor(place.id).filter((m) => m.id !== YOU);
    if (guests.length > 0) {
      trip.toggleMyInterest(sel.id);
      onToast(backToPlanToast(place.id));
      return;
    }
    trip.togglePlace(destination.id, { placeId: place.id, categories: place.categories });
    onToast('Saiu da agenda');
  }

  /*
    Detalhe ao tocar (ajustes-110): a folha guarda o alvo enquanto fecha (animação). O rodapé dela é
    o mesmo AgendaAction do cartão; "Ver na agenda" fecha a folha antes de trocar pra Agenda.
  */
  const [detail, setDetail] = useState<{ open: boolean; target: SuggestionDetailTarget | null }>({
    open: false,
    target: null,
  });
  const closeDetail = () => setDetail((d) => ({ ...d, open: false }));

  const placeAction = (place: PlaceEntry, fromSheet = false) => {
    const sel = selectionByPlaceId.get(place.id);
    const inAgenda = shownInAgenda(place.id);
    const dayISO = inAgenda && sel ? dayOfSelection(sel.id) : null;
    return (
      <AgendaAction
        name={place.name}
        inAgenda={inAgenda}
        onAdd={() => addPlace(place)}
        onView={() => {
          if (fromSheet) closeDetail();
          if (dayISO && sel) onViewInAgenda(dayISO, sel.id);
        }}
        onRemove={isMine(place.id) ? () => removePlace(place) : undefined}
      />
    );
  };

  const placeCard = (place: PlaceEntry) => {
    const sel = selectionByPlaceId.get(place.id);
    return (
      <PlaceCard
        id={placeCardId(destination.id, place.id)}
        place={place}
        selected={shownInAgenda(place.id)}
        wanters={wantersFor(place.id)}
        suggestedBy={isGuestView ? undefined : suggestedByFor(place.id)}
        budget={trip.quiz.budget}
        isNew={!!sel && trip.unseenUpdates.roteiro.includes(sel.id)}
        onOpen={() => setDetail({ open: true, target: { kind: 'place', place, wanters: wantersFor(place.id) } })}
        action={placeAction(place)}
      />
    );
  };

  /** evento num horário em que o grupo está viajando (ajustes-94): selo no cartão e confirmação ao adicionar */
  const eventConflict = (event: EventEntry) =>
    activityConflict(trip, { cityId: event.cityId, dateISO: event.date, time: firstTime(event.time) });
  const [pendingEvent, setPendingEvent] = useState<{ event: EventEntry; message: string } | null>(null);

  function addEvent(event: EventEntry) {
    trip.toggleEvent(event.id);
    onToast('Adicionado à agenda', viewAction(event.date));
  }

  const eventAction = (event: EventEntry, fromSheet = false) => (
    <AgendaAction
      name={event.name}
      inAgenda={trip.selectedEventIds.includes(event.id)}
      onAdd={() => startAddEvent(event)}
      onView={() => {
        if (fromSheet) closeDetail();
        onViewInAgenda(event.date);
      }}
      onRemove={() => {
        trip.toggleEvent(event.id);
        onToast('Saiu da agenda');
      }}
    />
  );

  /** o que o rodapé da folha mostra: a ação do alvo aberto, sempre com o estado atual */
  const detailAction =
    detail.target?.kind === 'place'
      ? placeAction(detail.target.place, true)
      : detail.target?.kind === 'event'
        ? eventAction(detail.target.event, true)
        : undefined;
  // quem vai muda enquanto a folha está aberta (ex.: "Adicionar à agenda" de dentro dela)
  const detailTarget: SuggestionDetailTarget | null =
    detail.target?.kind === 'place' ? { ...detail.target, wanters: wantersFor(detail.target.place.id) } : detail.target;

  /** evento entra direto no dia e horário dele (ajustes-101b); se o grupo estiver viajando nessa hora, pergunta antes (ajustes-94) */
  function startAddEvent(event: EventEntry) {
    const conflict = eventConflict(event);
    if (conflict) setPendingEvent({ event, message: conflict.message });
    else addEvent(event);
  }

  const eventsTitleId = `sugestoes-${destination.id}-eventos-titulo`;
  const profileTitleId = `sugestoes-${destination.id}-perfil-titulo`;

  return (
    <div className={styles.panel}>
      {/*
        Bloco 1 · Eventos (ajustes-110): continua em primeiro, mas com título que diz o que é e a
        contagem; a seção "Eventos nas suas datas" deixou de ter título próprio.
      */}
      <section id={sectionId('eventos')} className={styles.block} aria-labelledby={eventsTitleId}>
        <div className={styles.blockHeader}>
          <div className={styles.blockTitleRow}>
            <h2 id={eventsTitleId} className={styles.blockTitle}>
              O que está acontecendo em {destination.city} nos seus dias de viagem
            </h2>
            {cityEvents.length > 0 && (
              <span className={styles.count}>{countLabel(cityEvents.length, 'evento', 'eventos')}</span>
            )}
          </div>
          <p className={styles.blockHint}>
            {destination.dateStart && destination.dateEnd
              ? `Festivais, feiras e shows ${dateSpan(destination.dateStart, destination.dateEnd)}.`
              : 'Festivais, feiras e shows nas datas da viagem.'}
          </p>
        </div>
        {cityEvents.length > 0 ? (
          <SuggestionCarousel label={`Eventos em ${destination.city}`}>
            {/* agrupado por dia (ajustes-80): rótulo antes do 1º card de cada dia; os outros
                levam um espaço do mesmo tamanho, pra os cards continuarem alinhados */}
            {cityEvents.map((event, i) => {
              const firstOfDay = i === 0 || cityEvents[i - 1].date !== event.date;
              const conflict = eventConflict(event);
              return (
                <li key={event.id} className="flex-col gap-1.5">
                  <p
                    className={`m-0 h-5 text-(length:--text-sm) font-semibold text-foreground ${firstOfDay ? '' : 'invisible'}`}
                    aria-hidden={firstOfDay ? undefined : true}
                  >
                    {formatISOToWeekdayShortDate(event.date)}
                  </p>
                  <EventCard
                    event={event}
                    selected={trip.selectedEventIds.includes(event.id)}
                    conflictBadge={conflict?.eventBadge}
                    onOpen={() =>
                      setDetail({
                        open: true,
                        target: {
                          kind: 'event',
                          event,
                          conflict: conflict ? { badge: conflict.eventBadge, message: conflict.message } : undefined,
                        },
                      })
                    }
                    action={eventAction(event)}
                  />
                </li>
              );
            })}
          </SuggestionCarousel>
        ) : (
          <EmptyState
            icon={<CalendarDays />}
            tone="muted"
            action={
              <button type="button" className={styles.linkButton} onClick={() => navigate('/destinos', { replace: true })}>
                Ir pra Destinos
              </button>
            }
          >
            {/* com datas sempre há evento (modelos por dia da semana, ajustes-81): o vazio é só sem datas */}
            {`Preencha as datas de ${destination.city} em Destinos pra ver o que vai rolar.`}
          </EmptyState>
        )}
      </section>

      {/* Bloco 2 · Perfil (ajustes-110): linha fina acima do título, pra não passar despercebido */}
      <Separator />
      <section className={styles.block} aria-labelledby={profileTitleId}>
        <div className={styles.blockHeader}>
          <h2 id={profileTitleId} className={styles.blockTitle}>
            Sugestões para conhecer de acordo com seu perfil
          </h2>
          {/* de onde vêm as sugestões (era a faixa do topo da aba) */}
          {profileEmpty ? (
            <div className={styles.profileStrip}>
              <p className={styles.profileTitle}>Responda o perfil da viagem pra ver sugestões do seu jeito</p>
              <p className={styles.profileHint}>Enquanto isso, mostramos todas as categorias.</p>
              <Button variant="secondary" onClick={() => navigate('/destinos', { replace: true })}>
                Responder perfil
              </Button>
            </div>
          ) : (
            <div className={styles.profileTags}>
              <CategoryTags tags={profileTags} size="md" />
              <button type="button" className={styles.linkButton} onClick={() => navigate('/destinos', { replace: true })}>
                Editar perfil
              </button>
            </div>
          )}
        </div>

        {cityPlaces.length === 0 ? (
          <p className={styles.noData}>
            Sugestões de lugares ainda não disponíveis pra {destination.city}. Você pode buscar um lugar no campo acima.
          </p>
        ) : (
          <>
            {/* atalhos só das seções do perfil */}
            <nav aria-label="Ir para a seção">
              <ScrollArea type="scroll" orientation="horizontal" className="-mx-4">
                <ul className={styles.shortcuts}>
                  {shortcuts.map((s) => (
                    <li key={s.key}>
                      <button type="button" className={styles.shortcut} onClick={() => scrollToSection(s.key)}>
                        <Icon icon={s.icon} />
                        {s.label}
                        <Badge variant="soft" className={styles.shortcutCount}>
                          {s.count}
                        </Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            </nav>

            <div className={styles.sections}>
              {visibleSections.map((section) => (
                <SuggestionSection
                  key={section.key}
                  id={sectionId(section.key)}
                  icon={SECTION_ICONS[section.key]}
                  title={section.title}
                  countLabel={countLabel(section.places.length, 'lugar', 'lugares')}
                  description={section.description}
                >
                  <SuggestionCarousel label={`${section.title} em ${destination.city}`}>
                    {section.places.map((place) => (
                      <li key={place.id}>{placeCard(place)}</li>
                    ))}
                  </SuggestionCarousel>
                  {/* créditos das fotos: ficam todos na tela /creditos (ajustes-99c) */}
                </SuggestionSection>
              ))}
            </div>
          </>
        )}
      </section>

      <SuggestionDetailSheet
        target={detailTarget}
        open={detail.open}
        onOpenChange={(open) => setDetail((d) => ({ ...d, open }))}
        action={detailAction}
        budget={trip.quiz.budget}
      />
      <ConflictDialog
        message={pendingEvent?.message ?? null}
        onCancel={() => setPendingEvent(null)}
        onConfirm={() => {
          if (pendingEvent) addEvent(pendingEvent.event);
          setPendingEvent(null);
        }}
      />
    </div>
  );
}
