import { Ticket, TriangleAlert, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { isDollarPrice, priceLabel, type PlaceDetails } from '../../data';
import { Icon } from '../shell/Icon';

/**
 * Faixa de preço e horário de um lugar (ajustes-105): "[Ticket] Ingresso pago · Ter a dom, 10h–18h"
 * ou, em restaurante, "[Wallet] $$$$ · Muito caro · Todos os dias, 12h–16h e 19h–1h". 14px,
 * --muted (7.63:1 no branco). `truncate`: 1 linha com reticências (card do carrossel). `hideHours`:
 * a parada caiu num dia em que o lugar fecha — o aviso âmbar toma o lugar do horário.
 * `aboveBudget`: "· acima do seu orçamento" em --warning (5.89:1), com o ícone de alerta.
 * Lugar sem dado: quem chama não renderiza nada.
 */
export function PriceHoursLine({
  details,
  truncate = false,
  hideHours = false,
  aboveBudget = false,
  className,
  as: Tag = 'p',
}: {
  details: PlaceDetails;
  truncate?: boolean;
  hideHours?: boolean;
  aboveBudget?: boolean;
  className?: string;
  /** 'span' dentro de botão (cartão de Sugestões, ajustes-110), onde <p> não pode */
  as?: 'p' | 'span';
}) {
  const dollar = isDollarPrice(details.priceKind);
  const label = priceLabel(details.priceKind);
  const hours = !hideHours && details.hours;
  const price: ReactNode = dollar ? (
    <>
      {/* leitor de tela: "Preço: muito caro" em vez de "cifrão cifrão…" */}
      <span className="sr-only">Preço: {label.toLowerCase()}</span>
      <span aria-hidden="true">
        {details.priceKind} · {label}
      </span>
    </>
  ) : (
    label
  );
  const warning = (text: string) => (
    <>
      <Icon icon={TriangleAlert} /> {text}
    </>
  );
  const line = (
    <Tag
      className={cn(
        'm-0 flex min-w-0 items-center gap-1 text-[14px] leading-[1.4] text-muted-foreground',
        className,
      )}
    >
      <Icon icon={dollar ? Wallet : Ticket} />
      <span className={cn('min-w-0', truncate && 'truncate')}>
        {price}
        {hours && ` · ${hours}`}
        {aboveBudget && !truncate && <span className="font-medium text-warning"> · {warning('acima do seu orçamento')}</span>}
      </span>
    </Tag>
  );
  // no card estreito (168px de texto) o sufixo sumiria nas reticências: vai pra linha de baixo
  if (!aboveBudget || !truncate) return line;
  return (
    <>
      {line}
      <p className="m-0 flex items-center gap-1 text-[14px] leading-[1.4] font-medium text-warning">{warning('Acima do seu orçamento')}</p>
    </>
  );
}

/**
 * Observação do lugar (13px, --muted, até 2 linhas). O link "Fonte" (ajustes-105) saiu no
 * ajustes-114: o `sourceUrl` continua no placeDetails.json, só a interface não mostra.
 */
export function PlaceNote({ details }: { details: PlaceDetails }) {
  if (!details.note) return null;
  return <p className="m-0 line-clamp-2 text-(length:--text-sm) leading-[1.4] text-muted-foreground">{details.note}</p>;
}
