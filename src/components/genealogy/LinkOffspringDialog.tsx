import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import { fetchAllLiveAnimals } from "@/services/animals";
import { linkOffspring, type GenealogyParent } from "@/services/genealogy";
import type { AnimalResponse } from "@/services/types";
import { getApiErrorMessage } from "@/utils/errors";

interface Props {
  parent: GenealogyParent;
  parentLabel: string;
  role: "DAM" | "SIRE";
  parentBirthDate?: string | null;
  /** Already its offspring: shown ticked, not pickable. */
  currentIds: Set<string>;
  onDone: () => void;
  onClose: () => void;
}

/**
 * Fill in old history fast: tick the animals in the herd that are offspring of
 * this cow or bull (search, "Todos" on the visible ones) and save them at once.
 * An animal that already has another dam / sire is not offered: that is fixed
 * from its own record, never overwritten from here.
 */
export default function LinkOffspringDialog({ parent, parentLabel, role, parentBirthDate, currentIds, onDone, onClose }: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [onlyPickable, setOnlyPickable] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);

  const { data: animals = [], isLoading } = useQuery({
    queryKey: ["animals-list-all", "live"],
    queryFn: fetchAllLiveAnimals,
    staleTime: 5 * 60 * 1000,
  });
  const byId = useMemo(() => new Map(animals.map((a) => [a.id, a])), [animals]);

  /** Why an animal cannot be picked, or null when it can. */
  const blocked = (a: AnimalResponse): string | null => {
    if (currentIds.has(a.id)) return t("animals.family.alreadyChild");
    if (role === "DAM" && a.dam_id) {
      const dam = byId.get(a.dam_id);
      return t("animals.family.hasMother", { name: dam?.tag ?? "" });
    }
    if (role === "SIRE" && (a.sire_id || a.sire_catalog_id)) return t("animals.family.hasFather");
    if (parentBirthDate && a.birth_date && a.birth_date <= parentBirthDate) return t("animals.family.bornBefore");
    return null;
  };

  const q = search.trim().toLowerCase();
  const rows = animals
      .filter((a) => !(parent.kind === "animal" && a.id === parent.id))
      .filter((a) => !q || a.tag.toLowerCase().includes(q) || (a.name ?? "").toLowerCase().includes(q))
      .map((a) => ({ a, why: blocked(a) }))
      .filter(({ a, why }) => !onlyPickable || !why || currentIds.has(a.id))
    // Pickable first, the youngest on top: the likeliest offspring
    .sort(
      (x, y) =>
        Number(!!x.why) - Number(!!y.why) ||
        (y.a.birth_date ?? "").localeCompare(x.a.birth_date ?? "") ||
        x.a.tag.localeCompare(y.a.tag, undefined, { numeric: true })
    );
  const pickable = rows.filter((r) => !r.why).map((r) => r.a.id);

  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allVisible = pickable.length > 0 && pickable.every((id) => selected.includes(id));
  const toggleAll = () =>
    setSelected((prev) =>
      allVisible ? prev.filter((id) => !pickable.includes(id)) : Array.from(new Set([...prev, ...pickable]))
    );

  const mutation = useMutation({
    mutationFn: () => linkOffspring(parent, selected),
    onSuccess: (res) => {
      onDone();
      if (res.linked) toast.success(t("animals.family.linked", { count: res.linked }));
      if (res.skipped.length) toast.warning(t("animals.family.skipped", { count: res.skipped.length }));
      onClose();
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("animals.family.linkError"))),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("animals.family.linkTitle", { name: parentLabel })}</DialogTitle>
          <DialogDescription>
            {role === "DAM" ? t("animals.family.linkDescriptionDam") : t("animals.family.linkDescriptionSire")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("animals.family.search")}
                aria-label={t("animals.family.search")}
                className="pl-9"
              />
            </div>
            <Button type="button" variant="outline" className="shrink-0" onClick={toggleAll}>
              {allVisible ? t("animals.family.none") : t("animals.family.all")}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="link-only-pickable" checked={onlyPickable} onCheckedChange={setOnlyPickable} />
            <Label htmlFor="link-only-pickable" className="font-normal">
              {t("animals.family.onlyPickable")}
            </Label>
          </div>

          {selected.length > 0 && (
            <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
              {selected.map((id) => (
                <Badge key={id} variant="outline" className="pr-1">
                  {byId.get(id)?.tag ?? id.slice(0, 6)}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-5 w-5 rounded-full p-0 hover:bg-foreground/10 [&_svg]:size-3"
                    aria-label={t("common.remove")}
                    onClick={() => toggle(id)}
                  >
                    <X />
                  </Button>
                </Badge>
              ))}
            </div>
          )}

          <div className="max-h-72 overflow-y-auto overscroll-contain rounded-control border">
            {isLoading ? (
              <div className="space-y-2 p-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              rows.map(({ a, why }) => (
                <label
                  key={a.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/50 has-[:disabled]:cursor-default has-[:disabled]:opacity-60"
                >
                  <Checkbox
                    checked={currentIds.has(a.id) || selected.includes(a.id)}
                    disabled={!!why}
                    onCheckedChange={() => toggle(a.id)}
                  />
                  <span className="font-medium">{a.tag}</span>
                  <span className="min-w-0 truncate text-muted-foreground">{a.name}</span>
                  <span className="ml-auto shrink-0 text-right text-xs text-muted-foreground">{why ?? a.status}</span>
                </label>
              ))
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={!selected.length || mutation.isPending}>
            {mutation.isPending ? t("common.saving") : t("animals.family.submit", { count: selected.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
