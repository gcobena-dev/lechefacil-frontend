import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, GitBranch, Link2, Link2Off } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useTranslation } from "@/hooks/useTranslation";
import {
  getOffspring,
  getProgenyMetrics,
  getProgenyProduction,
  offspringKey,
  unlinkOffspring,
  type GenealogyParent,
  type DaughterProduction,
  type OffspringItem,
  type OffspringSummary,
} from "@/services/genealogy";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";
import LinkOffspringDialog from "./LinkOffspringDialog";
import DaughtersMilk from "./DaughtersMilk";
import ProgenyMetrics from "./ProgenyMetrics";
import { liters, useIndexLabel } from "./progenyFormat";

const GONE = new Set(["SOLD", "DEAD", "CULLED"]);
/** Generations shown nested under the first one (children, grandchildren, great-grandchildren...). */
const MAX_NESTED = 4;

function SummaryLine({ s }: { s: OffspringSummary }) {
  const { t } = useTranslation();
  const parts = [
    t("animals.family.summaryTotal", { count: s.total }),
    s.females ? t("animals.family.summaryFemales", { count: s.females }) : null,
    s.males ? t("animals.family.summaryMales", { count: s.males }) : null,
    s.in_herd !== s.total ? t("animals.family.summaryInHerd", { count: s.in_herd }) : null,
    s.sold ? t("animals.family.summarySold", { count: s.sold }) : null,
    s.dead ? t("animals.family.summaryDead", { count: s.dead }) : null,
    s.culled ? t("animals.family.summaryCulled", { count: s.culled }) : null,
    s.grandchildren ? t("animals.family.summaryGrandchildren", { count: s.grandchildren }) : null,
  ].filter(Boolean);
  return <p className="text-sm text-muted-foreground">{parts.join(" · ")}</p>;
}

interface RowProps {
  item: OffspringItem;
  depth: number;
  onUnlink?: (item: OffspringItem) => void;
  /** Her milk against the herd, when she has milked long enough. */
  milk?: DaughterProduction;
}

