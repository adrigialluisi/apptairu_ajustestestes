import { CircleDashed } from 'lucide-react';
import { Icon } from '../shell/Icon';

/** frase padrão do campo que o arquivo não preencheu (ajustes-108) */
export const MISSING_TEXT = 'Não encontramos no arquivo. Preencha aqui.';
/** custo/valor: o arquivo não traz quanto a pessoa pagou */
export const MISSING_COST_TEXT = 'O arquivo não traz o valor. Digite quanto você pagou.';

/**
 * Caixa do campo que o arquivo não preencheu (ajustes-108): borda 1,5px tracejada --warning
 * (5.89:1 no branco) e fundo branco — não é erro, não bloqueia salvar. Vai DEPOIS do highlight
 * nas classes da caixa, pra ganhar dele; o erro, quando há, não chega a usar esta classe.
 */
export const missingBoxClass = 'border-[1.5px] border-dashed border-warning bg-background';

/** `missing` dos campos: true = frase padrão; string = frase própria (custo) */
export type MissingProp = boolean | string | undefined;

export function missingText(missing: MissingProp): string | null {
  if (!missing) return null;
  return typeof missing === 'string' ? missing : MISSING_TEXT;
}

/** id do aviso de um campo, pro aria-describedby */
export const missingHintId = (fieldId: string) => `${fieldId}-missing`;

/** junta ids de aria-describedby, ignorando os vazios */
export function describedBy(...ids: (string | null | undefined | false)[]): string | undefined {
  const list = ids.filter(Boolean);
  return list.length > 0 ? list.join(' ') : undefined;
}

interface MissingHintProps {
  /** id do campo (o aviso fica em `${id}-missing`) */
  fieldId: string;
  missing: MissingProp;
}

/** Texto 13px --warning com ícone, abaixo do campo — a marca não depende só da cor. */
export function MissingHint({ fieldId, missing }: MissingHintProps) {
  const text = missingText(missing);
  if (!text) return null;
  return (
    <p
      id={missingHintId(fieldId)}
      className="m-0 flex items-start gap-1 text-(length:--text-sm) font-medium text-warning"
    >
      <Icon icon={CircleDashed} /> {text}
    </p>
  );
}
