import { Paperclip } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '../shell/Button';
import { Icon } from '../shell/Icon';
import type { MockVoucherFields } from '../../data/mockVouchers';
import { displayToISO, formatISOToAgendaDay } from '../../utils/dateMask';
import { transportPlaceLabel, transportTypeIcon, transportTypeLabel } from '../../utils/transportSummary';

interface TransportLegsConfirmProps {
  fileName: string;
  legs: MockVoucherFields[];
  /** os índices marcados, na ordem do arquivo */
  onConfirm: (indexes: number[]) => void;
  onCancel: () => void;
}

/** "qua, 19/11 · 14:00" a partir de "19/11/2026 14:00" */
function whenLabel(value: string): string {
  const [date, time] = value.trim().split(/\s+/);
  const iso = date ? displayToISO(date) : null;
  return [iso ? formatISOToAgendaDay(iso) : date, time].filter(Boolean).join(' · ');
}

/** as 3 linhas de um trecho: o caminho, quando e quem leva */
function legLines(leg: MockVoucherFields): { route: string; when: string; who: string } {
  if (leg.type === 'carro-locado') {
    return {
      route: [leg.pickupLocation, leg.dropoffLocation !== leg.pickupLocation ? leg.dropoffLocation : '']
        .filter(Boolean)
        .join(' → '),
      when: whenLabel(leg.pickupAt),
      who: [leg.company, leg.vehicleCategory].filter(Boolean).join(' · '),
    };
  }
  const number = leg.type === 'voo' ? leg.flightNumber : leg.type === 'trem' ? leg.trainNumber : '';
  return {
    route: `${transportPlaceLabel(leg.origin)} → ${transportPlaceLabel(leg.destination)}`,
    when: whenLabel(leg.departureAt),
    who: [leg.company, number].filter(Boolean).join(' · '),
  };
}

const plural = (n: number) => (n === 1 ? '1 trecho' : `${n} trechos`);

/**
 * Comprovante com 2 ou mais trechos (ajustes-116, pedido da Vera: "o PDF da agência com todos os
 * voos"): em vez do formulário, a lista dos trechos lidos, todos marcados. Cada marcado vira um item
 * próprio na lista de Transporte, com o mesmo arquivo como comprovante.
 */
export function TransportLegsConfirm({ fileName, legs, onConfirm, onCancel }: TransportLegsConfirmProps) {
  const baseId = useId();
  const [checked, setChecked] = useState<boolean[]>(() => legs.map(() => true));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const count = checked.filter(Boolean).length;

  // o card toma o lugar do botão de envio: o foco vai pro título, pra o leitor de tela anunciar
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <Card role="group" className="gap-4 px-4" aria-labelledby={`${baseId}-title`}>
      <div className="flex flex-col gap-1">
        <h3
          ref={headingRef}
          id={`${baseId}-title`}
          tabIndex={-1}
          className="m-0 text-(length:--text-lg) font-semibold text-foreground"
        >
          Encontramos {plural(legs.length)} neste arquivo
        </h3>
        <p className="m-0 flex min-w-0 items-center gap-1 text-[13px] text-muted-foreground">
          <Icon icon={Paperclip} />
          <span className="truncate" title={fileName}>
            {fileName}
          </span>
        </p>
      </div>

      <ul className="m-0 flex list-none flex-col p-0" aria-label="Trechos do arquivo">
        {legs.map((leg, i) => {
          const { route, when, who } = legLines(leg);
          const id = `${baseId}-leg-${i}`;
          return (
            <li key={i} className="border-t border-border first:border-t-0">
              <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-3">
                <Checkbox
                  id={id}
                  className="mt-0.5"
                  checked={checked[i]}
                  onCheckedChange={(v) => setChecked((prev) => prev.map((c, j) => (j === i ? v === true : c)))}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-start gap-2 text-(length:--text-base) font-medium text-foreground">
                    <Icon icon={transportTypeIcon(leg.type)} className="mt-0.5 shrink-0" />
                    <span className="visually-hidden">{transportTypeLabel(leg.type)}: </span>
                    <span>{route}</span>
                  </span>
                  {when && <span className="text-[13px] text-muted-foreground">{when}</span>}
                  {who && <span className="text-[13px] text-muted-foreground">{who}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-2">
        <Button
          fullWidth
          disabled={count === 0}
          onClick={() => onConfirm(checked.flatMap((c, i) => (c ? [i] : [])))}
        >
          {count === 0 ? 'Marque pelo menos 1 trecho' : `Adicionar ${plural(count)}`}
        </Button>
        <Button variant="secondary" fullWidth onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </Card>
  );
}
