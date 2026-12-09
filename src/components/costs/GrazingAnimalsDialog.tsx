import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { LogOut, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import {
  deleteGrazingStay,
  exitGrazingStays,
  listGrazingStays,
  type GrazingContract,
  type GrazingStay,
} from "@/services/grazing";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import GrazingAnimalPicker from "./GrazingAnimalPicker";

interface Props {
  contract: GrazingContract;
  onClose: () => void;
}

/** The animals on a per-head pasture: add many at once, take several out on a date. */
export default function GrazingAnimalsDialog({ contract, onClose }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const today = getTodayLocalDateString();
  const [picking, setPicking] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [exiting, setExiting] = useState(false);
  const [exitDate, setExitDate] = useState(today);

  const { data: stays = [], isLoading, error } = useQuery({
    queryKey: ["grazing", "stays", contract.id],
    queryFn: () => listGrazingStays(contract.id),
  });
  const open = stays.filter((s) => !s.end_date);
  const left = stays.filter((s) => s.end_date);
  const onPasture = useMemo(() => new Set(open.map((s) => s.animal_id)), [open]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["grazing"] });
    qc.invalidateQueries({ queryKey: ["reports", "margin"] });
  };
  const exitMutation = useMutation({
    mutationFn: () => exitGrazingStays(contract.id, { stay_ids: checked, end_date: exitDate }),
    onSuccess: () => {
      refresh();
      toast.success(t("costs.grazing.exited"));
      setChecked([]);
      setExiting(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("costs.grazing.saveError"))),
  });
  const removeMutation = useMutation({
    mutationFn: (stayId: string) => deleteGrazingStay(contract.id, stayId),
    onSuccess: () => {
      refresh();
      toast.success(t("costs.grazing.stayRemoved"));
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("costs.grazing.saveError"))),
  });

  const toggle = (id: string) =>
    setChecked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allChecked = open.length > 0 && open.every((s) => checked.includes(s.id));
  const latestEntry = open.filter((s) => checked.includes(s.id)).reduce((m, s) => (s.start_date > m ? s.start_date : m), "");
  const exitInvalid = !exitDate || (!!latestEntry && exitDate < latestEntry);

  const row = (s: GrazingStay, selectable: boolean) => (
    <li key={s.id} className="flex min-h-11 items-center gap-3 px-3 py-2 text-sm">
      {selectable && <Checkbox checked={checked.includes(s.id)} onCheckedChange={() => toggle(s.id)} aria-label={s.tag ?? ""} />}
      <Link to={`/animals/${s.animal_id}`} className="min-w-0 flex-1 truncate hover:underline">
        <span className="font-medium">{s.tag ?? "—"}</span>
        {s.name && <span className="text-muted-foreground"> · {s.name}</span>}
      </Link>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {s.end_date
          ? t("costs.grazing.stayed", { from: formatDateOnly(s.start_date), to: formatDateOnly(s.end_date) })
          : t("costs.grazing.since", { date: formatDateOnly(s.start_date) })}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:text-destructive"
        aria-label={t("costs.grazing.removeStay")}
        title={t("costs.grazing.removeStay")}
        disabled={removeMutation.isPending}
        onClick={() => removeMutation.mutate(s.id)}
      >
        <Trash2 />
      </Button>
    </li>
  );

  return (
    <>
      <Dialog open={!picking} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("costs.grazing.animalsTitle", { name: contract.name })}</DialogTitle>
            <DialogDescription>{t("costs.grazing.animalsDescription")}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setPicking(true)}>
              <Plus />
              {t("costs.grazing.addAnimals")}
            </Button>
            {open.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => setChecked(allChecked ? [] : open.map((s) => s.id))}>
                {allChecked ? t("costs.grazing.none") : t("costs.grazing.all")}
              </Button>
            )}
            {checked.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => setExiting(true)}>
                <LogOut />
                {t("costs.grazing.exit", { count: checked.length })}
              </Button>
            )}
          </div>

          {exiting && (
            <div className="space-y-3 rounded-control border bg-muted/40 p-3">
              <Field
                label={t("costs.grazing.exitDate")}
                htmlFor="grazing-exit"
                hint={t("costs.grazing.exitDescription", { count: checked.length })}
              >
                <DateInput
                  id="grazing-exit"
                  value={exitDate}
                  min={latestEntry || undefined}
                  aria-invalid={exitInvalid}
                  onChange={(e) => setExitDate(e.target.value)}
                />
              </Field>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setExiting(false)}>
                  {t("common.cancel")}
                </Button>
                <Button size="sm" disabled={exitInvalid || exitMutation.isPending} onClick={() => exitMutation.mutate()}>
                  {exitMutation.isPending ? t("common.saving") : t("costs.grazing.exitTitle")}
                </Button>
              </div>
            </div>
          )}

          {error ? (
            <p className="text-sm text-destructive">{getApiErrorMessage(error, t("costs.grazing.loadError"))}</p>
          ) : isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : stays.length === 0 ? (
            <EmptyState size="sm" title={t("costs.grazing.noAnimals")} className="rounded-lg border border-dashed" />
          ) : (
            <div className="max-h-[50vh] space-y-3 overflow-y-auto overscroll-contain">
              {open.length > 0 && (
                <section className="space-y-1">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("costs.grazing.onPasture")} · {open.length}
                  </h3>
                  <ul className="divide-y rounded-lg border">{open.map((s) => row(s, true))}</ul>
                </section>
              )}
              {left.length > 0 && (
                <section className="space-y-1">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("costs.grazing.left")} · {left.length}
                  </h3>
                  <ul className="divide-y rounded-lg border">{left.map((s) => row(s, false))}</ul>
                </section>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {picking && <GrazingAnimalPicker contract={contract} onPasture={onPasture} onClose={() => setPicking(false)} />}
    </>
  );
}
