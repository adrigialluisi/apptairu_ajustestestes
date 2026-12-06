import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../shell/Button';
import { useTrip, type TripDestination } from '../../context/TripContext';
import { formatISOToDisplay } from '../../utils/dateMask';
import { StayItemCard } from './StayItemCard';
import { StayItemForm } from './StayItemForm';
import { Icon } from '../shell/Icon';
import styles from './TransportDestinationGroup.module.css';

interface StayDestinationGroupProps {
  destination: TripDestination;
}

function formatDestinationDates(destination: TripDestination): string | null {
  if (!destination.dateStart || !destination.dateEnd) return null;
  return `${formatISOToDisplay(destination.dateStart)} – ${formatISOToDisplay(destination.dateEnd)}`;
}

export function StayDestinationGroup({ destination }: StayDestinationGroupProps) {
  const trip = useTrip();
  const items = trip.stayItems.filter((s) => s.destinationId === destination.id);
  // destino sem item não abre formulário vazio (ajustes-85): o formulário só abre ao tocar em "Adicionar"
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const dates = formatDestinationDates(destination);
  // visão da convidada (ajustes-121): só leitura
  const readOnly = trip.viewer === 'convidado';

  return (
    <div className={styles.group}>
      <div className={styles.header}>
        <h3 className={styles.title}>
          {destination.city}, {destination.country}
        </h3>
        {dates && <span className={styles.dates}>{dates}</span>}
      </div>

      {items.map((item) =>
        editingId === item.id ? (
          <StayItemForm
            key={item.id}
            destination={destination}
            initialItem={item}
            onSave={(updated) => {
              trip.saveStayItem(updated);
              setEditingId(null);
            }}
            onCancel={() => setEditingId(null)}
            onRemove={() => {
              trip.removeStayItem(item.id);
              setEditingId(null);
            }}
          />
        ) : (
          <StayItemCard key={item.id} item={item} onEdit={readOnly ? undefined : () => setEditingId(item.id)} />
        ),
      )}

      {editingId === 'new' && (
        <StayItemForm
          destination={destination}
          initialItem={null}
          onSave={(item) => {
            trip.saveStayItem(item);
            setEditingId(null);
          }}
          onCancel={() => setEditingId(null)}
        />
      )}

      {editingId === null && items.length === 0 && (
        <p className={styles.empty}>{readOnly ? 'A organizadora ainda não adicionou reservas aqui.' : 'Nenhuma hospedagem ainda'}</p>
      )}

      {editingId === null && !readOnly && (
        <Button variant="secondary" onClick={() => setEditingId('new')}>
          <Icon icon={Plus} /> Adicionar hospedagem
        </Button>
      )}
    </div>
  );
}
