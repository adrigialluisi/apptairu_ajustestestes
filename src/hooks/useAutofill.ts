import { useEffect, useRef, useState } from 'react';

/** quanto dura o "Lendo o documento…" (leitura simulada, ajustes-84) */
const READ_MS = 1200;
/** quanto tempo os campos preenchidos ficam destacados */
const HIGHLIGHT_MS = 3000;

const EMPTY: ReadonlySet<string> = new Set();

/** um campo que a leitura poderia preencher, na ordem em que aparece na tela (ajustes-108) */
export interface AutofillField {
  /** a mesma chave do `hl`/`miss` (sufixo do id) */
  key: string;
  /** rótulo curto pra linha "Faltou: …" */
  label: string;
  /** id do elemento que recebe o foco ao tocar no nome */
  id: string;
  /** valor atual: vazio = continua faltando */
  value: string | null | undefined;
}

/** chaves cujo valor veio preenchido (o `apply` de cada formulário devolve só estas) */
export function nonEmptyKeys(values: Record<string, string | null | undefined>): string[] {
  return Object.entries(values)
    .filter(([, v]) => (v ?? '').trim() !== '')
    .map(([k]) => k);
}

/**
 * Estado da leitura simulada de voucher/documento, igual em todos os formulários
 * (docs/ajustes-84-tudo-que-sobe-preenche-sozinho.md, seção 1):
 * `read(apply, expected)` mostra "Lendo o documento…" por ~1,2 s (campos desabilitados),
 * depois chama `apply` — que preenche os campos e devolve as chaves preenchidas —,
 * mostra o aviso "Preenchemos os campos…" e destaca essas chaves por 3 s (`hl`).
 * Trocar o arquivo chama `read` de novo e sobrescreve.
 *
 * Campos que o arquivo não preencheu (ajustes-108): `expected` são as chaves que aquele tipo
 * de arquivo poderia preencher; o que sobrar fica em `missing`, que NÃO expira — só zera em
 * `reset()` ou numa leitura nova (`initialMissing`: marcas já guardadas no item, ajustes-116).
 * O formulário marca o campo enquanto `miss(key)` e o valor
 * está vazio (`pending`). Leitura que não preencheu nada: `unread`, e todos os `expected` faltam.
 */
export function useAutofill(initialMissing?: readonly string[]) {
  const [reading, setReading] = useState(false);
  const [filled, setFilled] = useState(false);
  const [unread, setUnread] = useState(false);
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(EMPTY);
  // trecho salvo de um comprovante com vários (ajustes-116) volta ao formulário com as marcas
  const [missing, setMissing] = useState<ReadonlySet<string>>(() =>
    initialMissing && initialMissing.length > 0 ? new Set(initialMissing) : EMPTY,
  );
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  function clearTimers() {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  }

  useEffect(() => clearTimers, []);

  function read(apply: () => string[], expected: string[] = []) {
    clearTimers();
    setReading(true);
    setFilled(false);
    setUnread(false);
    setHighlighted(EMPTY);
    setMissing(EMPTY);
    timers.current.push(
      setTimeout(() => {
        const keys = apply();
        setReading(false);
        // nada preenchido (nota que não dá pra ler, ajustes-90): sem a faixa verde, faixa âmbar
        setFilled(keys.length > 0);
        setUnread(keys.length === 0);
        setHighlighted(new Set(keys));
        setMissing(new Set(expected.filter((k) => !keys.includes(k))));
        timers.current.push(setTimeout(() => setHighlighted(EMPTY), HIGHLIGHT_MS));
      }, READ_MS),
    );
  }

  /** arquivo removido: some o aviso, o destaque e as marcas de faltando */
  function reset() {
    clearTimers();
    setReading(false);
    setFilled(false);
    setUnread(false);
    setHighlighted(EMPTY);
    setMissing(EMPTY);
  }

  /** campos (na ordem da tela) que a leitura não preencheu e continuam vazios */
  function pending(fields: AutofillField[]): AutofillField[] {
    if (reading) return [];
    return fields.filter((f) => missing.has(f.key) && (f.value ?? '').trim() === '');
  }

  return {
    reading,
    filled,
    unread,
    read,
    reset,
    pending,
    hl: (key: string) => highlighted.has(key),
    miss: (key: string) => missing.has(key),
  };
}

export type Autofill = ReturnType<typeof useAutofill>;
