import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import { fetchAllLiveAnimals } from "@/services/animals";
import { getLots } from "@/services/lots";
import { addGrazingStays, type GrazingContract } from "@/services/grazing";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { getApiErrorMessage } from "@/utils/errors";

interface Props {
  contract: GrazingContract;
  /** Animals already on this pasture: shown, but not pickable again. */
  onPasture: Set<string>;
  onClose: () => void;
}

/**
 * Put animals on a pasture fast: a lot marks all its animals at once, then any
 * animal can be ticked or unticked by hand (search, "Todos"/"Ninguno" on the
 * visible ones). Lot and hand picks combine.
 */
export default function GrazingAnimalPicker({ contract, onPasture, onClose }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const today = getTodayLocalDateString();
  const [date, setDate] = useState(today < contract.start_date ? contract.start_date : today);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const { data: lots = [] } = useQuery({
    queryKey: ["lots", { active: true }],
    queryFn: () => getLots({ active: true }),
    staleTime: 5 * 60 * 1000,
  });
  const { data: animals = [], isLoading } = useQuery({
    queryKey: ["animals-list-all", "live"],
    queryFn: fetchAllLiveAnimals,
    staleTime: 5 * 60 * 1000,
  });

  const pickable = useMemo(() => animals.filter((a) => !onPasture.has(a.id)), [animals, onPasture]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? animals.filter((a) => a.tag.toLowerCase().includes(q) || (a.name ?? "").toLowerCase().includes(q))
      : animals;
    return [...list].sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
  }, [animals, search]);
  const filteredPickable = filtered.filter((a) => !onPasture.has(a.id));
  const byId = useMemo(() => new Map(animals.map((a) => [a.id, a])), [animals]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allVisibleSelected = filteredPickable.length > 0 && filteredPickable.every((a) => selected.includes(a.id));
  const toggleAllVisible = () =>
    setSelected((prev) =>
      allVisibleSelected
        ? prev.filter((id) => !filteredPickable.some((a) => a.id === id))
        : Array.from(new Set([...prev, ...filteredPickable.map((a) => a.id)]))
    );
  const markLot = (lotId: string) => {
    const inLot = pickable.filter((a) => a.lot_id === lotId).map((a) => a.id);
    setSelected((prev) => Array.from(new Set([...prev, ...inLot])));
    const lot = lots.find((l) => l.id === lotId);
    toast.info(t("costs.grazing.lotMarked", { count: inLot.length, lot: lot?.name ?? "" }));
  };

  const dateInvalid = !date || date < contract.start_date || (!!contract.end_date && date > contract.end_date);

  const mutation = useMutation({
    mutationFn: () => addGrazingStays(contract.id, { animal_ids: selected, start_date: date }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["grazing"] });
      qc.invalidateQueries({ queryKey: ["reports", "margin"] });
      toast.success(t("costs.grazing.added", { count: res.added }));
      onClose();
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("costs.grazing.saveError"))),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("costs.grazing.pickTitle")}</DialogTitle>
          <DialogDescription>{t("costs.grazing.pickDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <FieldGrid>
            <Field label={t("costs.grazing.entryDate")} htmlFor="grazing-entry">
              <DateInput
                id="grazing-entry"
                value={date}
                min={contract.start_date}
                max={contract.end_date ?? undefined}
                aria-invalid={dateInvalid}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label={t("costs.grazing.markLot")} htmlFor="grazing-lot">
              {/* An action, not a filter: picking a lot ticks its animals and resets */}
              <Select value="" onValueChange={markLot}>
                <SelectTrigger id="grazing-lot">
                  <SelectValue placeholder={t("costs.grazing.markLotPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {lots.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </FieldGrid>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("costs.grazing.search")}
                className="pl-9"
                aria-label={t("costs.grazing.search")}
              />
            </div>
            <Button type="button" variant="outline" className="shrink-0" onClick={toggleAllVisible}>
              {allVisibleSelected ? t("costs.grazing.none") : t("costs.grazing.all")}
            </Button>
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
              filtered.map((a) => {
                const there = onPasture.has(a.id);
                return (
                  <label
                    key={a.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/50 has-[:disabled]:cursor-default has-[:disabled]:opacity-60"
                  >
                    <Checkbox
                      checked={there || selected.includes(a.id)}
                      disabled={there}
                      onCheckedChange={() => toggle(a.id)}
                    />
                    <span className="font-medium">{a.tag}</span>
                    <span className="truncate text-muted-foreground">{a.name}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                      {there ? t("costs.grazing.alreadyThere") : a.lot}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={!selected.length || dateInvalid || mutation.isPending}>
            {mutation.isPending ? t("common.saving") : t("costs.grazing.submit", { count: selected.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
