/*
  Roteiro único do grupo (ajustes-111): quem vai em cada parada e o filtro "de quem é o roteiro que
  estou vendo" (Todos · Meu roteiro · Marina · Rodrigo). Módulo puro — sem React, sem dados —,
  testado em itineraryFilter.test.ts.
*/
import type { MemberId, TripPlaceSelection } from '../context/TripContext';
import type { Member } from './costs';

/** você (o mesmo YOU de costs.ts — repetido aqui pra o módulo não carregar ícones no `npm test`) */
const YOU: MemberId = 'voce';

/** "Marina", "Marina e Rodrigo", "Ana, Marina e Rodrigo" */
function joinPt(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

/** 'todos' · 'meu' · o id de um convidado que entrou */
export type WhoFilter = 'todos' | 'meu' | MemberId;

/** a pessoa vai nessa parada (adicionou ou "Eu também") */
export function goes(selection: Pick<TripPlaceSelection, 'addedBy' | 'alsoWantedBy'>, member: MemberId): boolean {
  return selection.addedBy === member || selection.alsoWantedBy.includes(member);
}

/** de quem é a parada que o filtro mostra: Todos = tudo; Meu roteiro = onde você vai; convidado = onde ele vai */
export function stopVisible(filter: WhoFilter, selection: Pick<TripPlaceSelection, 'addedBy' | 'alsoWantedBy'>): boolean {
  if (filter === 'todos') return true;
  return goes(selection, filter === 'meu' ? YOU : filter);
}

/** as paradas que o filtro mostra, na mesma ordem */
export function stopsFor<T extends Pick<TripPlaceSelection, 'addedBy' | 'alsoWantedBy'>>(filter: WhoFilter, selections: T[]): T[] {
  return filter === 'todos' ? selections : selections.filter((s) => stopVisible(filter, s));
}

/**
 * Item com hora da Agenda do dia: os de Reservas (voo, hotel, carro, passeio, ingresso) são do grupo
 * e aparecem em todo filtro; o evento é escolha sua — some no filtro de um convidado.
 */
export function agendaItemVisible(filter: WhoFilter, kind: string): boolean {
  return kind !== 'evento' || filter === 'todos' || filter === 'meu';
}

/**
 * Paradas que contam pro aviso de dia cheio (ajustes-104): as de quem está no filtro — em "Todos" e
 * em "Meu roteiro", as suas. As "Só Marina" nunca acendem o aviso de quem organiza.
 */
export function countsForLoad(filter: WhoFilter, selection: Pick<TripPlaceSelection, 'addedBy' | 'alsoWantedBy'>): boolean {
  return goes(selection, filter === 'todos' || filter === 'meu' ? YOU : filter);
}

/** o que a parada diz sobre quem vai */
export interface WhoGoesTag {
  /** 'todos' não mostra nada; 'soConvidado' ganha a borda tracejada na cor da pessoa */
  kind: 'todos' | 'vocePlus' | 'soVoce' | 'soConvidado';
  /** "Você e Marina", "Só você", "Só Marina" — null em 'todos' */
  text: string | null;
  /** quem vai, sem você (avatares) */
  guests: Member[];
}

/**
 * Quem vai, em palavras (ajustes-111, tabela da seção 2): todos que estão na viagem → nada; você e
 * parte do grupo → "Você e Marina"; só você → "Só você"; só convidado(s) → "Só Marina". `members`:
 * quem está na viagem agora (activeMembers) — ex-membro que trouxe o lugar entra pelo nome.
 */
export function whoGoesTag(
  selection: Pick<TripPlaceSelection, 'addedBy' | 'alsoWantedBy'>,
  members: Member[],
  allMembers: Member[] = members,
): WhoGoesTag {
  const ids = [selection.addedBy, ...selection.alsoWantedBy];
  const goers = allMembers.filter((m) => ids.includes(m.id));
  const guests = goers.filter((m) => m.id !== YOU);
  const you = ids.includes(YOU);
  const everyone = members.every((m) => ids.includes(m.id));
  if (everyone && you) return { kind: 'todos', text: null, guests };
  const names = joinPt(guests.map((m) => m.shortName));
  if (you && guests.length > 0) return { kind: 'vocePlus', text: `Você e ${names}`, guests };
  if (you) return { kind: 'soVoce', text: 'Só você', guests };
  return { kind: 'soConvidado', text: `Só ${names}`, guests };
}
