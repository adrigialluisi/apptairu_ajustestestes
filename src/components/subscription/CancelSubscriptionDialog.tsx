import { Check, Download } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { PRICING } from '../../data/pricing';
import { shortDate } from '../../utils/subscription';
import { Button } from '../shell/Button';
import { Icon } from '../shell/Icon';

interface CancelSubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 'cancelar' = "Cancelar assinatura"; 'nao-continuar' = "Não quero continuar" no fim da 1ª viagem */
  mode: 'cancelar' | 'nao-continuar';
  /** até quando a pessoa continua com acesso (no 'cancelar') */
  accessUntilISO: string | null;
  onConfirm: () => void;
}

const DIALOG_BUTTON = 'h-auto min-h-11 rounded-md px-4 text-(length:--text-base) font-medium focus-visible:ring-0';

/**
 * Aviso de que tudo será apagado (docs/ajustes-117-minha-assinatura.md, seção 5). SIMULAÇÃO: nada é
 * apagado de verdade, a viagem continua navegável. "Manter assinatura" é o padrão (o Radix põe o foco
 * no Cancel ao abrir); "Cancelar e apagar tudo" é o destrutivo (branco no --destructive 6.57:1) e só
 * fica ativo depois de marcar "Entendi que tudo será apagado".
 * "Baixar minhas memórias" é simulação: a confirmação aparece dentro do aviso (um toast ficaria
 * escondido atrás do fundo escuro do modal).
 */
export function CancelSubscriptionDialog({ open, onOpenChange, mode, accessUntilISO, onConfirm }: CancelSubscriptionDialogProps) {
  const checkId = useId();
  const [understood, setUnderstood] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  // cada vez que abre, começa desmarcado
  useEffect(() => {
    if (open) {
      setUnderstood(false);
      setDownloaded(false);
    }
  }, [open]);

  const until = accessUntilISO ? shortDate(accessUntilISO) : null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-(length:--text-lg) font-semibold">Cancelar e apagar tudo?</AlertDialogTitle>
          <AlertDialogDescription className="text-(length:--text-base) text-foreground">
            {mode === 'nao-continuar' ? (
              <>
                Você tem {PRICING.graceDays} dias pra baixar suas memórias.{' '}
                <strong>
                  Depois, tudo será apagado: viagens, roteiros, reservas, custos, fotos, recordações e documentos. Isso
                  não pode ser desfeito.
                </strong>
              </>
            ) : (
              <>
                {until ? `Você continua com acesso até ${until}. ` : ''}
                <strong>
                  Depois disso, todas as suas viagens, roteiros, reservas, custos, fotos, recordações e documentos serão
                  apagados da sua conta. Isso não pode ser desfeito.
                </strong>
              </>
            )}
          </AlertDialogDescription>
          <p className="m-0 text-(length:--text-base) text-muted-foreground">
            Seus convidados deixam de ver as viagens que você organizou.
          </p>
        </AlertDialogHeader>

        <div className="flex flex-col gap-2">
          <Button variant="secondary" fullWidth onClick={() => setDownloaded(true)}>
            <Icon icon={Download} /> Baixar minhas memórias
          </Button>
          <p aria-live="polite" className="m-0 text-[13px] text-foreground empty:hidden">
            {downloaded && (
              <span className="flex items-start gap-1">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                Arquivo com suas fotos e recordações preparado (simulação)
              </span>
            )}
          </p>
        </div>

        <label htmlFor={checkId} className="flex min-h-11 cursor-pointer items-center gap-3 text-(length:--text-base) text-foreground">
          <Checkbox id={checkId} checked={understood} onCheckedChange={(v) => setUnderstood(v === true)} />
          Entendi que tudo será apagado
        </label>

        <AlertDialogFooter>
          <AlertDialogCancel className={`${DIALOG_BUTTON} border-primary bg-background text-(--accent-dark) hover:bg-accent-soft`}>
            Manter assinatura
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={!understood}
            className={`${DIALOG_BUTTON} bg-destructive text-white hover:bg-(--accent-dark) disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={onConfirm}
          >
            Cancelar e apagar tudo
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
