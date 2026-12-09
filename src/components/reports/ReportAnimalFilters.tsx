import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, FieldGrid } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import { getAnimalStatuses, getLabelSuggestions, listAllAnimals } from "@/services/animals";
import { getBreeds } from "@/services/breeds";
import { getLots } from "@/services/lots";
import { LISTS, NO_ANIMAL_FILTERS, countAnimalFilters, type AnimalFilterValues, type ListKey } from "./animalFilters";
import FilterChip from "./FilterChip";

interface Option {
  value: string;
  label: string;
}

/** Lists the filters choose from, shared by both reports (same query keys). */
function useFilterOptions(enabled: boolean): Record<ListKey, Option[]> {
  const { currentLanguage } = useTranslation();
  const lang = (currentLanguage || "es").slice(0, 2);
  const { data: animals } = useQuery({
    queryKey: ["animals-list-all"],
    queryFn: () => listAllAnimals(),
    enabled,
  });
  const { data: breeds } = useQuery({ queryKey: ["breeds"], queryFn: () => getBreeds(), enabled });
  const { data: lots } = useQuery({ queryKey: ["lots"], queryFn: () => getLots(), enabled });
  const { data: statuses } = useQuery({
    queryKey: ["animal-statuses", lang],
    queryFn: () => getAnimalStatuses(lang),
    enabled,
  });
  const { data: labels } = useQuery({ queryKey: ["all-labels"], queryFn: () => getLabelSuggestions(""), enabled });
  return {
    animal_ids: (animals?.items ?? []).map((a) => ({ value: a.id, label: a.name ? `${a.tag} · ${a.name}` : a.tag })),
    labels: (labels ?? []).map((l: string) => ({ value: l, label: l })),
    breed_ids: (breeds ?? []).map((b: { id: string; name: string }) => ({ value: b.id, label: b.name })),
    lot_ids: (lots ?? []).map((l: { id: string; name: string }) => ({ value: l.id, label: l.name })),
    status_ids: (statuses ?? []).map((s: { id: string; name: string }) => ({ value: s.id, label: s.name })),
  };
}



interface Props {
  value: AnimalFilterValues;
  onChange: (value: AnimalFilterValues) => void;
}

/**
 * "Filtros" button of the production and animals reports: animals, labels,
 * lots, breeds and statuses in a dialog (a sheet on the phone), and the chosen
 * ones as removable chips under the bar.
 */
export function AnimalFiltersButton({ value, onChange }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const options = useFilterOptions(open);
  const count = countAnimalFilters(value);

  const add = (key: ListKey, v: string) =>
    setDraft((d) => (d[key].includes(v) ? d : { ...d, [key]: [...d[key], v] }));
  const remove = (key: ListKey, v: string) => setDraft((d) => ({ ...d, [key]: d[key].filter((x) => x !== v) }));

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setDraft(value);
          setOpen(true);
        }}
      >
        <SlidersHorizontal />
        {t("reports.filters")}
        {count > 0 && <Badge variant="default" className="ml-0.5 px-1.5 tabular-nums">{count}</Badge>}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("reports.filters")}</DialogTitle>
            <DialogDescription>{t("reports.filtersHint")}</DialogDescription>
          </DialogHeader>
          <FieldGrid cols={2}>
            {LISTS.map(({ key, labelKey }) => {
              const opts = options[key];
              const byValue = new Map(opts.map((o) => [o.value, o.label]));
              return (
                <Field key={key} label={t(labelKey)} className={key === "animal_ids" ? "sm:col-span-2" : undefined}>
                  <Select value="" onValueChange={(v) => add(key, v)}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("reports.selectPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {opts
                        .filter((o) => !draft[key].includes(o.value))
                        .map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {draft[key].length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {draft[key].map((v) => (
                        <FilterChip key={v} label={byValue.get(v) ?? v} onRemove={() => remove(key, v)} />
                      ))}
                    </div>
                  )}
                </Field>
              );
            })}
          </FieldGrid>
          <div className="flex items-center justify-between gap-3 rounded-control border p-3">
            <Label htmlFor="report-include-inactive" className="font-normal">
              {t("reports.includeInactiveAnimals")}
              <span className="block text-xs text-muted-foreground">{t("reports.includeInactiveHint")}</span>
            </Label>
            <Switch
              id="report-include-inactive"
              checked={draft.include_inactive}
              onCheckedChange={(c) => setDraft((d) => ({ ...d, include_inactive: c }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(NO_ANIMAL_FILTERS)}>
              {t("reports.clearFilters")}
            </Button>
            <Button
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              {t("reports.applyFilters")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The chosen filters as chips, each one removable; nothing when there are none. */
export function AnimalFilterChips({ value, onChange }: Props) {
  const { t } = useTranslation();
  const options = useFilterOptions(countAnimalFilters(value) > 0);
  const chips = LISTS.flatMap(({ key }) => {
    const byValue = new Map(options[key].map((o) => [o.value, o.label]));
    return value[key].map((v) => ({
      id: `${key}:${v}`,
      label: byValue.get(v) ?? "…",
      remove: () => onChange({ ...value, [key]: value[key].filter((x) => x !== v) }),
    }));
  });
  if (value.include_inactive)
    chips.push({
      id: "inactive",
      label: t("reports.includeInactiveChip"),
      remove: () => onChange({ ...value, include_inactive: false }),
    });
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <FilterChip key={c.id} label={c.label} onRemove={c.remove} />
      ))}
      <Button variant="link" size="sm" className="h-auto px-1" onClick={() => onChange(NO_ANIMAL_FILTERS)}>
        {t("reports.clearFilters")}
      </Button>
    </div>
  );
}
