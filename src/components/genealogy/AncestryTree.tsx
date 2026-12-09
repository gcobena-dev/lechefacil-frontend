import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/useTranslation";
import { getAncestry, type AncestorNode } from "@/services/genealogy";
import { cn } from "@/lib/utils";

function nodeHref(node: AncestorNode): string | null {
  if (node.kind === "animal" && node.id) return `/animals/${node.id}`;
  if (node.kind === "catalog" && node.id) return `/reproduction/sires/${node.id}`;
  return null;
}

function NodeBox({ node, role, small }: { node: AncestorNode | null; role: string; small?: boolean }) {
  const { t } = useTranslation();
  const href = node ? nodeHref(node) : null;
  return (
    <div className={cn("min-w-0 rounded-control border bg-card px-3 py-2", small && "py-1.5", !node && "border-dashed")}>
      <p className="text-xs text-muted-foreground">{role}</p>
      {node ? (
        <div className="min-w-0">
          {href ? (
            <Link to={href} className={cn("block truncate font-medium text-primary hover:underline", small && "text-sm")}>
              {node.label}
            </Link>
          ) : (
            <p className={cn("truncate font-medium", small && "text-sm")}>{node.label}</p>
          )}
          {node.kind === "catalog" && <p className="text-xs text-muted-foreground">{t("animals.family.catalogBull")}</p>}
        </div>
      ) : (
        <p className={cn("text-muted-foreground", small ? "text-sm" : "font-medium")}>{t("animals.family.unknown")}</p>
      )}
    </div>
  );
}

/** Parents and grandparents: each parent with its own two parents beside it. */
export default function AncestryTree({ animalId }: { animalId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useQuery({
    queryKey: ["genealogy", "ancestry", animalId],
    queryFn: () => getAncestry(animalId),
  });

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (error || !data) return <p className="text-sm text-destructive">{t("animals.family.loadError")}</p>;

  const side = (node: AncestorNode | null, role: string) => (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
      <NodeBox node={node} role={role} />
      {/* Grandparents only when that parent is known */}
      {node && (
        <div className="grid gap-2 border-l-2 border-border pl-3 sm:border-l-2">
          <NodeBox small node={node.dam} role={t("animals.family.grandmother")} />
          <NodeBox small node={node.sire} role={t("animals.family.grandfather")} />
        </div>
      )}
    </div>
  );

  return (
    <section className="space-y-2">
      <h3 className="text-base font-semibold">{t("animals.family.ancestry")}</h3>
      <div className="grid gap-3 lg:grid-cols-2">
        {side(data.dam, t("animals.family.mother"))}
        {side(data.sire, t("animals.family.father"))}
      </div>
    </section>
  );
}
