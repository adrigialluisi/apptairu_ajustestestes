import { Fragment, useEffect, useRef, useState } from 'react';
import { useTrip, type TransportItem, type TransportType } from '../../context/TripContext';
import { readTransportFile, type MockVoucherFields } from '../../data/mockVouchers';
import { formatISOToAgendaDay } from '../../utils/dateMask';
import { missingFromLeg } from '../../utils/transportFields';
import { transportSortKey } from '../../utils/transportSummary';
import { OptionChipGroup } from '../quiz/OptionChipGroup';
import { TransportItemCard } from './TransportItemCard';
import { TRANSPORT_TYPE_OPTIONS, TransportItemForm } from './TransportItemForm';
import { TransportLegsConfirm } from './TransportLegsConfirm';
import { VoucherUpload } from './VoucherUpload';
import styles from './TransportSection.module.css';

/** o mesmo tempo de "Lendo o documento…" do useAutofill (ajustes-84) */
const READ_MS = 1200;

interface TransportSectionProps {
  /** toast da tela (Reservas): "4 trechos adicionados" */
  onToast: (message: string) => void;
}

/** formulário de item novo aberto: pelo chip (tipo) ou por um comprovante de 1 trecho (arquivo) */
interface NewForm {
  key: number;
  type: TransportType;
  file?: File;
}

interface PendingLegs {
  key: number;
  fileName: string;
  legs: MockVoucherFields[];
}

