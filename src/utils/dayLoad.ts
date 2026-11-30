/*
  Aviso de dia cheio (ajustes-104). Módulo puro, testado no `npm test` (dayLoad.test.ts).
  O aviso só informa: não mexe na divisão por proximidade, a pessoa decide o que mover.
*/

export type Rhythm = 'tranquilo' | 'moderado' | 'corrido';

export const RHYTHM_LABELS: Record<Rhythm, string> = {
  tranquilo: 'Tranquilo',
  moderado: 'Moderado',
  corrido: 'Corrido',
};

/** atividades por dia de cada ritmo do Perfil da viagem */
const LIMITS: Record<Rhythm, number> = { tranquilo: 3, moderado: 4, corrido: 6 };

/**
 * Limite de atividades do dia: o do ritmo; dia com voo/ônibus/trem saindo ou chegando, metade
 * (pra cima), como os `lightDays` do ajustes-88. Sem ritmo respondido: null (sem aviso).
 */
export function rhythmLimit(rhythm: Rhythm | null | undefined, isTravelDay: boolean): number | null {
  if (!rhythm) return null;
  const limit = LIMITS[rhythm];
  return isTravelDay ? Math.ceil(limit / 2) : limit;
}

/** o que conta da Agenda do dia: passeio, ingresso e evento (transporte, check-in/out e carro não) */
const ACTIVITY_KINDS = new Set(['passeio', 'ingresso', 'evento']);

/** atividades do dia: lugares não pulados + passeios + ingressos + eventos */
export function countActivities(places: { skipped: boolean }[], agendaKinds: string[]): number {
  return places.filter((p) => !p.skipped).length + agendaKinds.filter((k) => ACTIVITY_KINDS.has(k)).length;
}

export interface DayLoad {
  count: number;
  limit: number;
  message: string;
}

/** dia acima do limite → o aviso; senão null */
export function dayLoadWarning(
  rhythm: Rhythm | null | undefined,
  isTravelDay: boolean,
  count: number,
): DayLoad | null {
  const limit = rhythmLimit(rhythm, isTravelDay);
  if (limit === null || !rhythm || count <= limit) return null;
  return {
    count,
    limit,
    message: `Dia cheio para o ritmo ${RHYTHM_LABELS[rhythm]}: ${count} atividades (até ${limit}). Dá para mover algum em Alterar → Mudar de dia.`,
  };
}
