import type { CSSProperties } from 'react';
import { CalendarDays, Check, X } from 'lucide-react';
import { Button } from '../shell/Button';
import { MemberAvatars } from '../shell/MemberAvatars';
import { Icon } from '../shell/Icon';
import { usePlaceThumbnail } from '../../hooks/usePlaceThumbnail';
import { placePhotoUrl, type PlaceEntry } from '../../data';
import { YOU, type Member } from '../../utils/costs';
import { goersText } from '../../utils/members';
import { placeIllustrationIcon } from '../../utils/categoryVisuals';
import styles from './GuestChoicesList.module.css';

export interface GuestChoice {
  /** lugar do app; undefined = escrito à mão pelo convidado (sem foto) — também aparece (ajustes-101f) */
  place: PlaceEntry | undefined;
  /** nome na linha (o do lugar do app ou o escrito) */
  title: string;
  /** quem vai, "Você" primeiro (wantersOf) */
  wanters: Member[];
  /** você também vai — a linha mostra o ✓ por um instante e sai (justJoined, no Itinerary) */
  mine: boolean;
  /** id da seleção (cardId histórico: no ajustes-87 era o id do cartão do lugar na categoria dele) */
  cardId: string;
  /** convidado que pôs o lugar: avatar e filete na cor dele (ajustes-94) */
  suggestedBy?: Member;
  /** dia da parada no roteiro, "qui, 16/11" — null sem datas */
  dayLabel?: string | null;
}

/**
 * "Novidades dos convidados" (ajustes-111; eram as "Sugestões dos convidados" do 100/106): o que os
 * convidados puseram no roteiro e a que você ainda não respondeu. O lugar JÁ está na Agenda (roteiro
 * único do grupo); a linha só pede a resposta. Cada linha: miniatura, nome (tocar abre o detalhe do
 * ajustes-110; o plano escrito à mão leva à parada na Agenda), "Marina vai · qui, 16/11" e embaixo
 * "Eu também" / "Eu não vou" / "Ver na agenda". Respondeu, a linha sai. Filete à esquerda na cor de
 * quem pôs — o nome também está escrito, a cor nunca fica sozinha.
 */
export function GuestChoicesList({
  choices,
  onOpen,
  onJoin,
  onNotGoing,
  onView,
  rowId,
}: {
  choices: GuestChoice[];
  /** toque no nome: o detalhe (ou a parada, no plano escrito à mão) */
  onOpen: (cardId: string) => void;
  /** "Eu também" */
  onJoin: (choice: GuestChoice) => void;
  /** "Eu não vou": fica "Só Marina" no roteiro e sai daqui */
  onNotGoing: (choice: GuestChoice) => void;
  /** "Ver na agenda": a parada no dia dela */
  onView: (choice: GuestChoice) => void;
  /** id da linha — a Novidade da Início rola até ela e pisca (ajustes-101f) */
  rowId?: (cardId: string) => string;
}) {
  if (choices.length === 0) return null;
  return (
    <ul className={styles.list}>
      {choices.map((c) => (
        <li key={c.cardId} id={rowId?.(c.cardId)}>
          <GuestChoiceRow choice={c} onOpen={onOpen} onJoin={onJoin} onNotGoing={onNotGoing} onView={onView} />
        </li>
      ))}
    </ul>
  );
}

function GuestChoiceRow({
  choice,
  onOpen,
  onJoin,
  onNotGoing,
  onView,
}: {
  choice: GuestChoice;
  onOpen: (cardId: string) => void;
  onJoin: (choice: GuestChoice) => void;
  onNotGoing: (choice: GuestChoice) => void;
  onView: (choice: GuestChoice) => void;
}) {
  const { place, title, wanters, mine, cardId, suggestedBy, dayLabel } = choice;
  const thumb = usePlaceThumbnail(place ? (place.wikiTitle ?? place.name) : '', placePhotoUrl(place));
  const guests = wanters.filter((m) => m.id !== YOU);
  const rowColor = (suggestedBy ?? guests[0])?.color;
  const metaText = [goersText(wanters, { hint: false }), dayLabel].filter(Boolean).join(' · ');

  return (
    <div className={styles.item} style={rowColor ? ({ '--row-color': rowColor } as CSSProperties) : undefined}>
      <div className={styles.rowWrap}>
        <button type="button" className={styles.row} onClick={() => onOpen(cardId)}>
          <span className={styles.thumb} aria-hidden="true">
            {thumb ? <img src={thumb} alt="" className={styles.thumbImg} /> : <Icon icon={placeIllustrationIcon(place?.categories)} />}
          </span>
          <span className={styles.text}>
            <span className={styles.name}>{title}</span>
            <span className={styles.meta}>
              <MemberAvatars members={guests} />
              <span className={styles.metaText}>{metaText}</span>
            </span>
          </span>
        </button>
      </div>
      <div className={styles.answers}>
        {mine ? (
          // acabou de tocar "Eu também": o ✓ fica um instante e a linha sai
          <span className="inline-flex min-h-11 items-center gap-1 text-(length:--text-sm) font-semibold text-(--accent-dark)" role="status">
            <Icon icon={Check} /> Você também vai
          </span>
        ) : (
          <>
            <Button variant="secondary" className="h-11" onClick={() => onJoin(choice)} aria-label={`Eu também vou a ${title}`}>
              <Icon icon={Check} /> Eu também
            </Button>
            <Button variant="secondary" className="h-11" onClick={() => onNotGoing(choice)} aria-label={`Eu não vou a ${title}`}>
              <Icon icon={X} /> Eu não vou
            </Button>
          </>
        )}
        {dayLabel && (
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-(length:--text-sm) font-semibold text-(--accent-dark) underline underline-offset-2"
            onClick={() => onView(choice)}
            aria-label={`Ver ${title} na agenda`}
          >
            <Icon icon={CalendarDays} /> Ver na agenda
          </button>
        )}
      </div>
    </div>
  );
}
