import { BedDouble, CalendarDays, Clock, ExternalLink, Hash, MapPin, Plane, Repeat, Ticket, TrainFront, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { MiniMap } from '../itinerary/MiniMap';
import { MemberAvatars } from '../shell/MemberAvatars';
import { Icon } from '../shell/Icon';
import { CategoryTags } from './CategoryTags';
import { PriceHoursLine } from './PriceHoursLine';
import { EventDateBlock } from './EventCard';
import { usePlaceThumbnail, useWikiArticleUrl } from '../../hooks/usePlaceThumbnail';
import {
  effectiveOpenDays,
  getPlaceDetails,
  INTEREST_LABELS,
  placePhotoCredit,
  placePhotoUrl,
  type EventEntry,
  type PlaceEntry,
} from '../../data';
import type { QuizBudget, QuizInterest } from '../../context/TripContext';
import { categoryIcon, EVENT_KIND_ICONS, EVENT_KIND_LABELS, placeIllustrationIcon } from '../../utils/categoryVisuals';
import { formatISOToLongWeekday } from '../../utils/dateMask';
import { YOU, type Member } from '../../utils/costs';
import { goersText } from '../../utils/members';
import { openDaysLabel } from '../../utils/openDays';
import { isAboveBudget } from '../../utils/placeBudget';
import { Badge } from '@/components/ui/badge';
import type { PastTripReservation } from '../../data/examplePastTrips';
import { formatMoney } from '../../utils/money';
import { RESERVATION_KIND_LABEL, reservationDates } from '../../utils/pastTrip';

/** ícone de cada tipo de reserva da viagem passada (ajustes-112) — o mesmo na lista e na folha */
export const RESERVATION_ICON: Record<PastTripReservation['kind'], LucideIcon> = {
  voo: Plane,
  trem: TrainFront,
  hospedagem: BedDouble,
  ingresso: Ticket,
};

/** o que a folha mostra: um lugar do app ou um evento */
export type SuggestionDetailTarget =
  | { kind: 'place'; place: PlaceEntry; wanters?: Member[] }
  | { kind: 'event'; event: EventEntry; conflict?: { badge: string; message: string } }
  /** reserva da viagem passada (ajustes-112): `cost` já resolvido (ingresso usa o da parada) */
  | { kind: 'reservation'; reservation: PastTripReservation; cost: { cost: number; note?: string } };

interface SuggestionDetailSheetProps {
  /** o alvo continua montado enquanto a folha fecha (animação); `open` controla a folha */
  target: SuggestionDetailTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** rodapé fixo: o mesmo AgendaAction do cartão */
  action?: ReactNode;
  budget?: QuizBudget | null;
}

/** título pequeno de cada bloco do detalhe ("O que é") — 13px semibold, --muted 7.63:1 */
function BlockTitle({ children }: { children: ReactNode }) {
  return <h3 className="m-0 text-(length:--text-sm) font-semibold tracking-wide text-muted-foreground uppercase">{children}</h3>;
}

/** linha com ícone, 15px (corpo) */
function InfoLine({ icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <p className="m-0 flex items-start gap-2 text-(length:--text-base) leading-[1.4] text-foreground">
      <Icon icon={icon} className="mt-0.5 flex-none text-muted-foreground" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** link externo em nova aba, com alvo de 44px (rel="noopener", ajustes-110) */
function ExternalAnchor({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1 self-start text-(length:--text-base) font-medium text-primary underline underline-offset-2"
    >
      {children}
      <Icon icon={ExternalLink} />
      <span className="visually-hidden"> (abre em nova aba)</span>
    </a>
  );
}

/**
 * Detalhe de uma sugestão (ajustes-110): folha de baixo (Sheet, até 85% da tela, rolável), aberta
 * pelo toque no cartão de Sugestões, no nome de uma parada ou de um evento da Agenda e numa linha de
 * "Sugestões dos convidados". Mostra tudo o que saiu do cartão — descrição inteira, categorias, preço
 * e horário completos, quem vai, mini-mapa e as fontes — e tem no pé o mesmo "Adicionar à agenda" /
 * "✓ Na agenda" do cartão. Lugar sem descrição não ganha "O que é" (nada de texto inventado). O Radix
 * prende o foco na folha, fecha com Esc e devolve o foco ao cartão.
 */
export function SuggestionDetailSheet({ target, open, onOpenChange, action, budget = null }: SuggestionDetailSheetProps) {
  /*
    Quem abriu a folha (o cartão, o nome da parada): sem SheetTrigger, o Radix não sabe pra onde
    devolver o foco ao fechar. Guardado no layout effect, antes de o foco entrar na folha.
  */
  const opener = useRef<HTMLElement | null>(null);
  const isOpen = open && !!target;
  useLayoutEffect(() => {
    if (isOpen && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      opener.current = document.activeElement;
    }
  }, [isOpen]);

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        className="max-h-[85dvh]"
        onCloseAutoFocus={(e) => {
          if (opener.current?.isConnected) {
            e.preventDefault();
            opener.current.focus();
          }
          opener.current = null;
        }}
      >
        {target?.kind === 'place' && <PlaceDetail place={target.place} wanters={target.wanters ?? []} budget={budget} />}
        {target?.kind === 'event' && <EventDetail event={target.event} conflict={target.conflict} />}
        {target?.kind === 'reservation' && <ReservationDetail reservation={target.reservation} cost={target.cost} />}
        {action && <div className="flex flex-none border-t border-border px-4 pt-3 pb-4">{action}</div>}
      </SheetContent>
    </Sheet>
  );
}

function PlaceDetail({ place, wanters, budget }: { place: PlaceEntry; wanters: Member[]; budget: QuizBudget | null }) {
  const details = getPlaceDetails(place.id);
  const photo = usePlaceThumbnail(place.wikiTitle ?? place.name, placePhotoUrl(place));
  const wikiUrl = useWikiArticleUrl(place.wikiTitle);
  const tags = place.categories.map((c) => ({
    key: c,
    icon: categoryIcon(c),
    label: INTEREST_LABELS[c as QuizInterest] ?? c,
  }));
  // com o horário novo, os dias já estão nele (mesma regra do cartão antes do ajustes-110)
  const daysText = details?.hours ? null : openDaysLabel(effectiveOpenDays(place));
  const goers = wanters.some((m) => m.id !== YOU) ? goersText(wanters, { hint: false }) : null;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{place.name}</SheetTitle>
        <SheetDescription>{place.neighborhood}</SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-4 pb-6">
        {/* 1. foto grande (com o crédito, como na tela de créditos) ou o ícone da categoria */}
        <figure className="m-0 flex flex-col gap-1.5">
          {photo ? (
            <img src={photo} alt="" className="h-48 w-full rounded-lg object-cover" />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-32 w-full items-center justify-center rounded-lg bg-(--placeholder) text-[48px] text-(--field-border)"
            >
              <Icon icon={placeIllustrationIcon(place.categories)} />
            </span>
          )}
          {place.photo && (
            <figcaption className="text-(length:--text-sm) text-muted-foreground">
              <a href={place.photo.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground underline underline-offset-2">
                {placePhotoCredit(place.photo)}
                <span className="visually-hidden"> (abre em nova aba)</span>
              </a>
            </figcaption>
          )}
        </figure>

        {/* 2. categorias */}
        <CategoryTags tags={tags} />

        {/* 3. o que é */}
        {place.description && (
          <section className="flex flex-col gap-1.5">
            <BlockTitle>O que é</BlockTitle>
            <p className="m-0 text-(length:--text-base) leading-[1.4] text-foreground">{place.description}</p>
          </section>
        )}

        {/* 4. preço, horário, dias em que abre e o aviso de orçamento */}
        {(details || daysText) && (
          <section className="flex flex-col gap-1.5">
            <BlockTitle>Preço e horário</BlockTitle>
            {details && <PriceHoursLine details={details} aboveBudget={isAboveBudget(details.priceKind, budget)} className="flex-wrap" />}
            {daysText && (
              <p className="m-0 flex items-center gap-1 text-[14px] leading-[1.4] text-muted-foreground">
                <Icon icon={CalendarDays} /> {daysText}
              </p>
            )}
            {details?.note && <p className="m-0 text-(length:--text-sm) leading-[1.4] text-muted-foreground">{details.note}</p>}
          </section>
        )}

        {/* 5. quem do grupo quer ir */}
        {goers && (
          <p className="m-0 flex items-center gap-2 text-(length:--text-base) font-semibold text-foreground">
            <MemberAvatars members={wanters.filter((m) => m.id !== YOU)} />
            {goers}
          </p>
        )}

        {/* 6. onde fica */}
        <MiniMap lat={place.lat} lng={place.lng} label={place.name} />

        {/* 7. de onde veio */}
        {(details?.sourceUrl || wikiUrl) && (
          <div className="-my-2 flex flex-col">
            {details?.sourceUrl && <ExternalAnchor href={details.sourceUrl}>Fonte do preço e horário</ExternalAnchor>}
            {wikiUrl && <ExternalAnchor href={wikiUrl}>Ler mais na Wikipedia</ExternalAnchor>}
          </div>
        )}
      </div>
    </>
  );
}

function EventDetail({ event, conflict }: { event: EventEntry; conflict?: { badge: string; message: string } }) {
  return (
    <>
      <SheetHeader>
        <SheetTitle>{event.name}</SheetTitle>
        <SheetDescription className="flex items-center gap-1">
          <Icon icon={EVENT_KIND_ICONS[event.kind]} /> {EVENT_KIND_LABELS[event.kind]}
        </SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-4 pb-6">
        {/* 1. bloco da data, grande */}
        <div className="h-32 overflow-hidden rounded-lg">
          <EventDateBlock event={event} centered />
        </div>

        {/* 2. quando, onde, quanto */}
        <section className="flex flex-col gap-2">
          <InfoLine icon={Clock}>
            {formatISOToLongWeekday(event.date)} · {event.time}
          </InfoLine>
          <InfoLine icon={MapPin}>
            {event.venue}
            {event.neighborhood && `, ${event.neighborhood}`}
          </InfoLine>
          {event.price && <InfoLine icon={Ticket}>{event.price}</InfoLine>}
        </section>

        {/* 3. o que é + recorrência */}
        {(event.description || event.recurring) && (
          <section className="flex flex-col gap-1.5">
            <BlockTitle>O que é</BlockTitle>
            {event.description && <p className="m-0 text-(length:--text-base) leading-[1.4] text-foreground">{event.description}</p>}
            {event.recurring && <InfoLine icon={Repeat}>{event.recurring}</InfoLine>}
          </section>
        )}

        {/* 4. conflito com o voo (ajustes-94): --warning 5.89:1, com ícone */}
        {conflict && (
          <div className="flex flex-col gap-1 rounded-lg border border-solid border-warning p-3 text-warning">
            <p className="m-0 flex items-center gap-1 text-(length:--text-sm) font-semibold">
              <Icon icon={TriangleAlert} /> {conflict.badge}
            </p>
            <p className="m-0 text-(length:--text-sm) leading-[1.4]">{conflict.message}</p>
          </div>
        )}

        {/* 5. nota */}
        {event.note && <p className="m-0 text-(length:--text-sm) leading-[1.4] text-muted-foreground">{event.note}</p>}

        {/* 6. onde fica (evento de modelo genérico não tem coordenada) */}
        {event.lat !== null && event.lng !== null && <MiniMap lat={event.lat} lng={event.lng} label={event.venue} />}

        {/* 7. fonte — evento simulado não tem, e continua sem selo de fictício (ajustes-80) */}
        {event.sourceUrl && <ExternalAnchor href={event.sourceUrl}>Fonte: {event.sourceLabel}</ExternalAnchor>}
      </div>
    </>
  );
}

/**
 * Reserva da viagem passada (ajustes-112): tipo, datas e horário, o trajeto/endereço/local, o
 * localizador com o selo "Exemplo" (é fictício), o valor e o que ele cobre; na hospedagem, "Ver no
 * mapa" (busca do endereço no OpenStreetMap — sem coordenada inventada) e "Fonte". O "Ver no
 * roteiro" do ingresso vem no rodapé (`action`).
 */
function ReservationDetail({ reservation: r, cost }: { reservation: PastTripReservation; cost: { cost: number; note?: string } }) {
  const mapUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(r.detail)}`;
  return (
    <>
      <SheetHeader>
        <SheetTitle>{r.title}</SheetTitle>
        <SheetDescription className="flex items-center gap-1">
          <Icon icon={RESERVATION_ICON[r.kind]} /> {RESERVATION_KIND_LABEL[r.kind]}
        </SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-4 pb-6">
        <section className="flex flex-col gap-2">
          <InfoLine icon={CalendarDays}>{reservationDates(r)}</InfoLine>
          {/* hospedagem: "Check-in 14h · Check-out 12h" (conferidos, ajustes-112b) numa linha própria */}
          {r.kind === 'hospedagem' && r.time && (
            <InfoLine icon={Clock}>
              {r.time
                .split(' · ')
                .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
                .join(' · ')}
            </InfoLine>
          )}
          <InfoLine icon={r.kind === 'voo' || r.kind === 'trem' ? RESERVATION_ICON[r.kind] : MapPin}>{r.detail}</InfoLine>
          {r.code && (
            <InfoLine icon={Hash}>
              Localizador {r.code}{' '}
              <Badge variant="neutral" className="ml-1 align-middle">
                Exemplo
              </Badge>
            </InfoLine>
          )}
          <InfoLine icon={Wallet}>
            {cost.cost === 0 ? 'Grátis' : formatMoney(cost.cost, 'EUR')}
            {cost.note && ` (${cost.note})`}
            {r.kind === 'ingresso' && r.stopId && <span className="text-muted-foreground"> · já contado no roteiro</span>}
          </InfoLine>
        </section>
        {r.kind === 'hospedagem' && (
          <div className="-my-2 flex flex-col">
            <ExternalAnchor href={mapUrl}>Ver no mapa</ExternalAnchor>
            {r.sourceUrl && <ExternalAnchor href={r.sourceUrl}>Fonte do nome e endereço</ExternalAnchor>}
          </div>
        )}
        <p className="m-0 text-(length:--text-sm) leading-[1.4] text-muted-foreground">
          {r.kind === 'hospedagem'
            ? 'Hotel, endereço e horários de check-in e check-out reais. O valor é de exemplo.'
            : 'Horário, localizador e valor são de exemplo.'}
        </p>
      </div>
    </>
  );
}
