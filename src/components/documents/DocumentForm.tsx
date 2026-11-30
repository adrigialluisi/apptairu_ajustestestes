import { TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { OptionChipGroup } from '../quiz/OptionChipGroup';
import { Button } from '../shell/Button';
import { TextField } from '../inputs/TextField';
import { ReadStatus } from '../central/VoucherUpload';
import { DocumentFilePicker, DocumentThumbs } from './DocumentFiles';
import { readDocumentFile } from '../../data/mockVouchers';
import { useAutofill, type AutofillField } from '../../hooks/useAutofill';
import { DateField } from '../inputs/DateField';
import { displayToISO, formatISOToDisplay } from '../../utils/dateMask';
import {
  DOC_TYPES,
  docTypeIcon,
  docTypeShort,
  expiryStatus,
  expiryStatusLabel,
} from '../../utils/documentSummary';
import type { PersonalDocType, PersonalDocument, ReminderLead } from '../../context/DocumentsContext';
import type { Attachment } from '../../context/TripContext';
import { Icon } from '../shell/Icon';
import styles from '../central/TransportItemForm.module.css';
import formStyles from '../central/StayItemForm.module.css';
import ownStyles from './DocumentForm.module.css';

interface DocumentFormProps {
  initialDoc: PersonalDocument | null;
  tripEndISO: string | null;
  onSave: (doc: PersonalDocument) => void;
  /** só passado quando initialDoc existe (editando) */
  onRemove?: () => void;
}

const TYPE_OPTIONS: { value: PersonalDocType; label: string }[] = DOC_TYPES.map((t) => ({
  value: t,
  label: docTypeShort(t),
  icon: docTypeIcon(t),
}));

const REMINDER_OPTIONS: { value: ReminderLead; label: string }[] = [
  { value: '6m', label: '6 meses antes' },
  { value: '3m', label: '3 meses antes' },
  { value: '1m', label: '1 mês antes' },
  { value: 'off', label: 'Não avisar' },
];

const VISA_ENTRY_OPTIONS: { value: 'unica' | 'multipla'; label: string }[] = [
  { value: 'unica', label: 'Única' },
  { value: 'multipla', label: 'Múltiplas' },
];

interface DocFieldConfig {
  /** rótulo do campo de nome — todos os tipos têm (ajustes-82), opcional, no lugar do antigo "De quem é" */
  fullNameLabel: string;
  /** seguro anual: seguradora vem antes do plano e da apólice */
  issuerFirst?: boolean;
  showTitle: boolean;
  titleLabel?: string;
  titlePlaceholder?: string;
  showNumber: boolean;
  numberLabel?: string;
  numberAutoCapitalize?: boolean;
  showIssuer: boolean;
  issuerLabel?: string;
  issuerPlaceholder?: string;
  dateMode: 'both' | 'issue-only' | 'vaccine';
  issueLabel?: string;
  expiryLabel?: string;
  showVisaDetails?: boolean;
  showDose?: boolean;
  showEmergencyPhone?: boolean;
  hint: string;
}

const RG_CNH_HINT = 'Envie foto da frente e do verso.';
const PASSPORT_HINT = 'Envie a página com sua foto e seus dados.';
const GENERIC_HINT = 'Envie uma foto ou PDF do documento.';
const INSURANCE_HINT = 'Envie a apólice ou o bilhete do seguro (opcional).';

const FIELD_CONFIG: Record<PersonalDocType, DocFieldConfig> = {
  passaporte: {
    fullNameLabel: 'Nome completo (como está no passaporte)',
    showTitle: false,
    showNumber: true,
    numberLabel: 'Número do passaporte',
    numberAutoCapitalize: true,
    showIssuer: true,
    issuerLabel: 'País emissor',
    dateMode: 'both',
    hint: PASSPORT_HINT,
  },
  rg: {
    fullNameLabel: 'Nome completo (como está no documento)',
    showTitle: false,
    showNumber: true,
    numberLabel: 'Número do RG',
    showIssuer: true,
    issuerLabel: 'Órgão emissor / UF',
    issuerPlaceholder: 'Digite o órgão emissor',
    dateMode: 'issue-only',
    hint: RG_CNH_HINT,
  },
  cnh: {
    fullNameLabel: 'Nome completo (como está no documento)',
    showTitle: false,
    showNumber: true,
    numberLabel: 'Nº de registro da CNH',
    showIssuer: true,
    issuerLabel: 'UF',
    issuerPlaceholder: 'Digite o estado',
    dateMode: 'both',
    hint: RG_CNH_HINT,
  },
  pid: {
    fullNameLabel: 'Nome completo (como está no documento)',
    showTitle: false,
    showNumber: true,
    numberLabel: 'Número (opcional)',
    showIssuer: true,
    issuerLabel: 'País emissor',
    dateMode: 'both',
    hint: GENERIC_HINT,
  },
  visto: {
    fullNameLabel: 'Nome completo (como está no visto)',
    showTitle: true,
    titleLabel: 'Qual visto (opcional)',
    titlePlaceholder: 'Digite o nome do documento',
    showNumber: true,
    numberLabel: 'Número do visto (opcional)',
    showIssuer: true,
    issuerLabel: 'País do visto',
    issuerPlaceholder: 'Digite o país',
    dateMode: 'both',
    showVisaDetails: true,
    hint: GENERIC_HINT,
  },
  vacina: {
    fullNameLabel: 'Nome de quem tomou a vacina',
    showTitle: true,
    titleLabel: 'Qual vacina (opcional)',
    titlePlaceholder: 'Digite o nome do documento',
    showNumber: false,
    showIssuer: false,
    dateMode: 'vaccine',
    showDose: true,
    hint: GENERIC_HINT,
  },
  'seguro-anual': {
    fullNameLabel: 'Nome do titular do seguro',
    issuerFirst: true,
    showTitle: true,
    titleLabel: 'Plano ou cartão (opcional)',
    titlePlaceholder: 'Digite o nome do documento',
    showNumber: true,
    numberLabel: 'Nº da apólice (opcional)',
    showIssuer: true,
    issuerLabel: 'Seguradora',
    dateMode: 'both',
    issueLabel: 'Início da vigência',
    expiryLabel: 'Fim da vigência',
    showEmergencyPhone: true,
    hint: INSURANCE_HINT,
  },
  outro: {
    fullNameLabel: 'Nome completo',
    showTitle: true,
    titleLabel: 'Nome do documento',
    titlePlaceholder: 'Digite o nome do documento',
    showNumber: true,
    numberLabel: 'Número (opcional)',
    showIssuer: true,
    issuerLabel: 'Emitido por (opcional)',
    dateMode: 'both',
    hint: GENERIC_HINT,
  },
};

export function DocumentForm({
  initialDoc,
  tripEndISO,
  onSave,
  onRemove,
}: DocumentFormProps) {
  const baseId = useId();

  const [type, setType] = useState<PersonalDocType | null>(initialDoc?.type ?? null);
  const [title, setTitle] = useState(initialDoc?.title ?? '');
  const [number, setNumber] = useState(initialDoc?.number ?? '');
  const [issuer, setIssuer] = useState(initialDoc?.issuer ?? '');
  const [issueDate, setIssueDate] = useState(initialDoc?.issueDate ?? '');
  const [expiryDate, setExpiryDate] = useState(initialDoc?.expiryDate ?? '');
  const [attachments, setAttachments] = useState<Attachment[]>(initialDoc?.attachments ?? []);
  const [fullName, setFullName] = useState(initialDoc?.fullName ?? '');
  const [visaEntries, setVisaEntries] = useState<PersonalDocument['visaEntries']>(initialDoc?.visaEntries ?? '');
  const [maxStayDays, setMaxStayDays] = useState(initialDoc?.maxStayDays ?? '');
  const [vaccineDose, setVaccineDose] = useState(initialDoc?.vaccineDose ?? '');
  const [emergencyPhone, setEmergencyPhone] = useState(initialDoc?.emergencyPhone ?? '');
  const [remindBefore, setRemindBefore] = useState<ReminderLead>(initialDoc?.remindBefore ?? '6m');
  const af = useAutofill();

  /**
   * Arquivos novos (ajustes-84): entram nos anexos e o último é "lido" (simulado) —
   * dados do arquivo de exemplo, se for um deles e do tipo escolhido, ou o exemplo do
   * tipo. Sempre preenche; só destaca o que veio com valor.
   */
  function handleFiles(files: File[]) {
    if (!type) return;
    setAttachments((prev) => [
      ...prev,
      ...files.map((file) => ({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name,
        url: URL.createObjectURL(file),
        mimeType: file.type,
      })),
    ]);
    const { fields } = readDocumentFile(files[files.length - 1], type);
    af.read(() => {
      const keys: string[] = [];
      const set = <T,>(value: T | undefined, setter: (v: T) => void, key: string) => {
        if (value === undefined) return;
        setter(value);
        if (value !== '') keys.push(key);
      };
      set(fields.title, setTitle, 'title');
      set(fields.fullName, setFullName, 'full-name');
      set(fields.number, setNumber, 'number');
      set(fields.issuer, setIssuer, 'issuer');
      set(fields.issueDate, setIssueDate, 'issue-date');
      set(fields.expiryDate, setExpiryDate, 'expiry-date');
      set(fields.visaEntries, setVisaEntries, 'visa-entries');
      set(fields.maxStayDays, setMaxStayDays, 'max-stay');
      set(fields.vaccineDose, setVaccineDose, 'dose');
      set(fields.emergencyPhone, setEmergencyPhone, 'emergency-phone');
      return keys;
    }, docFields(type).map((f) => f.key));
  }

  /**
   * O que o arquivo de cada tipo poderia preencher, na ordem da tela (ajustes-108). A validade da
   * vacina fica de fora: só existe se o certificado tiver uma.
   */
  function docFields(t: PersonalDocType | null): AutofillField[] {
    if (!t) return [];
    const c = FIELD_CONFIG[t];
    const short = (label: string) => label.replace(/ \(.*\)$/, '');
    const list: Omit<AutofillField, 'id'>[] = [{ key: 'full-name', label: 'Nome', value: fullName }];
    const issuerItem = { key: 'issuer', label: short(c.issuerLabel ?? 'Emissor'), value: issuer };
    if (c.showIssuer && c.issuerFirst) list.push(issuerItem);
    if (c.showTitle) list.push({ key: 'title', label: short(c.titleLabel ?? 'Nome do documento'), value: title });
    if (c.showNumber) list.push({ key: 'number', label: short(c.numberLabel ?? 'Número'), value: number });
    if (c.showIssuer && !c.issuerFirst) list.push(issuerItem);
    if (c.showVisaDetails) list.push({ key: 'max-stay', label: 'Permanência máxima', value: maxStayDays });
    if (c.showDose) list.push({ key: 'dose', label: 'Dose', value: vaccineDose });
    if (c.dateMode === 'vaccine') list.push({ key: 'issue-date', label: 'Data da vacina', value: issueDate });
    if (c.dateMode === 'issue-only') list.push({ key: 'issue-date', label: 'Emissão', value: issueDate });
    if (c.dateMode === 'both') {
      list.push({ key: 'issue-date', label: c.issueLabel ?? 'Emissão', value: issueDate });
      list.push({ key: 'expiry-date', label: c.expiryLabel ?? 'Validade', value: expiryDate });
    }
    if (c.showEmergencyPhone) list.push({ key: 'emergency-phone', label: 'Telefone da central 24h', value: emergencyPhone });
    return list.map((f) => ({ ...f, id: `${baseId}-${f.key}` }));
  }

  function removeAttachment(att: Attachment) {
    URL.revokeObjectURL(att.url);
    setAttachments((prev) => prev.filter((a) => a.id !== att.id));
  }

  function handleTypeChange(newType: PersonalDocType) {
    setType(newType);
    if ((newType === 'passaporte' || newType === 'pid') && issuer.trim() === '') {
      setIssuer('Brasil');
    }
  }

  function handleSave() {
    if (!type) return;
    const id = initialDoc?.id ?? `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    onSave(
      {
        id,
        type,
        title,
        number,
        issuer,
        issueDate,
        expiryDate,
        attachments,
        fullName,
        visaEntries,
        maxStayDays,
        vaccineDose,
        emergencyPhone,
        remindBefore,
      },
    );
  }

  const cfg = type ? FIELD_CONFIG[type] : null;
  const missingFields = af.pending(docFields(type));
  const ms = (key: string) => missingFields.some((f) => f.key === key);
  // documento pessoal exige a imagem (ajustes-84); seguro anual e "outro" continuam opcionais
  const photoRequired = type !== null && type !== 'seguro-anual' && type !== 'outro';
  const missingPhoto = photoRequired && attachments.length === 0;

  /** Documentos guardam "dd/mm/aaaa"; o DateField trabalha em ISO (ajustes-86). Sem tripRange: documento não é da viagem */
  const toDisplay = (iso: string | null) => (iso ? formatISOToDisplay(iso) : '');

  const previewStatus = expiryStatus({ expiryDate, remindBefore } as PersonalDocument, tripEndISO);
  const previewLabel = expiryStatusLabel(previewStatus);
  const previewIsAlert = previewStatus.kind === 'expired' || previewStatus.kind === 'before-trip-end';

  /** "Me avisar" só faz sentido com validade: tipos com as duas datas, ou vacina com "Válida até" preenchida. */
  const showReminder = cfg
    ? cfg.dateMode === 'both' || (cfg.dateMode === 'vaccine' && expiryDate.trim() !== '')
    : false;

  const issuerField = cfg?.showIssuer && (
    <TextField
      id={`${baseId}-issuer`}
      highlight={af.hl('issuer')}
      missing={ms('issuer')}
      label={cfg.issuerLabel as string}
      placeholder={cfg.issuerPlaceholder}
      value={issuer}
      onChange={setIssuer}
      autoComplete="off"
    />
  );

  return (
    <div className={styles.form}>
      <OptionChipGroup legend="Qual documento?" options={TYPE_OPTIONS} value={type} onChange={handleTypeChange} />

      {/* 1º bloco depois do tipo: a foto ou o arquivo do documento (ajustes-84) */}
      {type && cfg && (
        <div className="flex flex-col gap-(--space-label)">
          <p className="m-0 text-sm font-medium text-foreground">
            Foto ou arquivo do documento{photoRequired && <span className="visually-hidden"> (obrigatório)</span>}
          </p>
          <p className={ownStyles.holderHint}>{cfg.hint}</p>
          <div className="mt-1 flex flex-col gap-3">
            <DocumentFilePicker onFiles={handleFiles} disabled={af.reading} />
            <DocumentThumbs attachments={attachments} docLabel={docTypeShort(type)} onRemove={removeAttachment} />
            <ReadStatus reading={af.reading} filled={af.filled} unread={af.unread} missingFields={missingFields} />
          </div>
        </div>
      )}

      {/* campos desabilitados enquanto "lê" o arquivo; display: contents mantém o gap do formulário */}
      <fieldset disabled={af.reading} className="contents">
      {type && cfg && (
        <>
          {/* nome em todos os tipos, opcional (sem "(opcional)" no rótulo pra não alongar) — ajustes-82 */}
          <TextField
            id={`${baseId}-full-name`}
            highlight={af.hl('full-name')}
            missing={ms('full-name')}
            label={cfg.fullNameLabel}
            placeholder="Digite como está no documento"
            value={fullName}
            onChange={setFullName}
            autoComplete="off"
            autoCapitalize="characters"
          />

          {cfg.issuerFirst && issuerField}

          {cfg.showTitle && (
            <TextField
              id={`${baseId}-title`}
              highlight={af.hl('title')}
              missing={ms('title')}
              label={cfg.titleLabel as string}
              placeholder={cfg.titlePlaceholder}
              value={title}
              onChange={setTitle}
              autoComplete="off"
            />
          )}

          {cfg.showNumber && (
            <TextField
              id={`${baseId}-number`}
              highlight={af.hl('number')}
              missing={ms('number')}
              label={cfg.numberLabel as string}
              value={number}
              onChange={setNumber}
              autoComplete="off"
              autoCapitalize={cfg.numberAutoCapitalize ? 'characters' : undefined}
            />
          )}

          {!cfg.issuerFirst && issuerField}

          {cfg.showVisaDetails && (
            <>
              <OptionChipGroup
                legend="Entradas (opcional)"
                options={VISA_ENTRY_OPTIONS}
                value={visaEntries || null}
                // tocar de novo na opção marcada desmarca (campo é opcional)
                onChange={(v) => setVisaEntries((prev) => (prev === v ? '' : v))}
              />
              <TextField
                id={`${baseId}-max-stay`}
                highlight={af.hl('max-stay')}
                missing={ms('max-stay')}
                label="Permanência máxima (opcional)"
                placeholder="Digite o nº de dias"
                inputMode="numeric"
                value={maxStayDays}
                onChange={(v) => setMaxStayDays(v.replace(/\D/g, '').slice(0, 4))}
                autoComplete="off"
                rightElement={
                  <span className={ownStyles.suffix} aria-hidden="true">
                    dias
                  </span>
                }
              />
            </>
          )}

          {cfg.showDose && (
            <TextField
              id={`${baseId}-dose`}
              highlight={af.hl('dose')}
              missing={ms('dose')}
              label="Dose (opcional)"
              placeholder="Digite a dose"
              value={vaccineDose}
              onChange={setVaccineDose}
              autoComplete="off"
            />
          )}

          {cfg.dateMode === 'vaccine' && (
            <div className={ownStyles.holderField}>
              <div className={ownStyles.dateStack}>
                <DateField
                  id={`${baseId}-issue-date`}
                  highlight={af.hl('issue-date')}
                  missing={ms('issue-date')}
                  label="Data da vacina"
                  valueISO={displayToISO(issueDate)}
                  onChange={(iso) => setIssueDate(toDisplay(iso))}
                />
                <DateField
                  id={`${baseId}-expiry-date`}
                  highlight={af.hl('expiry-date')}
                  missing={ms('expiry-date')}
                  label="Válida até (opcional)"
                  valueISO={displayToISO(expiryDate)}
                  onChange={(iso) => setExpiryDate(toDisplay(iso))}
                />
              </div>
              <p className={ownStyles.holderHint}>Preencha a validade só se o certificado tiver uma.</p>
            </div>
          )}

          {cfg.dateMode === 'issue-only' && (
            <DateField
              id={`${baseId}-issue-date`}
              highlight={af.hl('issue-date')}
              missing={ms('issue-date')}
              label="Emissão"
              valueISO={displayToISO(issueDate)}
              onChange={(iso) => setIssueDate(toDisplay(iso))}
            />
          )}

          {cfg.dateMode === 'both' && (
            <div className={ownStyles.dateStack}>
              <DateField
                id={`${baseId}-issue-date`}
                highlight={af.hl('issue-date')}
                missing={ms('issue-date')}
                label={cfg.issueLabel ?? 'Emissão'}
                valueISO={displayToISO(issueDate)}
                onChange={(iso) => setIssueDate(toDisplay(iso))}
              />
              <DateField
                id={`${baseId}-expiry-date`}
                highlight={af.hl('expiry-date')}
                missing={ms('expiry-date')}
                label={cfg.expiryLabel ?? 'Validade'}
                valueISO={displayToISO(expiryDate)}
                onChange={(iso) => setExpiryDate(toDisplay(iso))}
              />
            </div>
          )}

          {cfg.showEmergencyPhone && (
            <TextField
              id={`${baseId}-emergency-phone`}
              highlight={af.hl('emergency-phone')}
              missing={ms('emergency-phone')}
              label="Telefone da central 24h (opcional)"
              placeholder="Digite o telefone"
              inputMode="tel"
              value={emergencyPhone}
              onChange={setEmergencyPhone}
              autoComplete="off"
            />
          )}

          {showReminder && (
            <div className={ownStyles.holderField}>
              <OptionChipGroup
                legend="Me avisar antes do vencimento"
                options={REMINDER_OPTIONS}
                value={remindBefore}
                onChange={setRemindBefore}
              />
              <p className={ownStyles.holderHint}>O aviso aparece na tela Início.</p>
            </div>
          )}

          {previewLabel && (
            <Badge variant={previewIsAlert ? 'alert' : 'neutral'}>
              <Icon icon={TriangleAlert} /> {previewLabel}
            </Badge>
          )}
        </>
      )}

      </fieldset>

      <div className={styles.actions}>
        <Button
          fullWidth
          disabled={!type || missingPhoto || af.reading}
          onClick={handleSave}
          aria-describedby={missingPhoto ? `${baseId}-photo-hint` : undefined}
        >
          Salvar documento
        </Button>
        {missingPhoto && (
          <p id={`${baseId}-photo-hint`} className={ownStyles.holderHint}>
            Envie a foto do documento pra salvar.
          </p>
        )}
        {onRemove && (
          <div className={styles.secondaryActions}>
            <button
              type="button"
              className={`${styles.textButton} ${styles.removeButton} ${formStyles.removeOnly}`}
              onClick={onRemove}
            >
              Remover documento
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