function OffspringRow({ item, depth, onUnlink, milk }: RowProps) {
  const { t } = useTranslation();
  const indexLabel = useIndexLabel();
  const [open, setOpen] = useState(false);
  const gone = item.status_code ? GONE.has(item.status_code) : false;
  const other = item.other_parent;
  const otherHref =
    other?.id && other.kind === "animal"
      ? `/animals/${other.id}`
      : other?.id && other.kind === "catalog"
        ? `/reproduction/sires/${other.id}`
        : null;
  const canOpen = item.children > 0 && depth < MAX_NESTED;

  return (
    <li className={cn(gone && "bg-muted/30")}>
      <div className="flex items-start gap-2 px-3 py-2.5">
        {/* Same width with or without a toggle, so names line up */}
        <div className="flex h-6 w-6 shrink-0 items-center justify-center">
          {canOpen && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-6 w-6"
              aria-expanded={open}
              aria-label={open ? t("animals.family.hideChildren") : t("animals.family.showChildren", { count: item.children })}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <ChevronDown /> : <ChevronRight />}
            </Button>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link to={`/animals/${item.id}`} className={cn("font-medium hover:underline", gone && "text-muted-foreground")}>
              {item.tag}
              {item.name && <span className="font-normal text-muted-foreground"> · {item.name}</span>}
            </Link>
            {item.status && (
              <Badge variant={gone ? "muted" : "outline"} className="text-xs">
                {item.status}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {[
              item.sex === "FEMALE" ? t("animals.family.female") : item.sex === "MALE" ? t("animals.family.male") : null,
              item.birth_date ? t("animals.family.born", { date: formatDateOnly(item.birth_date) }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            {other && (
              <>
                {" · "}
                {item.via === "DAM" ? t("animals.family.father") : t("animals.family.mother")}
                {": "}
                {otherHref ? (
                  <Link to={otherHref} className="text-primary hover:underline">
                    {other.label}
                  </Link>
                ) : (
                  other.label
                )}
              </>
            )}
          </p>
          {milk && (
            <p
              className="text-xs"
              title={t("animals.family.daughterRowTitle", {
                days: milk.milking_days,
                expected: liters(milk.expected_liters),
              })}
            >
              {t("animals.family.daughterRow", { avg: liters(milk.avg_liters), diff: indexLabel(milk.index).text })}
            </p>
          )}
          {canOpen && !open && (
            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setOpen(true)}>
              {t("animals.family.showChildren", { count: item.children })}
            </button>
          )}
        </div>
        {onUnlink && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-muted-foreground hover:text-destructive"
            aria-label={t("animals.family.unlink")}
            title={t("animals.family.unlink")}
            onClick={() => onUnlink(item)}
          >
            <Link2Off />
          </Button>
        )}
      </div>
      {open && (
        <div className="ml-6 border-l-2 border-border pb-2 pl-2">
          <OffspringList parent={{ kind: "animal", id: item.id }} depth={depth + 1} />
        </div>
      )}
    </li>
  );
}

/** The next generation of an animal, loaded when opened. */
function OffspringList({ parent, depth }: { parent: GenealogyParent; depth: number }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useQuery({ queryKey: offspringKey(parent), queryFn: () => getOffspring(parent) });
  if (isLoading) return <Skeleton className="m-2 h-10" />;
  if (error || !data) return <p className="p-2 text-sm text-destructive">{t("animals.family.loadError")}</p>;
  return (
    <ul className="divide-y">
      {data.items.map((o) => (
        <OffspringRow key={o.id} item={o} depth={depth} />
      ))}
    </ul>
  );
}

interface Props {
  parent: GenealogyParent;
  /** Shown in the dialog titles. */
  parentLabel: string;
  /** Which parent this one is to its offspring; null when it cannot be told (no sex). */
  role: "DAM" | "SIRE" | null;
  parentBirthDate?: string | null;
  canEdit: boolean;
  className?: string;
}

/**
 * Offspring of a cow, a herd bull or a catalog bull: a summary, every offspring
 * with its other parent and status, and each one's own offspring nested below.
 */
export default function OffspringSection({ parent, parentLabel, role, parentBirthDate, canEdit, className }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [linking, setLinking] = useState(false);
  const [unlinking, setUnlinking] = useState<OffspringItem | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: offspringKey(parent), queryFn: () => getOffspring(parent) });
  // Only worth asking when there are daughters (or offspring of unknown sex)
  const hasDaughters = !!data && data.summary.total > data.summary.males;
  const { data: production } = useQuery({
    queryKey: ["genealogy", "production", parent.kind, parent.id],
    queryFn: () => getProgenyProduction(parent),
    enabled: hasDaughters,
    staleTime: 5 * 60 * 1000,
  });
  // Daughters' fertility and permanence; for a bull also his services
  const { data: metricsData } = useQuery({
    queryKey: ["genealogy", "metrics", parent.kind, parent.id],
    queryFn: () => getProgenyMetrics(parent),
    staleTime: 5 * 60 * 1000,
  });
  // The bull's own services go in their own card (SireServicesCard)
  const daughterMetrics = (metricsData?.metrics ?? []).filter((m) => m.group === "daughters");
  const metricsCard = (
    <ProgenyMetrics
      title={t("animals.family.daughtersOnFarm")}
      hint={t("animals.family.daughtersOnFarmHint")}
      metrics={daughterMetrics}
    />
  );
  const milkById = new Map((production?.daughters ?? []).map((d) => [d.id, d]));

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["genealogy"] });
    qc.invalidateQueries({ queryKey: ["animal"] });
    qc.invalidateQueries({ queryKey: ["animals"] });
    qc.invalidateQueries({ queryKey: ["animals-list-all"] });
  };
  const unlinkMutation = useMutation({
    mutationFn: (childId: string) => unlinkOffspring(parent, childId),
    onSuccess: () => {
      refresh();
      toast.success(t("animals.family.unlinked"));
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("animals.family.unlinkError"))),
    onSettled: () => setUnlinking(null),
  });

  const editable = canEdit && role !== null;
  const items = data?.items ?? [];

  return (
    <section className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{t("animals.family.offspring")}</h3>
        {editable && (
          <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
            <Link2 />
            {t("animals.family.link")}
          </Button>
        )}
      </div>
      {canEdit && role === null && <p className="text-xs text-muted-foreground">{t("animals.family.needSex")}</p>}

      {error ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(error, t("animals.family.loadError"))}</p>
      ) : isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : items.length === 0 ? (
        <>
          <EmptyState
            size="sm"
            icon={GitBranch}
            title={t("animals.family.noOffspring")}
            description={editable ? t("animals.family.noOffspringHint") : undefined}
            className="rounded-lg border border-dashed"
          />
        </>
      ) : (
        <>
          {data && <SummaryLine s={data.summary} />}
          {production && hasDaughters && <DaughtersMilk data={production} />}
          {metricsCard}
          {/* Long families scroll inside the card instead of stretching the page */}
          <ul className="max-h-[32rem] divide-y overflow-y-auto overscroll-contain rounded-lg border">
            {items.map((o) => (
              <OffspringRow
                key={o.id}
                item={o}
                depth={1}
                milk={milkById.get(o.id)}
                onUnlink={editable ? setUnlinking : undefined}
              />
            ))}
          </ul>
        </>
      )}

      {linking && role && (
        <LinkOffspringDialog
          parent={parent}
          parentLabel={parentLabel}
          role={role}
          parentBirthDate={parentBirthDate}
          currentIds={new Set(items.map((o) => o.id))}
          onDone={refresh}
          onClose={() => setLinking(false)}
        />
      )}
      <ConfirmDialog
        open={!!unlinking}
        onOpenChange={(o) => !o && setUnlinking(null)}
        destructive
        title={unlinking ? t("animals.family.unlinkTitle", { tag: unlinking.tag }) : ""}
        description={t("animals.family.unlinkDescription")}
        confirmLabel={t("animals.family.unlink")}
        onConfirm={() => unlinking && unlinkMutation.mutate(unlinking.id)}
      />
    </section>
  );
}
