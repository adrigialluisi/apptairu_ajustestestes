/*
  Aviso leve de orçamento (ajustes-105, seção 3; nomes do ajustes-113): só restaurante (faixa em
  cifrões), nunca bloqueia nem mexe na ordem das sugestões. Econômico + $$$/$$$$, ou Confortável
  (o meio) + $$$$ → "acima do seu orçamento"; Luxuoso nunca avisa. Sem orçamento respondido no
  Perfil da viagem, sem aviso. Módulo puro, testado no `npm test` (placeDetails.test.ts).
*/
import type { QuizBudget } from '../context/TripContext';
import type { PriceKind } from '../data';

export function isAboveBudget(kind: PriceKind | undefined, budget: QuizBudget | null | undefined): boolean {
  if (!kind || !budget) return false;
  if (budget === 'economico') return kind === '$$$' || kind === '$$$$';
  if (budget === 'confortavel') return kind === '$$$$';
  return false;
}
