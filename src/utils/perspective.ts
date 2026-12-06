/*
  "Ver como convidado" (ajustes-121): a troca de perspectiva troca os IDS NOS DADOS, não as telas.
  O app inteiro trata 'voce' como "quem está usando o app"; pra mostrar a viagem pela Marina, todo
  campo que guarda um MemberId troca 'voce' ↔ id da Marina, o registro dela em `companions` passa a
  representar a organizadora, e o que é pessoal de quem está olhando (respostas "Eu não vou",
  novidades não vistas) troca de lugar com a cópia guardada da outra pessoa.

  Módulo puro (só `import type`), testado em perspective.test.ts. `swapPerspective` é uma involução:
  aplicar duas vezes devolve o estado original — "Ver como convidado" → "Voltar como organizadora"
  nunca duplica nem troca de dono.

  Campos com MemberId (conferidos no TripContext e nos utils em 06/dez/2026):
  - TripPlaceSelection.addedBy, .alsoWantedBy
  - Expense.paidBy, .splitWith, .createdBy
  - CentralCostOverride.paidBy, .splitWith
  - Settlement.from, .to
  - dismissedMockKeys (`place:{memberId}:{placeId}`)
  TripPhoto não guarda quem adicionou; ids de seleção (`mock-place-{id}-…`) e de gasto são só ids.
*/
import type {
  CentralCostOverride,
  Expense,
  MemberId,
  TripCompanion,
  TripPlaceSelection,
  UnseenUpdates,
} from '../context/TripContext';
import type { Settlement } from './settlement';

export const YOU_ID: MemberId = 'voce';

/** quem a organizadora é na visão da convidada (nome fictício, src/data/mockCompanions.ts) */
export interface OrganizerProfile {
  name: string;
  initials: string;
  email: string;
}

/** o que é de quem está olhando e não tem dono gravado: troca com a cópia da outra pessoa */
export interface ViewerPersonal {
  answeredPlanIds: string[];
  unseenUpdates: UnseenUpdates;
  homeUpdates: UnseenUpdates;
}

export interface PerspectiveState extends ViewerPersonal {
  companions: TripCompanion[];
  formerCompanions: TripCompanion[];
  selectedPlaces: TripPlaceSelection[];
  expenses: Expense[];
  centralCostOverrides: CentralCostOverride[];
  settlements: Settlement[];
  dismissedMockKeys: string[];
  /** a cópia pessoal da outra pessoa (a convidada, na visão da organizadora; e vice-versa) */
  otherViewer: ViewerPersonal;
}

export const EMPTY_VIEWER_PERSONAL: ViewerPersonal = {
  answeredPlanIds: [],
  unseenUpdates: { roteiro: [], custos: [], convidados: [] },
  homeUpdates: { roteiro: [], custos: [], convidados: [] },
};

function swapId(id: MemberId, guestId: MemberId): MemberId {
  if (id === YOU_ID) return guestId;
  if (id === guestId) return YOU_ID;
  return id;
}

function swapList(list: MemberId[], guestId: MemberId): MemberId[] {
  return list.map((id) => swapId(id, guestId));
}

function swapNullableList(list: MemberId[] | null, guestId: MemberId): MemberId[] | null {
  return list ? swapList(list, guestId) : null;
}

/** `place:{memberId}:{placeId}` — as outras chaves (`expense:…`) não têm membro */
function swapMockKey(key: string, guestId: MemberId): string {
  const prefix = 'place:';
  if (!key.startsWith(prefix)) return key;
  const rest = key.slice(prefix.length);
  for (const id of [YOU_ID, guestId]) {
    if (rest.startsWith(`${id}:`)) return `${prefix}${swapId(id, guestId)}${rest.slice(id.length)}`;
  }
  return key;
}

/**
 * O registro da convidada em `companions` vira a organizadora (e volta). Os dados dela ficam
 * guardados no próprio registro (`swappedGuest`), pra a volta ser exata.
 */
function swapCompanion(c: TripCompanion, guestId: MemberId, organizer: OrganizerProfile): TripCompanion {
  if (c.id !== guestId) return c;
  if (c.role === 'organizadora' && c.swappedGuest) {
    const guest: TripCompanion = { id: c.id, status: c.status, ...c.swappedGuest };
    return guest;
  }
  const swappedGuest: NonNullable<TripCompanion['swappedGuest']> = { email: c.email };
  if (c.name !== undefined) swappedGuest.name = c.name;
  if (c.initials !== undefined) swappedGuest.initials = c.initials;
  return {
    id: c.id,
    status: 'entrou',
    email: organizer.email,
    name: organizer.name,
    initials: organizer.initials,
    role: 'organizadora',
    swappedGuest,
  };
}

function swapExpense(e: Expense, guestId: MemberId): Expense {
  const next: Expense = { ...e, paidBy: swapId(e.paidBy, guestId), splitWith: swapNullableList(e.splitWith, guestId) };
  if (e.createdBy !== undefined) next.createdBy = swapId(e.createdBy, guestId);
  return next;
}

/**
 * Troca 'voce' ↔ `guestId` em todo campo com MemberId, troca o registro da convidada pela
 * organizadora (ou volta) e troca o pessoal de quem olha com a cópia da outra pessoa.
 * Involução: swapPerspective(swapPerspective(s, g, o), g, o) é igual a s.
 */
export function swapPerspective(
  state: PerspectiveState,
  guestId: MemberId,
  organizer: OrganizerProfile,
): PerspectiveState {
  return {
    companions: state.companions.map((c) => swapCompanion(c, guestId, organizer)),
    formerCompanions: state.formerCompanions.map((c) => swapCompanion(c, guestId, organizer)),
    selectedPlaces: state.selectedPlaces.map((s) => ({
      ...s,
      addedBy: swapId(s.addedBy, guestId),
      alsoWantedBy: swapList(s.alsoWantedBy, guestId),
    })),
    expenses: state.expenses.map((e) => swapExpense(e, guestId)),
    centralCostOverrides: state.centralCostOverrides.map((o) => ({
      ...o,
      paidBy: swapId(o.paidBy, guestId),
      splitWith: swapNullableList(o.splitWith, guestId),
    })),
    settlements: state.settlements.map((st) => ({
      ...st,
      from: swapId(st.from, guestId),
      to: swapId(st.to, guestId),
    })),
    dismissedMockKeys: state.dismissedMockKeys.map((k) => swapMockKey(k, guestId)),
    // o pessoal de quem olha troca de lugar com a cópia guardada da outra pessoa
    answeredPlanIds: state.otherViewer.answeredPlanIds,
    unseenUpdates: state.otherViewer.unseenUpdates,
    homeUpdates: state.otherViewer.homeUpdates,
    otherViewer: {
      answeredPlanIds: state.answeredPlanIds,
      unseenUpdates: state.unseenUpdates,
      homeUpdates: state.homeUpdates,
    },
  };
}

/** a organizadora, na visão da convidada (o registro trocado), se houver */
export function organizerCompanion(companions: TripCompanion[]): TripCompanion | undefined {
  return companions.find((c) => c.role === 'organizadora');
}
