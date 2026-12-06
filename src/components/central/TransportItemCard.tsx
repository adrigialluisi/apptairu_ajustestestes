import { Check, CircleDashed, Copy, Paperclip } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  transportItemDetailRows,
  transportItemTitle,
  transportRouteLabel,
  transportTypeIcon,
  transportTypeLabel,
} from '../../utils/transportSummary';
import type { TransportItem } from '../../context/TripContext';
import { Icon } from '../shell/Icon';
import { Card } from '@/components/ui/card';
import styles from './TransportItemCard.module.css';

interface TransportItemCardProps {
  item: TransportItem;
  onEdit?: () => void;
}

/** Localizador em destaque com "Copiar" (ajustes-86) — é o que se procura na hora do check-in */
function LocatorRow({ locator }: { locator: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(locator);
      setCopied(true);
    } catch {
      // sem permissão de área de transferência (ex.: http fora do localhost): o código continua à mostra
    }
  }

  return (
    <div className={styles.locatorRow}>
      <span className={styles.locatorText}>
        Localizador <strong className={styles.locatorCode}>{locator}</strong>
      </span>
      <button type="button" className={styles.editButton} onClick={copy} aria-label={`Copiar localizador ${locator}`}>
        <Icon icon={copied ? Check : Copy} /> {copied ? 'Copiado' : 'Copiar'}
      </button>
      {/* anúncio pro leitor de tela, sem depender do ícone */}
      <span className="visually-hidden" aria-live="polite">
        {copied ? 'Localizador copiado' : ''}
      </span>
    </div>
  );
}

export function TransportItemCard({ item, onEdit }: TransportItemCardProps) {
  // o trecho em destaque (ajustes-116): na lista única, é o que diz qual transporte é
  const route = transportRouteLabel(item);
  const title = transportItemTitle(item);
  return (
    <Card className={`px-4 ${styles.card}`}>
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">
          <Icon icon={transportTypeIcon(item.type)} />
        </span>
        <span className={styles.title}>
          <span className="visually-hidden">{transportTypeLabel(item.type)}: </span>
          {route || title}
        </span>
        {/* sem onEdit (visão da convidada, ajustes-121): só leitura */}
        {onEdit && (
          <button type="button" className={styles.editButton} onClick={onEdit}>
            Editar
          </button>
        )}
      </div>
      {route && <p className={styles.company}>{title}</p>}
      {item.type === 'voo' && item.locator && <LocatorRow locator={item.locator} />}
      <div className={styles.detailRows}>
        {transportItemDetailRows(item).map((row, i) => (
          <p key={i} className={styles.detail}>
            {row}
          </p>
        ))}
      </div>
      {item.voucherFileName && (
        <p className={styles.voucherNote}>
          <Icon icon={Paperclip} /> Comprovante anexado
        </p>
      )}
      {/* trecho que veio de um comprovante com vários (ajustes-116): o selo do ajuste 108 */}
      {item.fileMissing && item.fileMissing.length > 0 && (
        <p className="m-0 flex items-start gap-1 text-[13px] text-warning">
          <CircleDashed className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>Faltou no arquivo: {item.fileMissing.map((f) => f.label).join(', ')}. Toque em Editar pra preencher.</span>
        </p>
      )}
    </Card>
  );
}
