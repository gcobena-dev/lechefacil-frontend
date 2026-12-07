import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import type { ReproStatus, UdderClassification } from "@/services/types";
import { REPRO_TONE, UDDER_TONE } from "@/utils/repro";

/** "Preñada", "Vacía"... colored by how much attention the cow needs. */
export function ReproStatusBadge({ status, className }: { status?: ReproStatus | null; className?: string }) {
  const { t } = useTranslation();
  if (!status) return null;
  return (
    <Badge
      variant="outline"
      className={cn("shrink-0", REPRO_TONE[status], className)}
      title={t(`animals.reproStatusHint.${status}`)}
    >
      {t(`animals.reproStatus.${status}`)}
    </Badge>
  );
}

/** Udder classification from the last tests (Sana, Infectada, Crónica, Curada). */
export function UdderStatusBadge({ status, className }: { status?: UdderClassification | null; className?: string }) {
  const { t } = useTranslation();
  if (!status) return null;
  return (
    <Badge variant="outline" className={cn("shrink-0", UDDER_TONE[status], className)}>
      {t(`udder.class.${status}`)}
    </Badge>
  );
}
