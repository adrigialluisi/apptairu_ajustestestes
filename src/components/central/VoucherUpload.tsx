import { Check, CircleAlert, LoaderCircle, Paperclip, ScanText } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '../shell/Button';
import { UploadIcon, ReplaceIcon, TrashIcon } from '../shell/Icons';
import { Icon } from '../shell/Icon';
import styles from './VoucherUpload.module.css';

interface ReadStatusProps {
  /** "Lendo o documento…" (leitura simulada em andamento) */
  reading: boolean;
  /** leitura terminou e preencheu os campos */
  filled: boolean;
  /** texto da faixa verde (a nota de Custos diz "da nota", ajustes-90) */
  filledMessage?: string;
  /** leitura terminou sem preencher nada (ajustes-108): faixa âmbar no lugar da verde */
  unread?: boolean;
  /** campos que o arquivo não preencheu e continuam vazios, na ordem da tela (ajustes-108) */
  missingFields?: { id: string; label: string }[];
}

const DEFAULT_FILLED_MESSAGE = 'Preenchemos os campos com o que lemos do arquivo. Confira antes de salvar.';
const UNREAD_MESSAGE = 'Não conseguimos ler este arquivo. Preencha os campos abaixo.';

/** leva o foco ao campo que faltou, centralizado na tela */
function goToField(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'center' });
}

/** "Faltou: Custo, Localizador." — cada nome leva ao campo (ajustes-108) */
function MissingLine({ fields }: { fields: { id: string; label: string }[] }) {
  return (
    <span className="mt-1 block">
      Faltou:{' '}
      {fields.map((f, i) => (
        <span key={f.id}>
          <button
            type="button"
            // sem preflight: o <button> herdaria fonte e fundo do navegador
            className="inline cursor-pointer border-0 bg-transparent p-0 py-1 font-[inherit] text-[length:inherit] font-semibold text-foreground underline underline-offset-2"
            onClick={() => goToField(f.id)}
          >
            {f.label}
          </button>
          {i < fields.length - 1 ? ', ' : '.'}
        </span>
      ))}
    </span>
  );
}

/**
 * Feedback da leitura simulada (docs/ajustes-84-...md, seção 1), igual em todo
 * formulário: "Lendo o documento…" com spinner (sem spinner com movimento
 * reduzido) e, depois, a faixa "Preenchemos os campos…". A região é sempre
 * montada com aria-live, pra o leitor de tela anunciar as duas mensagens.
 */
export function ReadStatus({
  reading,
  filled,
  filledMessage = DEFAULT_FILLED_MESSAGE,
  unread = false,
  missingFields = [],
}: ReadStatusProps) {
  return (
    <div aria-live="polite" className="w-full empty:hidden">
      {reading && (
        <p className="m-0 flex items-center gap-2 text-(length:--text-sm) font-medium text-foreground">
          <Icon icon={ScanText} />
          Lendo o documento…
          <LoaderCircle className="size-4 animate-spin motion-reduce:hidden" aria-hidden="true" />
        </p>
      )}
      {filled && !reading && (
        // mesma mensagem pra arquivo reconhecido e preenchimento de exemplo (o moderador sabe pelo roteiro)
        <Alert className="border-solid border-success/40 bg-success-soft">
          <Check className="text-success" aria-hidden="true" />
          <AlertDescription className="text-(length:--text-sm) text-foreground">
            {filledMessage}
            {missingFields.length > 0 && <MissingLine fields={missingFields} />}
          </AlertDescription>
        </Alert>
      )}
      {/* nada lido (ajustes-108): aviso, não erro — --warning no ícone, texto stone-900 no branco */}
      {unread && !filled && !reading && (
        <Alert className="border-solid border-warning/50 bg-card">
          <CircleAlert className="text-warning" aria-hidden="true" />
          <AlertDescription className="text-(length:--text-sm) text-foreground">
            {UNREAD_MESSAGE}
            {missingFields.length > 0 && <MissingLine fields={missingFields} />}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

interface VoucherUploadProps {
  /** arquivo enviado; null = mostra só o botão de enviar (em Outros, é o anexo mais recente do registro) */
  fileName: string | null;
  reading: boolean;
  filled: boolean;
  onFileSelected: (file: File) => void;
  onRemove?: () => void;
  hint?: string;
  buttonLabel?: string;
  filledMessage?: string;
  /** "Substituir voucher" / "Excluir voucher" → "… nota" (ajustes-90) */
  fileNoun?: string;
  /** tipos aceitos (a nota é foto; o voucher também pode ser PDF) */
  accept?: string;
  /** ajustes-108, ver ReadStatus */
  unread?: boolean;
  missingFields?: { id: string; label: string }[];
  /** só o botão, em largura cheia, sem a frase ao lado (topo da aba Transporte, ajustes-116) */
  fullWidthButton?: boolean;
}

export function VoucherUpload({
  fileName,
  reading,
  filled,
  onFileSelected,
  onRemove,
  hint = 'Tem um voucher? Envie pra preencher os campos automaticamente.',
  buttonLabel = 'Enviar voucher',
  filledMessage,
  fileNoun = 'voucher',
  accept = 'application/pdf,image/*',
  unread,
  missingFields,
  fullWidthButton = false,
}: VoucherUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onFileSelected(file);
  }

  return (
    <div className={styles.voucherUpload}>
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        className={styles.hiddenFileInput}
        onChange={handleChange}
      />
      {!fileName && fullWidthButton && (
        <Button variant="secondary" fullWidth disabled={reading} onClick={() => fileInputRef.current?.click()}>
          <UploadIcon />
          {buttonLabel}
        </Button>
      )}
      {!fileName && !fullWidthButton && (
        <div className={styles.voucherUploadRow}>
          <span className={styles.voucherHint}>{hint}</span>
          <Button variant="secondary" disabled={reading} onClick={() => fileInputRef.current?.click()}>
            <UploadIcon />
            {buttonLabel}
          </Button>
        </div>
      )}

      {fileName && (
        <div className={styles.voucherAttached}>
          <span className={styles.voucherFileIcon} aria-hidden="true"><Icon icon={Paperclip} /></span>
          <span className={styles.voucherFileName} title={fileName}>
            {fileName}
          </span>
          <div className={styles.voucherFileActions}>
            <button
              type="button"
              className={styles.voucherIconButton}
              onClick={() => fileInputRef.current?.click()}
              aria-label={`Substituir ${fileNoun}`}
              title={`Substituir ${fileNoun}`}
            >
              <ReplaceIcon />
            </button>
            {onRemove && (
              <button
                type="button"
                className={`${styles.voucherIconButton} ${styles.voucherIconButtonDanger}`}
                onClick={onRemove}
                aria-label={`Excluir ${fileNoun}`}
                title={`Excluir ${fileNoun}`}
              >
                <TrashIcon />
              </button>
            )}
          </div>
        </div>
      )}

      <ReadStatus
        reading={reading}
        filled={filled}
        filledMessage={filledMessage}
        unread={unread}
        missingFields={missingFields}
      />
    </div>
  );
}
