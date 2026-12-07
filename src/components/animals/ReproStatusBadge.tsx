import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import type { ReproStatus, UdderClassification } from "@/services/types";
import { REPRO_TONE } from "@/utils/repro";

type BadgeVariant = "success" | "warning" | "destructive" | "info" | "muted";

/** Statuses map to Badge variants; FRESCA / NOVILLA are categories, not states, and keep their tone. */
const REPRO_VARIANT: Partial<Record<ReproStatus, BadgeVariant>> = {
  VACIA: "warning",
  SERVIDA: "info",
  PRENADA: "success",
  SECA: "muted",
  DESCARTE: "destructive",
};

const UDDER_VARIANT: Record<UdderClassification, BadgeVariant> = {
  SANA: "success",
  CURADA: "info",
  INFECTADA: "warning",
  CRONICA: "destructive",
};

/** "Preñada", "Vacía"... colored by how much attention the cow needs. */
export function ReproStatusBadge({ status, className }: { status?: ReproStatus | null; className?: string }) {
  const { t } = useTranslation();
  if (!status) return null;
  const variant = REPRO_VARIANT[status];
  return (
    <Badge
      variant={variant ?? "outline"}
      className={cn("shrink-0", !variant && REPRO_TONE[status], className)}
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
    <Badge variant={UDDER_VARIANT[status]} className={cn("shrink-0", className)}>
      {t(`udder.class.${status}`)}
    </Badge>
  );
}
