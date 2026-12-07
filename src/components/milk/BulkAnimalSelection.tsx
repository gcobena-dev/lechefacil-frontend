import { useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Check, CheckCircle2, Search, X } from "lucide-react";
import { convertToLiters } from "@/utils/milk";
import { formatDateOnly, sanitizeDecimalInput } from "@/utils/format";
import { useTranslation } from "@/hooks/useTranslation";

interface Animal {
  id: string;
  name: string;
  tag: string;
  in_milk_withdrawal?: boolean;
  withdrawal_until?: string | null;
}

/** What is already saved for this date and shift, per animal. */
export type RecordedQuantities = Record<string, { quantity: string; unit: string }>;

interface BulkAnimalSelectionProps {
  animals: Animal[];
  selectedAnimals: string[];
  animalQuantities: Record<string, string>;
  inputUnit: string;
  density: string;
  onToggleSelection: (animalId: string) => void;
  onUpdateQuantity: (animalId: string, quantity: string) => void;
  /** Animals that already have a record for the chosen date and shift. */
  recorded?: RecordedQuantities;
  /** animal_id -> why the last save refused it (male, sold...). */
  invalid?: Record<string, string>;
}

/**
 * One row per animal, in a single continuous list.
 *
 * The previous version nested a 384px scroll box inside the page and paged 10
 * at a time, so on a phone you scrolled the page, hit a second scroll area, saw
 * three animals at once and had to tap through pages to reach the rest. Rows
 * are now ~52px instead of ~120px and the page owns the only scrollbar.
 */
