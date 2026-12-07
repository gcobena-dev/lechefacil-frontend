import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import {
  CMT_SCORES,
  QUARTERS,
  createUdderTest,
  type CmtScore,
  type UdderMethod,
  type UdderQuarter,
} from "@/services/udderTests";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { getApiErrorMessage } from "@/utils/errors";
import { invalidateUdderQueries } from "@/lib/queryInvalidation";

/** Selected look of each CMT score: N/T are negative, 1–3 increasingly positive. */
const SCORE_ON: Record<CmtScore, string> = {
  N: "bg-success text-success-foreground border-success",
  T: "bg-info text-info-foreground border-info",
  "1": "bg-warning/70 text-warning-foreground border-warning",
  "2": "bg-warning text-warning-foreground border-warning",
  "3": "bg-destructive text-destructive-foreground border-destructive",
};

interface Props {
  animalId: string;
  onDone?: () => void;
}

/**
 * Udder test with a quick CMT selector: one row per quarter, tap N/T/1/2/3.
 * Tapping the selected score again clears it. The cell count (CCS) is optional
 * with CMT and the main result with the CCS method.
 */
export default function UdderTestForm({ animalId, onDone }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [testedOn, setTestedOn] = useState(getTodayLocalDateString());
  const [method, setMethod] = useState<UdderMethod>("CMT");
  const [quarters, setQuarters] = useState<Partial<Record<UdderQuarter, CmtScore>>>({});
  const [scc, setScc] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: createUdderTest,
    onSuccess: () => {
      void invalidateUdderQueries(queryClient);
      toast({ title: t("udder.saved") });
      onDone?.();
    },
    onError: (e) => {
      toast({ variant: "destructive", title: t("udder.saveError"), description: getApiErrorMessage(e, t("udder.saveError")) });
    },
  });

  const setScore = (q: UdderQuarter, score: CmtScore) =>
    setQuarters((prev) => {
      const next = { ...prev };
      if (next[q] === score) delete next[q];
      else next[q] = score;
      return next;
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const sccNum = scc.trim() ? Number(scc) : null;
    if (Object.keys(quarters).length === 0 && (sccNum == null || !Number.isFinite(sccNum))) {
      setError(t("udder.needResult"));
      return;
    }
    setError(null);
    mutation.mutate({
      animal_id: animalId,
      tested_on: testedOn,
      method,
      quarters,
      scc: sccNum != null && Number.isFinite(sccNum) ? Math.round(sccNum) : null,
      notes: notes.trim() || null,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border p-3 sm:p-4" aria-label={t("udder.registerTest")}>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="udder-date">{t("udder.testedOn")}</Label>
          <Input
            id="udder-date"
            type="date"
            value={testedOn}
            max={getTodayLocalDateString()}
            onChange={(e) => setTestedOn(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t("udder.method")}</Label>
          <Select value={method} onValueChange={(v) => setMethod(v as UdderMethod)}>
            <SelectTrigger aria-label={t("udder.method")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CMT">{t("udder.methodCMT")}</SelectItem>
              <SelectItem value="CCS">{t("udder.methodCCS")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {method === "CMT" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label>{t("udder.quartersLabel")}</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setQuarters({ AI: "N", AD: "N", PI: "N", PD: "N" })}
            >
              {t("udder.allNegative")}
            </Button>
          </div>
          <div className="space-y-1.5">
            {QUARTERS.map((q) => (
              <div key={q} className="flex items-center gap-2" role="radiogroup" aria-label={t(`udder.quarterLong.${q}`)}>
                <span className="w-8 shrink-0 text-sm font-semibold" title={t(`udder.quarterLong.${q}`)}>
                  {t(`udder.quarter.${q}`)}
                </span>
                <div className="grid flex-1 grid-cols-5 gap-1">
                  {CMT_SCORES.map((score) => {
                    const on = quarters[q] === score;
                    return (
                      <button
                        key={score}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={`${t(`udder.quarterLong.${q}`)}: ${t(`udder.score.${score}`)}`}
                        title={t(`udder.score.${score}`)}
                        onClick={() => setScore(q, score)}
                        className={cn(
                          "h-10 rounded-md border text-sm font-semibold transition-colors",
                          on ? SCORE_ON[score] : "bg-background hover:bg-muted"
                        )}
                      >
                        {score}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("udder.quartersHint")}</p>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="udder-scc">{method === "CCS" ? t("udder.scc") : t("udder.sccOptional")}</Label>
        <Input
          id="udder-scc"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={scc}
          onChange={(e) => setScc(e.target.value.replace(/[^\d]/g, ""))}
          placeholder="200"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="udder-notes">{t("udder.notes")}</Label>
        <Textarea id="udder-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onDone && (
          <Button type="button" variant="outline" onClick={onDone}>
            {t("udder.cancel")}
          </Button>
        )}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? t("udder.saving") : t("udder.save")}
        </Button>
      </div>
    </form>
  );
}
