import { Ticket, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { EVENT_KIND_ICONS } from '../../utils/categoryVisuals';
import { formatISOToDayPill, formatISOToDisplay, formatISOToShortDay, formatISOToWeekdayAbbrev } from '../../utils/dateMask';
import type { EventEntry } from '../../data';
import { Icon } from '../shell/Icon';
import { SuggestionTile } from './SuggestionTile';
import styles from './SuggestionTile.module.css';

interface EventCardProps {
  event: EventEntry;
  selected: boolean;
  /** rodapé "Adicionar à agenda" / "✓ Na agenda" (AgendaAction, ajustes-101) */
  action: ReactNode;
  /** "Depois do seu voo" (ajustes-94): o evento cai num horário em que o grupo está viajando */
  conflictBadge?: string;
  /** toque no cartão: abre o detalhe (ajustes-110) */
  onOpen: () => void;
}

/**
 * Bloco da data (ícone do tipo + dia da semana, dia, mês) — topo do cartão e do detalhe do evento.
 * No cartão fica no alto da faixa (`centered` falso), deixando o canto de baixo livre pro selo de
 * conflito; no detalhe, centralizado.
 */
export function EventDateBlock({ event, centered = false }: { event: EventEntry; centered?: boolean }) {
  const { monthAbbrev, day } = formatISOToDayPill(event.date);
  return (
    <span className={`${styles.dateTop} ${centered ? styles.dateTopCentered : ''}`}>
      <span className="visually-hidden">{formatISOToDisplay(event.date)}</span>
      <span className={styles.dateWeekday} aria-hidden="true">
        <Icon icon={EVENT_KIND_ICONS[event.kind]} /> {formatISOToWeekdayAbbrev(event.date)}
      </span>
      <span className={styles.dateDay} aria-hidden="true">
        {day}
      </span>
      <span className={styles.dateMonth} aria-hidden="true">
        {monthAbbrev}
      </span>
    </span>
  );
}

/**
 * Cartão de evento, na mesma casca do cartão de lugar (ajustes-110): bloco da data no topo (com o
 * selo "Depois do seu voo" no canto, se houver), nome, data curta · horário, descrição em 2 linhas,
 * preço e "Adicionar à agenda". Recorrência, local, nota e fonte ficam no detalhe.
 */
export function EventCard({ event, selected, action, conflictBadge, onOpen }: EventCardProps) {
  return (
    <SuggestionTile
      name={event.name}
      selected={selected}
      onOpen={onOpen}
      top={<EventDateBlock event={event} />}
      topBottom={
        conflictBadge ? (
          <span className={`${styles.badge} ${styles.badgeWarning}`}>
            <Icon icon={TriangleAlert} /> {conflictBadge}
          </span>
        ) : undefined
      }
      line1={`${formatISOToShortDay(event.date)} · ${event.time}`}
      description={event.description}
      line3={
        event.price && (
          <>
            <Icon icon={Ticket} /> {event.price}
          </>
        )
      }
      action={action}
    />
  );
}
