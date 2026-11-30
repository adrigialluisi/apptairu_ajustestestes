import { ExternalLink, Ticket, TriangleAlert, Wallet } from 'lucide-react';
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
 * Observação do lugar (13px, --muted, até 2 linhas) com o link discreto "Fonte" no fim (nova aba) —
 * a Pri pediu pra ver de onde veio a informação (ajustes-105).
 */
export function PlaceNote({ details, showSource = true }: { details: PlaceDetails; showSource?: boolean }) {
  const source = showSource && details.sourceUrl;
  if (!details.note && !source) return null;
  // a nota corta em 2 linhas; o "Fonte" fica fora do corte pra nunca sumir
  return (
    <div className="flex flex-col items-start gap-0.5 text-(length:--text-sm) leading-[1.4] text-muted-foreground">
      {details.note && <p className="m-0 line-clamp-2">{details.note}</p>}
      {source && (
        <a
          href={details.sourceUrl ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          // alvo de toque de 44px sem aumentar a linha (::before)
          className="relative inline-flex items-center gap-0.5 font-medium text-primary underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']"
        >
          Fonte
          <Icon icon={ExternalLink} />
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
      )}
    </div>
  );
}