export default function BulkAnimalSelection({
  animals,
  selectedAnimals,
  animalQuantities,
  inputUnit,
  density,
  onToggleSelection,
  onUpdateQuantity,
  recorded = {},
  invalid = {},
}: BulkAnimalSelectionProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  /** Enter jumps to the next cow's field, like a paper sheet read top to bottom. */
  const focusNext = (current: HTMLInputElement) => {
    const inputs = Array.from(
      listRef.current?.querySelectorAll<HTMLInputElement>("input[data-qty]:not(:disabled)") ?? []
    );
    const next = inputs[inputs.indexOf(current) + 1];
    if (next) {
      next.focus();
      next.select();
    } else {
      current.blur();
    }
  };
  const recordedCount = Object.keys(recorded).filter((id) => animals.some((a) => a.id === id)).length;

  // Client-side: the whole lactating list is already in memory, so filtering
  // costs nothing and keeps working with no connection.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return animals;
    return animals.filter(
      (a) =>
        a.name?.toLowerCase().includes(q) || a.tag?.toLowerCase().includes(q)
    );
  }, [animals, search]);

  const litersOf = (raw: string) =>
    convertToLiters(parseFloat(raw), inputUnit as never, parseFloat(density));

  const { withValue, totalLiters } = useMemo(() => {
    let count = 0;
    let liters = 0;
    for (const id of selectedAnimals) {
      const raw = animalQuantities[id];
      if (raw !== undefined && raw !== "" && !isNaN(parseFloat(raw))) {
        count += 1;
        liters += litersOf(raw);
      }
    }
    return { withValue: count, totalLiters: liters };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAnimals, animalQuantities, inputUnit, density]);

  const unitLabel = inputUnit?.toUpperCase() === "L" ? "L" : inputUnit;
  const showsConversion = inputUnit?.toUpperCase() !== "L";

  return (
    <div className="space-y-3">
      {/* Progress: what is entered so far, without scrolling to the summary */}
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <span className="font-medium">
          {t("milk.selectAnimalsAndQuantities")}
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {t("milk.withValueOfTotal", {
            withValue,
            total: selectedAnimals.length,
          })}{" "}
          · {totalLiters.toFixed(1)} L
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={t("common.searchByNameOrTag")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 pr-11"
        />
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-0 top-1/2 -translate-y-1/2"
            onClick={() => setSearch("")}
            aria-label={t("common.clear")}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {recordedCount > 0 && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success-strong" />
          {t("milk.alreadyRecordedHint", { count: recordedCount })}
        </p>
      )}

      {/* No inner scroll container: the page provides the only scrollbar. */}
      <div ref={listRef} className="divide-y divide-border rounded-lg border">
        {filtered.map((animal) => {
          const isSelected = selectedAnimals.includes(animal.id);
          const raw = animalQuantities[animal.id] ?? "";
          const hasValue = raw !== "" && !isNaN(parseFloat(raw));
          const done = recorded[animal.id];
          const refused = invalid[animal.id];
          return (
            <div
              key={animal.id}
              className={`${refused ? "bg-destructive/5" : ""} ${isSelected ? "" : "opacity-55"}`}
            >
            <div className="flex items-center gap-1.5 px-1.5 py-1.5">
              <button
                type="button"
                onClick={() => onToggleSelection(animal.id)}
                aria-pressed={isSelected}
                aria-label={`${animal.tag} ${animal.name}`}
                // 40px tap target around a 24px box
                className="h-10 w-10 -m-1.5 shrink-0 flex items-center justify-center"
              >
                <span
                  className={`h-6 w-6 rounded border-2 flex items-center justify-center transition-colors ${
                    isSelected
                      ? "bg-primary border-primary text-primary-foreground"
                      : "border-muted-foreground/50"
                  }`}
                >
                  {isSelected && <Check className="h-4 w-4" strokeWidth={3} />}
                </span>
              </button>

              {/* `min-w-0` + a flex child is what actually makes `truncate`
                  work: without it a long name refuses to shrink and shoves the
                  quantity input off the edge of the phone. */}
              <button
                type="button"
                onClick={() => onToggleSelection(animal.id)}
                className="min-w-0 flex-1 flex items-baseline gap-1.5 text-left"
                title={`${animal.tag} ${animal.name}`}
              >
                <span className="font-mono text-xs text-muted-foreground shrink-0">
                  {animal.tag}
                </span>
                <span className="text-sm truncate">{animal.name}</span>
                {animal.in_milk_withdrawal && (
                  <span
                    className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-medium text-warning-strong"
                    title={animal.withdrawal_until ? t("milk.inWithdrawalUntil", { date: formatDateOnly(animal.withdrawal_until) }) : t("milk.inWithdrawal")}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{t("milk.inWithdrawal")}</span>
                  </span>
                )}
                {done && (
                  <span
                    className="shrink-0 inline-flex items-center gap-0.5 text-[11px] text-success-strong"
                    title={t("milk.alreadyRecorded", { quantity: done.quantity, unit: done.unit })}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span className="tabular-nums">{done.quantity}</span>
                  </span>
                )}
              </button>

              <Input
                type="text"
                inputMode="decimal"
                enterKeyHint="next"
                autoComplete="off"
                data-qty
                disabled={!isSelected}
                aria-label={t("milk.quantityFor", { animal: `${animal.tag} ${animal.name ?? ""}`.trim() })}
                value={raw}
                onChange={(e) =>
                  // Starts empty, not "0"; a comma is the decimal point on a
                  // Spanish keyboard, stored as a dot for the maths downstream.
                  onUpdateQuantity(animal.id, sanitizeDecimalInput(e.target.value).replace(",", "."))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    focusNext(e.currentTarget);
                  }
                }}
                className={`w-20 h-10 px-2 text-right shrink-0 tabular-nums ${
                  !refused && hasValue ? "border-primary/60" : ""
                }`}
                aria-invalid={!!refused}
              />
              <span className="w-5 shrink-0 text-xs text-muted-foreground">
                {unitLabel}
              </span>
            </div>
            {refused && (
              <p role="alert" className="flex items-start gap-1 px-2 pb-1.5 text-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0" />
                {refused}
              </p>
            )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="text-center py-6 text-muted-foreground text-sm">
            {search ? t("common.noResults") : t("common.noAnimalsAvailable")}
          </div>
        )}
      </div>

      {/* Only meaningful when the entered unit is not litres */}
      {showsConversion && totalLiters > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          ≈ {totalLiters.toFixed(1)} L
        </p>
      )}

      {search && (
        <p className="text-xs text-muted-foreground">
          {t("common.showingFiltered", {
            shown: filtered.length,
            total: animals.length,
          })}
        </p>
      )}
    </div>
  );
}
