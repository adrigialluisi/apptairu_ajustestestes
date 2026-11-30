import { MapPin, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { MemberAvatars } from '../shell/MemberAvatars';
import { MemberTag } from '../shell/MemberTag';
import { memberTint } from '../../utils/memberColors';
import { YOU, type Member } from '../../utils/costs';
import { usePlaceThumbnail } from '../../hooks/usePlaceThumbnail';
import { placeIllustrationIcon } from '../../utils/categoryVisuals';
import { getPlaceDetails, placePhotoUrl, type PlaceEntry } from '../../data';
import type { QuizBudget } from '../../context/TripContext';
import { isAboveBudget } from '../../utils/placeBudget';
import { PriceHoursLine } from './PriceHoursLine';
import { SuggestionTile } from './SuggestionTile';
import { Icon } from '../shell/Icon';
import { NewBadge } from '../shell/NewBadge';
import styles from './SuggestionTile.module.css';

interface PlaceCardProps {
  place: PlaceEntry;
  /** está na sua agenda — borda bordô */
  selected: boolean;
  /** rodapé "Adicionar à agenda" / "✓ Na agenda" (AgendaAction, ajustes-101) */
  action: ReactNode;
  /** quem do grupo quer esse lugar (ajustes-67) — no cartão, só os avatares no canto */
  wanters?: Member[];
  /** id do cartão, pra busca do topo e lista de convidados rolarem até ele */
  id?: string;
  /** sugerido por convidado na simulação e ainda não visto (ajustes-89) */
  isNew?: boolean;
  /** convidado que escolheu primeiro (addedBy) — tag no canto e a cor do cartão (ajustes-94) */
  suggestedBy?: Member;
  /** orçamento do Perfil da viagem — restaurante caro pra ele ganha o selo "Acima do seu orçamento" (ajustes-105) */
  budget?: QuizBudget | null;
  /** toque no cartão: abre o detalhe (ajustes-110) */
  onOpen: () => void;
}

/**
 * Cartão de lugar do carrossel de Sugestões, na casca única do ajustes-110 (SuggestionTile — o nome SuggestionCard já é o card de próximo passo, em shell/): foto
 * (ou ícone da categoria) com a tag de quem sugeriu e os avatares de quem vai no canto, nome, bairro,
 * descrição em 2 linhas, preço e horário (`PriceHoursLine truncate`) e "Adicionar à agenda". O aviso
 * de orçamento vira selo no canto de baixo da foto, pra não criar uma linha a mais. Categorias, "Só
 * aos domingos" e "Você e Marina vão" ficam no detalhe.
 */
export function PlaceCard({
  place,
  selected,
  action,
  wanters = [],
  id,
  isNew = false,
  suggestedBy,
  budget = null,
  onOpen,
}: PlaceCardProps) {
  const details = getPlaceDetails(place.id);
  const thumbnailUrl = usePlaceThumbnail(place.wikiTitle ?? place.name, placePhotoUrl(place));
  const guests = wanters.filter((m) => m.id !== YOU);
  const byGroupOnly = !selected && guests.length > 0;
  const tagMember = suggestedBy ?? (byGroupOnly ? guests[0] : undefined);
  const otherGuests = guests.filter((m) => m.id !== tagMember?.id);
  const tint = byGroupOnly && tagMember?.color ? { color: tagMember.color, soft: memberTint(tagMember.color) } : undefined;
  const aboveBudget = !!details && isAboveBudget(details.priceKind, budget);

  return (
    <SuggestionTile
      id={id}
      name={place.name}
      selected={selected}
      tint={tint}
      onOpen={onOpen}
      top={
        thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" loading="lazy" className={styles.photo} />
        ) : (
          <span className={styles.photoFallback} aria-hidden="true">
            <Icon icon={placeIllustrationIcon(place.categories)} />
          </span>
        )
      }
      topStart={isNew ? <NewBadge /> : undefined}
      topEnd={
        tagMember || otherGuests.length > 0 ? (
          <>
            {otherGuests.length > 0 && <MemberAvatars members={otherGuests} />}
            {tagMember && <MemberTag member={tagMember} className={styles.cornerTag} />}
          </>
        ) : undefined
      }
      topBottom={
        aboveBudget ? (
          <span className={`${styles.badge} ${styles.badgeWarning}`}>
            <Icon icon={TriangleAlert} /> Acima do seu orçamento
          </span>
        ) : undefined
      }
      line1={
        place.neighborhood && (
          <>
            <Icon icon={MapPin} /> {place.neighborhood}
          </>
        )
      }
      description={place.description}
      line3={details && <PriceHoursLine as="span" details={details} truncate />}
      action={action}
    />
  );
}
