import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OptionChipGroup } from '../quiz/OptionChipGroup';
import { Button } from '../shell/Button';
import { TextField } from '../inputs/TextField';
import { CurrencySelect } from '../inputs/CurrencySelect';
import { DateRangeField } from '../inputs/DateRangeField';
import { VoucherUpload } from './VoucherUpload';
import { readOtherFile } from '../../data/mockVouchers';
import { useAutofill, type AutofillField } from '../../hooks/useAutofill';
import { MISSING_COST_TEXT, MissingHint } from '../inputs/MissingHint';
import { OTHER_TYPES, otherTypeIcon, otherTypeLabel } from '../../utils/otherSummary';
import { DateField } from '../inputs/DateField';
import { TimeField } from '../inputs/TimeField';
import { getTripEndISO, getTripStartISO } from '../../utils/itinerary';
import type { Attachment, OtherItem, OtherItemType, TripDestination } from '../../context/TripContext';
import styles from './TransportItemForm.module.css';
import formStyles from './StayItemForm.module.css';

interface OtherItemFormProps {
  destinations: TripDestination[];
  /** null = criando um novo item; preenchido = editando um item existente */
  initialItem: OtherItem | null;
  onSave: (item: OtherItem) => void;
  /** fecha sem salvar (ajustes-86, substitui a decisão do ajuste 56): item novo não é criado; edição volta ao cartão */
  onCancel: () => void;
  /** só passado quando initialItem existe (editando) */
  onRemove?: () => void;
}

const TYPE_OPTIONS: { value: OtherItemType; label: string }[] = OTHER_TYPES.map((t) => ({
  value: t,
  label: otherTypeLabel(t),
  icon: otherTypeIcon(t),
}));

interface FieldConfig {
  providerLabel: string | null;
  titleLabel: string;
  titlePlaceholder?: string;
  dateLabel: string;
  /** 'range' = vigência (início e fim, DateRangeField); 'single' = um dia (DateField, ajustes-86) */
  dateMode: 'range' | 'single';
  showTime: boolean;
  timeLabel?: string;
  showLocation: boolean;
  locationLabel?: string;
  referenceLabel: string | null;
  showEmergencyPhone: boolean;
}

const FIELD_CONFIG: Record<OtherItemType, FieldConfig> = {
  seguro: {
    providerLabel: 'Seguradora',
    titleLabel: 'Plano (opcional)',
    titlePlaceholder: 'Digite o nome do seguro',
    dateLabel: 'Vigência',
    dateMode: 'range',
    showTime: false,
    showLocation: false,
    referenceLabel: 'Nº da apólice',
    showEmergencyPhone: true,
  },
  passeio: {
    providerLabel: 'Agência / empresa (opcional)',
    titleLabel: 'Nome do passeio',
    titlePlaceholder: 'Digite o nome do passeio',
    dateLabel: 'Data',
    dateMode: 'single',
    showTime: true,
    timeLabel: 'Horário de saída',
    showLocation: true,
    locationLabel: 'Ponto de encontro',
    referenceLabel: 'Código da reserva (opcional)',
    showEmergencyPhone: false,
  },
  ingresso: {
    providerLabel: null,
    titleLabel: 'Evento ou atração',
    titlePlaceholder: 'Digite o nome do ingresso',
    dateLabel: 'Data',
    dateMode: 'single',
    showTime: true,
    timeLabel: 'Horário',
    showLocation: true,
    locationLabel: 'Local',
    referenceLabel: 'Código do ingresso (opcional)',
    showEmergencyPhone: false,
  },
};

