import type { CSSProperties, ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import styles from './SuggestionTile.module.css';

interface SuggestionTileProps {
  /** id do cartão (a busca do topo e a lista de convidados rolam até ele) */
  id?: string;
  name: string;
  /** faixa de cima, 120px: a foto do lugar ou o bloco da data do evento */
  top: ReactNode;
  /** canto superior esquerdo da faixa de cima (selo "Novo") */
  topStart?: ReactNode;
  /** canto superior direito (tag de quem sugeriu + avatares, selo de conflito do evento) */
  topEnd?: ReactNode;
  /** canto inferior esquerdo (aviso "Acima do seu orçamento") */
  topBottom?: ReactNode;
  /** linha 1: bairro (lugar) ou data curta · horário (evento) */
  line1: ReactNode;
  /** linha 2: descrição, cortada em 2 linhas */
  description?: string;
  /** linha 3: preço e horário (lugar) ou preço (evento); sem dado, a linha fica vazia e ocupa o espaço */
  line3?: ReactNode;
  /** rodapé: AgendaAction ("Adicionar à agenda" / "✓ Na agenda") — fora do botão do cartão */
  action: ReactNode;
  /** o cartão inteiro (menos o rodapé) abre o detalhe */
  onOpen: () => void;
  /** está na sua agenda — borda bordô */
  selected: boolean;
  /** só o grupo escolheu (ajustes-94): cartão tingido e borda na cor de quem sugeriu */
  tint?: { color: string; soft: string };
}

/**
 * Casca única dos cartões de Sugestões, lugar e evento (ajustes-110): 220px de largura e a MESMA
 * altura nos dois, porque cada faixa tem altura fixa — topo de 120px, nome em até 2 linhas, linha 1,
 * descrição em 2 linhas, linha 3 e o rodapé de 44px — e todo texto corta em reticências. Nada de
 * altura mínima: a altura sai das linhas reservadas. Categorias, recorrência, nota, fonte e quem vai
 * ficam no detalhe (SuggestionDetailSheet), aberto pelo botão que cobre o cartão menos o rodapé.
 */
export function SuggestionTile({
  id,
  name,
  top,
  topStart,
  topEnd,
  topBottom,
  line1,
  description,
  line3,
  action,
  onOpen,
  selected,
  tint,
}: SuggestionTileProps) {
  return (
    <Card asChild className="gap-0 py-0">
      <article
        id={id}
        className={`${styles.card} ${selected ? styles.cardSelected : ''} ${tint ? styles.cardTinted : ''}`}
        style={tint ? ({ '--card-color': tint.color, '--card-tint': tint.soft } as CSSProperties) : undefined}
      >
        <button type="button" className={styles.open} onClick={onOpen} aria-label={`Ver detalhes de ${name}`}>
          <span className={styles.top}>
            {top}
            {topStart && <span className={styles.topStart}>{topStart}</span>}
            {topEnd && <span className={styles.topEnd}>{topEnd}</span>}
            {topBottom && <span className={styles.topBottom}>{topBottom}</span>}
          </span>
          <span className={styles.body}>
            <span className={styles.name}>{name}</span>
            <span className={styles.line}>{line1}</span>
            <span className={styles.description}>{description}</span>
            <span className={styles.line}>{line3}</span>
          </span>
        </button>
        <div className={styles.footer}>{action}</div>
      </article>
    </Card>
  );
}
