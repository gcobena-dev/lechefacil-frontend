import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/useTranslation";
import { getSiblings, type SiblingItem } from "@/services/genealogy";
import { formatDateOnly } from "@/utils/format";

const GROUPS = [
  ["FULL", "siblingsFull"],
  ["MATERNAL", "siblingsMaternal"],
  ["PATERNAL", "siblingsPaternal"],
] as const;
const GONE = new Set(["SOLD", "DEAD", "CULLED"]);

/** Brothers and sisters by both parents, by the dam only and by the sire only. */
export default function SiblingsSection({ animalId }: { animalId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useQuery({
    queryKey: ["genealogy", "siblings", animalId],
    queryFn: () => getSiblings(animalId),
  });
  const items = data?.items ?? [];

  const row = (s: SiblingItem) => {
    const gone = s.status_code ? GONE.has(s.status_code) : false;
    return (
      <li key={s.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-2 text-sm">
        <Link to={`/animals/${s.id}`} className="font-medium hover:underline">
          {s.tag}
          {s.name && <span className="font-normal text-muted-foreground"> · {s.name}</span>}
        </Link>
        {s.status && (
          <Badge variant={gone ? "muted" : "outline"} className="text-xs">
            {s.status}
          </Badge>
        )}
        <span className="w-full text-xs text-muted-foreground sm:ml-auto sm:w-auto">
          {[
            s.birth_date ? t("animals.family.born", { date: formatDateOnly(s.birth_date) }) : null,
            // A half sibling's other parent is what tells it apart
            s.relation !== "FULL" && s.other_parent
              ? `${s.via === "DAM" ? t("animals.family.father") : t("animals.family.mother")}: ${s.other_parent.label}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </li>
    );
  };

  // Nothing to say without siblings: the ancestry above already shows the parents are missing
  if (!isLoading && !error && items.length === 0) return null;

  return (
    <section className="space-y-2">
      <h3 className="text-base font-semibold">{t("animals.family.siblings")}</h3>
      {error ? (
        <p className="text-sm text-destructive">{t("animals.family.loadError")}</p>
      ) : isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <div className="max-h-80 space-y-3 overflow-y-auto overscroll-contain">
          {GROUPS.map(([relation, key]) => {
            const group = items.filter((s) => s.relation === relation);
            if (!group.length) return null;
            return (
              <div key={relation} className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t(`animals.family.${key}`)} · {group.length}
                </p>
                <ul className="divide-y rounded-lg border">{group.map(row)}</ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
