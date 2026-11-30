/*
  Lugar que só funciona em alguns dias da semana (openDays, ajustes-95; desde o ajustes-105 lido por
  effectiveOpenDays, que prefere o placeDetails.json): o texto que o card de Sugestões e a parada do
  Roteiro mostram. 0 = domingo … 6 = sábado. Quando o lugar abre na maioria dos dias (Rosedal, MALBA),
  diz o dia em que FECHA, que é mais curto: "Fecha às segundas" / "Fechado às segundas".
*/

const WEEKDAY_PLURAL = ['aos domingos', 'às segundas', 'às terças', 'às quartas', 'às quintas', 'às sextas', 'aos sábados'];

function joinDays(days: number[]): string {
  const names = [...days].sort((a, b) => a - b).map((d) => WEEKDAY_PLURAL[d]);
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

function partial(openDays: number[] | undefined): openDays is number[] {
  return !!openDays && openDays.length > 0 && openDays.length < 7;
}

function closedDays(openDays: number[]): number[] {
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => !openDays.includes(d));
}

/** "Só aos domingos" / "Fecha às segundas" — null quando o lugar abre todo dia */
export function openDaysLabel(openDays: number[] | undefined): string | null {
  if (!partial(openDays)) return null;
  const closed = closedDays(openDays);
  return closed.length < openDays.length ? `Fecha ${joinDays(closed)}` : `Só ${joinDays(openDays)}`;
}

/** "Só abre aos domingos" / "Fechado às segundas" — aviso na parada que caiu num dia em que o lugar não abre */
export function closedDayWarning(openDays: number[] | undefined): string | null {
  if (!partial(openDays)) return null;
  const closed = closedDays(openDays);
  return closed.length < openDays.length ? `Fechado ${joinDays(closed)}` : `Só abre ${joinDays(openDays)}`;
}