export function OtherItemForm({ destinations, initialItem, onSave, onCancel, onRemove }: OtherItemFormProps) {
  const baseId = useId();
  const navigate = useNavigate();

  const [type, setType] = useState<OtherItemType | null>(initialItem?.type ?? null);
  const [destinationId, setDestinationId] = useState<string | null>(initialItem?.destinationId ?? null);
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [provider, setProvider] = useState(initialItem?.provider ?? '');
  const [referenceCode, setReferenceCode] = useState(initialItem?.referenceCode ?? '');
  const [startDate, setStartDate] = useState(initialItem?.startDate ?? null);
  const [endDate, setEndDate] = useState(initialItem?.endDate ?? null);
  const [time, setTime] = useState(initialItem?.time ?? '');
  const [location, setLocation] = useState(initialItem?.location ?? '');
  const [emergencyPhone, setEmergencyPhone] = useState(initialItem?.emergencyPhone ?? '');
  const [notes, setNotes] = useState(initialItem?.notes ?? '');
  const [costAmount, setCostAmount] = useState(initialItem?.costAmount ?? '');
  /*
    Moeda do custo (ajustes-101e, desfaz o "acompanha o Vale para" do ajustes-98): começa em BRL e
    só muda pelo select ou pelo arquivo lido, que traz a moeda do documento.
  */
  const [costCurrencyCode, setCostCurrencyCode] = useState(initialItem?.costCurrencyCode ?? 'BRL');

  const [attachments, setAttachments] = useState<Attachment[]>(initialItem?.attachments ?? []);
  const [datesKey, setDatesKey] = useState(0);
  const af = useAutofill();
  const tripRange = { startISO: getTripStartISO(destinations), endISO: getTripEndISO(destinations) };

  /** o arquivo mostrado no upload de cima (o mais recente); null = só o botão "Enviar arquivo" */
  const attachedFile = attachments.length > 0 ? attachments[attachments.length - 1] : null;

  /** só revoga a URL de arquivo enviado neste formulário — a do item salvo continua valendo se a pessoa cancelar */
  function discardAttachments() {
    const savedIds = new Set(initialItem?.attachments.map((a) => a.id) ?? []);
    attachments.filter((a) => !savedIds.has(a.id)).forEach((a) => URL.revokeObjectURL(a.url));
    setAttachments([]);
  }

  /**
   * Leitura simulada (ajustes-84): o arquivo vira o anexo do registro e preenche os
   * campos — com os dados do arquivo de exemplo, se for um deles e do tipo escolhido,
   * ou com o preenchimento de exemplo do tipo. Sempre preenche. Um upload só, como em
   * Transporte e Hospedagem (ajustes-93): enviar outro arquivo substitui o anterior.
   */
  function handleReadFile(file: File) {
    if (!type) return;
    discardAttachments();
    setAttachments([
      {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name,
        url: URL.createObjectURL(file),
        mimeType: file.type,
      },
    ]);
    const { fields } = readOtherFile(
      file,
      type,
      destinations.find((d) => d.id === destinationId),
      destinations,
    );
    af.read(() => {
      const keys: string[] = [];
      const set = <T,>(value: T | undefined, setter: (v: T) => void, key: string) => {
        if (value === undefined) return;
        setter(value);
        // só destaca (e só deixa de marcar como faltando) o que veio com valor (ajustes-108)
        if (typeof value !== 'string' || value.trim() !== '') keys.push(key);
      };
      set(fields.title, setTitle, 'title');
      set(fields.provider, setProvider, 'provider');
      set(fields.referenceCode, setReferenceCode, 'reference');
      set(fields.time, setTime, 'time');
      set(fields.location, setLocation, 'location');
      set(fields.emergencyPhone, setEmergencyPhone, 'emergency-phone');
      set(fields.costAmount, setCostAmount, 'cost-amount');
      set(fields.costCurrencyCode, setCostCurrencyCode, 'cost-currency');
      if (fields.startDate !== undefined) {
        setStartDate(fields.startDate);
        setEndDate(fields.endDate ?? null);
        setDatesKey((k) => k + 1);
        if (fields.startDate) keys.push('date');
      }
      if (fields.scope === 'viagem') setDestinationId(null);
      else if (fields.scope) {
        const scope = fields.scope;
        const match = destinations.find((d) => d.cityId === scope.cityId);
        if (match) setDestinationId(match.id);
      }
      return keys;
    }, otherFields(type).map((f) => f.key));
  }

  /**
   * O que o arquivo de cada tipo poderia preencher, na ordem da tela (ajustes-108). A vigência do
   * seguro (DateRangeField) e as observações ficam de fora: o arquivo não as marca como faltando.
   */
  function otherFields(t: OtherItemType | null): AutofillField[] {
    if (!t) return [];
    const c = FIELD_CONFIG[t];
    const list: Omit<AutofillField, 'id'>[] = [];
    if (c.providerLabel) list.push({ key: 'provider', label: c.providerLabel.replace(' (opcional)', ''), value: provider });
    list.push({ key: 'title', label: c.titleLabel.replace(' (opcional)', ''), value: title });
    if (c.dateMode === 'single') list.push({ key: 'date', label: c.dateLabel, value: startDate });
    if (c.showTime && c.timeLabel) list.push({ key: 'time', label: c.timeLabel, value: time });
    if (c.showLocation && c.locationLabel) list.push({ key: 'location', label: c.locationLabel, value: location });
    if (c.referenceLabel) list.push({ key: 'reference', label: c.referenceLabel.replace(' (opcional)', ''), value: referenceCode });
    if (c.showEmergencyPhone) list.push({ key: 'emergency-phone', label: 'Telefone da central 24h', value: emergencyPhone });
    list.push({ key: 'cost-amount', label: 'Custo', value: costAmount });
    return list.map((f) => ({ ...f, id: `${baseId}-${f.key}` }));
  }

  const scopeOptions = [
    { value: 'viagem', label: 'Viagem toda' },
    ...destinations.map((d) => ({ value: d.id, label: d.city })),
  ];

  /**
   * Auto-preenche "Vale para" e as datas só na primeira escolha de tipo de
   * um registro NOVO (initialItem null) — depois disso a pessoa tem
   * controle total, nunca mais mexe sozinho (mesmo em troca de tipo
   * seguinte ou ao editar um item já salvo).
   */
  function handleTypeChange(newType: OtherItemType) {
    const isFirstChoice = type === null && !initialItem;
    setType(newType);
    if (!isFirstChoice) return;

    let effectiveDestinationId = destinationId;
    if ((newType === 'passeio' || newType === 'ingresso') && destinations.length === 1) {
      effectiveDestinationId = destinations[0].id;
      setDestinationId(effectiveDestinationId);
    }

    if (newType === 'seguro') {
      if (effectiveDestinationId) {
        const d = destinations.find((x) => x.id === effectiveDestinationId);
        setStartDate(d?.dateStart ?? null);
        setEndDate(d?.dateEnd ?? null);
      } else if (destinations.length > 0) {
        setStartDate(destinations[0].dateStart);
        setEndDate(destinations[destinations.length - 1].dateEnd);
      }
    }
  }

  function handleSave() {
    if (!type) return;
    const id = initialItem?.id ?? `other-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    onSave({
      id,
      type,
      destinationId,
      title,
      provider,
      referenceCode,
      startDate,
      endDate,
      time,
      location,
      emergencyPhone,
      notes,
      costAmount,
      costCurrencyCode,
      attachments,
    });
  }

  const cfg = type ? FIELD_CONFIG[type] : null;
  const missingFields = af.pending(otherFields(type));
  const ms = (key: string) => missingFields.some((f) => f.key === key);

  return (
    <div className={styles.form}>
      <OptionChipGroup legend="O que é esse registro?" options={TYPE_OPTIONS} value={type} onChange={handleTypeChange} />

      {type === 'seguro' && (
        <p className={styles.hint}>
          Tem seguro anual ou do cartão de crédito? Guarde em{' '}
          <button type="button" className={styles.inlineLink} onClick={() => navigate('/documentos')}>
            Meus documentos
          </button>
          , assim ele vale pra todas as suas viagens.
        </p>
      )}

      {type && (
        <VoucherUpload
          fileName={attachedFile?.fileName ?? null}
          reading={af.reading}
          filled={af.filled}
          unread={af.unread}
          missingFields={missingFields}
          onFileSelected={handleReadFile}
          onRemove={discardAttachments}
          fileNoun="arquivo"
          hint="Tem o ingresso, o voucher ou a apólice? Envie pra preencher os campos."
          buttonLabel="Enviar arquivo"
        />
      )}

      {/* campos desabilitados enquanto "lê" o arquivo (ajustes-84); display: contents mantém o gap do formulário */}
      <fieldset disabled={af.reading} className="contents">
      {type && cfg && (
        <>
          <OptionChipGroup
            legend="Vale para"
            options={scopeOptions}
            value={destinationId ?? 'viagem'}
            onChange={(v) => setDestinationId(v === 'viagem' ? null : v)}
          />

          {cfg.providerLabel && (
            <TextField
              id={`${baseId}-provider`}
              highlight={af.hl('provider')}
              missing={ms('provider')}
              label={cfg.providerLabel}
              value={provider}
              onChange={setProvider}
              autoComplete="off"
            />
          )}

          <TextField
            id={`${baseId}-title`}
            highlight={af.hl('title')}
            missing={ms('title')}
            label={cfg.titleLabel}
            placeholder={cfg.titlePlaceholder}
            value={title}
            onChange={setTitle}
            autoComplete="off"
          />

          {cfg.dateMode === 'range' ? (
            <DateRangeField
              key={`${type ?? 'none'}-${datesKey}`}
              label={cfg.dateLabel}
              required={false}
              startISO={startDate}
              endISO={endDate}
              onChange={(start, end) => {
                setStartDate(start);
                setEndDate(end);
              }}
            />
          ) : (
            // passeio e ingresso: um dia só, com hora ao lado (ajustes-86)
            <div className={styles.dateTimeRow}>
              <DateField
                id={`${baseId}-date`}
                highlight={af.hl('date')}
                missing={ms('date')}
                label={cfg.dateLabel}
                valueISO={startDate}
                onChange={(iso) => {
                  setStartDate(iso);
                  setEndDate(null);
                }}
                tripRange={tripRange}
              />
              {cfg.showTime && (
                <TimeField
                  id={`${baseId}-time`}
                  highlight={af.hl('time')}
                  missing={ms('time')}
                  label={cfg.timeLabel as string}
                  value={time}
                  onChange={setTime}
                />
              )}
            </div>
          )}

          {cfg.showLocation && (
            <TextField
              id={`${baseId}-location`}
              highlight={af.hl('location')}
              missing={ms('location')}
              label={cfg.locationLabel as string}
              value={location}
              onChange={setLocation}
              autoComplete="off"
            />
          )}

          {cfg.referenceLabel && (
            <TextField
              id={`${baseId}-reference`}
              highlight={af.hl('reference')}
              missing={ms('reference')}
              label={cfg.referenceLabel}
              value={referenceCode}
              onChange={setReferenceCode}
              autoComplete="off"
            />
          )}

          {cfg.showEmergencyPhone && (
            <TextField
              id={`${baseId}-emergency-phone`}
              highlight={af.hl('emergency-phone')}
              missing={ms('emergency-phone')}
              label="Telefone da central 24h"
              placeholder="Digite o telefone"
              inputMode="tel"
              value={emergencyPhone}
              onChange={setEmergencyPhone}
              autoComplete="off"
            />
          )}

          <TextField
            id={`${baseId}-notes`}
            highlight={af.hl('notes')}
            label="Observações (opcional)"
            placeholder="Digite uma observação"
            value={notes}
            onChange={setNotes}
            autoComplete="off"
          />

          {/* aviso do custo fora da linha Custo + Moeda, pra não desalinhar as duas caixas (ajustes-108) */}
          <div className="flex flex-col gap-(--space-label)">
            <div className={styles.costRow}>
              <TextField
                id={`${baseId}-cost-amount`}
                highlight={af.hl('cost-amount')}
                label="Custo (opcional)"
                placeholder="Digite o valor"
                value={costAmount}
                onChange={setCostAmount}
                autoComplete="off"
                missing={ms('cost-amount') && MISSING_COST_TEXT}
                missingHintOutside
              />
              <CurrencySelect
                id={`${baseId}-cost-currency`}
                label="Moeda do custo"
                value={costCurrencyCode}
                onChange={setCostCurrencyCode}
                highlight={af.hl('cost-currency')}
              />
            </div>
            <MissingHint fieldId={`${baseId}-cost-amount`} missing={ms('cost-amount') && MISSING_COST_TEXT} />
          </div>
        </>
      )}
      </fieldset>

      <div className={styles.actions}>
        <Button fullWidth disabled={!type} onClick={handleSave}>
          Salvar registro
        </Button>
        <Button variant="secondary" fullWidth onClick={onCancel}>
          Cancelar
        </Button>
        {onRemove && (
          <div className={styles.secondaryActions}>
            <button
              type="button"
              className={`${styles.textButton} ${styles.removeButton} ${formStyles.removeOnly}`}
              onClick={onRemove}
            >
              Remover registro
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
