import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { RecapPhoto } from '../components/recap/StoryPlayer';

/**
 * Recordação salva (docs/ajustes-107-onda4-recordacao-descricao-custo-e-fotos.md, seção 4).
 * Memória é da viagem PASSADA, não da viagem em andamento — por isso fica fora do TripContext e
 * "Nova viagem" não apaga. Só em memória, por `tripId`, enquanto o app está aberto; "Recomeçar
 * teste" (moderador) zera e revoga as fotos do celular.
 */
/** foto da tela de escolher (exemplo ou do celular) */
export interface DevicePhoto extends RecapPhoto {
  label: string;
  addedBy: string;
  fromDevice: boolean;
}

export interface SavedRecap {
  /** ids escolhidos por cidade (exemplo e celular), como estavam ao fechar a recordação */
  selected: Record<string, string[]>;
  /** fotos que a pessoa mandou do celular (object URL), por cidade — guardadas pra a seleção voltar igual */
  devicePhotos: Record<string, DevicePhoto[]>;
  /** fotos que a pessoa marcou à mão (não levam o selo "Sugerida") */
  manual: string[];
  /** fotos já medidas (em pé/deitada), prontas pro StoryPlayer — "Ver recordação" abre direto */
  photos: Record<string, RecapPhoto[]>;
}

interface MemoriesContextValue {
  recaps: Record<string, SavedRecap>;
  saveRecap: (tripId: string, recap: SavedRecap) => void;
  /** "Recomeçar teste" */
  clearRecaps: () => void;
}

const MemoriesContext = createContext<MemoriesContextValue | undefined>(undefined);

export function MemoriesProvider({ children }: { children: ReactNode }) {
  const [recaps, setRecaps] = useState<Record<string, SavedRecap>>({});

  const value = useMemo<MemoriesContextValue>(
    () => ({
      recaps,
      saveRecap: (tripId, recap) => setRecaps((prev) => ({ ...prev, [tripId]: recap })),
      clearRecaps: () =>
        setRecaps((prev) => {
          for (const recap of Object.values(prev))
            for (const list of Object.values(recap.devicePhotos)) for (const p of list) URL.revokeObjectURL(p.url);
          return {};
        }),
    }),
    [recaps],
  );

  return <MemoriesContext.Provider value={value}>{children}</MemoriesContext.Provider>;
}

export function useMemories(): MemoriesContextValue {
  const ctx = useContext(MemoriesContext);
  if (!ctx) throw new Error('useMemories precisa estar dentro de MemoriesProvider');
  return ctx;
}