function newId(type: TransportType, i = 0): string {
  return `${type}-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;
}

/** itens em ordem de saída (carro: retirada), agrupados por dia; sem data, no fim */
function groupByDay(items: TransportItem[]): { dayISO: string | null; items: TransportItem[] }[] {
  const sorted = [...items].sort((a, b) => (transportSortKey(a) ?? '~').localeCompare(transportSortKey(b) ?? '~'));
  const groups: { dayISO: string | null; items: TransportItem[] }[] = [];
  for (const item of sorted) {
    const dayISO = transportSortKey(item)?.slice(0, 10) ?? null;
    const last = groups[groups.length - 1];
    if (last && last.dayISO === dayISO) last.items.push(item);
    else groups.push({ dayISO, items: [item] });
  }
  return groups;
}

/*
  Reservas → Transporte em lista única (docs/ajustes-116-transporte-lista-unica-e-voucher-com-varios-trechos.md,
  substitui os blocos por destino do ajustes-46): texto de apoio, "Enviar comprovante", os chips do
  tipo pra preencher à mão e a lista de todos os transportes em ordem de data. O destino de cada um é
  calculado pelo app (destinationForTransport, no TripContext). Comprovante com 2 ou mais trechos
  abre o card "Encontramos N trechos"; com 1, o formulário já preenchido.
*/
export function TransportSection({ onToast }: TransportSectionProps) {
  const trip = useTrip();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newForm, setNewForm] = useState<NewForm | null>(null);
  const [pending, setPending] = useState<PendingLegs | null>(null);
  const [reading, setReading] = useState(false);
  const formKey = useRef(0);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (readTimer.current) clearTimeout(readTimer.current);
  }, []);

  function openNew(type: TransportType, file?: File) {
    formKey.current += 1;
    setEditingId(null);
    setPending(null);
    setNewForm({ key: formKey.current, type, file });
  }

  /** comprovante enviado no topo (ou dentro de um formulário novo, com vários trechos) */
  function handleFile(file: File) {
    const { legs } = readTransportFile(file, trip.destinations);
    if (legs.length === 1) {
      // 1 trecho: igual a antes — o formulário abre lendo o arquivo, a pessoa confere e salva
      openNew(legs[0].type, file);
      return;
    }
    setNewForm(null);
    setEditingId(null);
    setPending(null);
    setReading(true);
    if (readTimer.current) clearTimeout(readTimer.current);
    readTimer.current = setTimeout(() => {
      setReading(false);
      formKey.current += 1;
      setPending({ key: formKey.current, fileName: file.name, legs });
    }, READ_MS);
  }

  function addLegs(indexes: number[]) {
    if (!pending) return;
    indexes.forEach((i) => {
      const leg = pending.legs[i];
      const missing = missingFromLeg(leg).map(({ key, label }) => ({ key, label }));
      trip.saveTransportItem({
        ...leg,
        id: newId(leg.type, i),
        destinationId: null, // calculado pelo TripContext ao salvar
        costAmount: '',
        costCurrencyCode: 'BRL',
        voucherFileName: pending.fileName,
        fileMissing: missing.length > 0 ? missing : undefined,
      });
    });
    setPending(null);
    onToast(indexes.length === 1 ? '1 trecho adicionado' : `${indexes.length} trechos adicionados`);
  }

  function save(item: TransportItem) {
    trip.saveTransportItem(item);
    setEditingId(null);
    setNewForm(null);
    onToast('Transporte salvo');
  }

  const groups = groupByDay(trip.transportItems);
  // visão da convidada (ajustes-121): vê tudo, sem enviar, adicionar, editar nem excluir
  const readOnly = trip.viewer === 'convidado';

  if (readOnly) {
    return (
      <div className={styles.section}>
        {groups.length === 0 ? (
          <p className={styles.empty}>A organizadora ainda não adicionou reservas aqui.</p>
        ) : (
          <div className={styles.list}>
            {groups.map((g) => (
              <section key={g.dayISO ?? 'sem-data'} className={styles.day}>
                <h3 className={styles.dayLabel}>{g.dayISO ? formatISOToAgendaDay(g.dayISO) : 'Sem data'}</h3>
                {g.items.map((item) => (
                  <TransportItemCard key={item.id} item={item} />
                ))}
              </section>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.section}>
      <p className={styles.intro}>
        Coloque aqui todos os deslocamentos da viagem: voos, trens, ônibus e carro alugado. Tem o comprovante? Envie
        que a gente preenche. Se ele tiver mais de um trecho, cada um vira um item.
      </p>

      {pending ? (
        <TransportLegsConfirm
          key={pending.key}
          fileName={pending.fileName}
          legs={pending.legs}
          onConfirm={addLegs}
          onCancel={() => setPending(null)}
        />
      ) : (
        <VoucherUpload
          fileName={null}
          reading={reading}
          filled={false}
          onFileSelected={handleFile}
          buttonLabel="Enviar comprovante"
          fullWidthButton
        />
      )}

      <div className={styles.manual}>
        <OptionChipGroup
          legend="Ou preencha à mão:"
          options={TRANSPORT_TYPE_OPTIONS}
          value={newForm && !newForm.file ? newForm.type : null}
          onChange={(type) => {
            // tocar de novo no chip do formulário aberto não apaga o que já foi digitado
            if (newForm && !newForm.file && newForm.type === type) return;
            openNew(type);
          }}
        />

        {newForm && (
          <TransportItemForm
            key={newForm.key}
            initialItem={null}
            initialType={newForm.type}
            initialFile={newForm.file}
            onManyLegs={handleFile}
            onSave={save}
            onCancel={() => setNewForm(null)}
          />
        )}

        {!newForm && trip.transportItems.length === 0 && <p className={styles.empty}>Nenhum transporte ainda.</p>}
      </div>

      {groups.length > 0 && (
        <div className={styles.list}>
          {groups.map((g) => (
            <section key={g.dayISO ?? 'sem-data'} className={styles.day}>
              <h3 className={styles.dayLabel}>{g.dayISO ? formatISOToAgendaDay(g.dayISO) : 'Sem data'}</h3>
              {g.items.map((item) => (
                <Fragment key={item.id}>
                  {editingId === item.id ? (
                    <TransportItemForm
                      initialItem={item}
                      onSave={save}
                      onCancel={() => setEditingId(null)}
                      onRemove={() => {
                        trip.removeTransportItem(item.id);
                        setEditingId(null);
                      }}
                    />
                  ) : (
                    <TransportItemCard
                      item={item}
                      onEdit={() => {
                        setNewForm(null);
                        setPending(null);
                        setEditingId(item.id);
                      }}
                    />
                  )}
                </Fragment>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
