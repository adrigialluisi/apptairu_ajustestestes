import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppBar } from '../components/shell/AppBar';
import { ScreenShell } from '../components/shell/ScreenShell';
import { BottomNav } from '../components/shell/BottomNav';
import { Tabs } from '../components/shell/Tabs';
import { TransportSection } from '../components/central/TransportSection';
import { StaySection } from '../components/central/StaySection';
import { OtherSection } from '../components/central/OtherSection';
import { useTrip } from '../context/TripContext';
import { RESERVAS_LABELS } from '../utils/reservasLabels';
import { useSaveToast } from '../hooks/useSaveToast';
import { SaveToast } from '../components/shell/SaveToast';

const TABS_NAME = 'central-tabs';

type CentralTab = 'transporte' | 'estadia' | 'outros';
const CENTRAL_TABS: CentralTab[] = ['transporte', 'estadia', 'outros'];

export function Central() {
  const navigate = useNavigate();
  const trip = useTrip();
  // nome visível "Reservas" (ajustes-109): a rota e o valor 'estadia' não mudam
  const labels = RESERVAS_LABELS;
  // aba inicial pode vir da navegação (ex.: tocar num item da Agenda do dia no Roteiro, ajustes-63)
  const requestedTab = (useLocation().state as { tab?: CentralTab } | null)?.tab;
  // toast da lista de Transporte (ajustes-116): "Transporte salvo", "4 trechos adicionados"
  const toast = useSaveToast();
  const [tab, setTab] = useState<CentralTab>(
    requestedTab && CENTRAL_TABS.includes(requestedTab) ? requestedTab : 'transporte',
  );

  return (
    <ScreenShell
      appBar={<AppBar title={labels.screenTitle} subtitle={trip.name || undefined} onHome={() => navigate('/inicio')} />}
      bottomNav={<BottomNav />}
      toast={<SaveToast visible={toast.visible} message={toast.message} onDone={toast.hide} />}
    >
      <Tabs
        name={TABS_NAME}
        label={labels.tabsLabel}
        sticky
        items={[
          { value: 'transporte', label: 'Transporte' },
          { value: 'estadia', label: labels.stayTab },
          { value: 'outros', label: 'Outros' },
        ]}
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
      />
      <div role="tabpanel">
        {tab === 'transporte' ? <TransportSection onToast={toast.show} /> : tab === 'estadia' ? <StaySection /> : <OtherSection />}
      </div>
    </ScreenShell>
  );
}
