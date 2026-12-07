import { useState, useCallback, useEffect, useMemo } from "react";
import { Loader2, CheckCircle, AlertCircle, Info, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useTranslation } from "@/hooks/useTranslation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  fetchAllPendingRecords,
  matchDeviceRecords,
  markAsImported,
  type DeviceRecord,
  type MatchedDeviceRecord,
  type UnmatchedDeviceRecord,
} from "@/services/deviceSync";
import { fetchAllLactatingAnimals } from "@/services/animals";
import { convertToLiters } from "@/utils/milk";

interface OcrResult {
  animalId: string | null;
  animalName: string;
  liters: number;
  matchConfidence: number;
  extractedName: string;
}

interface DeviceSyncWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onResultsProcessed: (results: OcrResult[]) => void;
  inputUnit: string;
  density: number;
  date: string;
}

type WizardStep = "loading" | "result" | "error" | "empty";

export default function DeviceSyncWizard({
  open,
  onOpenChange,
  onResultsProcessed,
  inputUnit,
  density,
  date,
}: DeviceSyncWizardProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<WizardStep>("loading");
  const [error, setError] = useState<string | null>(null);
  const [matched, setMatched] = useState<MatchedDeviceRecord[]>([]);
  const [unmatched, setUnmatched] = useState<UnmatchedDeviceRecord[]>([]);
  const [records, setRecords] = useState<DeviceRecord[]>([]);

  const doFetch = useCallback(async () => {
    setStep("loading");
    setError(null);

    try {
      const pendingRecords = await fetchAllPendingRecords(date);

      if (pendingRecords.length === 0) {
        setStep("empty");
        return;
      }

      setRecords(pendingRecords);

      const allAnimals = await fetchAllLactatingAnimals();
      const result = matchDeviceRecords(pendingRecords, allAnimals);

      setMatched(result.matched);
      setUnmatched(result.unmatched);
      setStep("result");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t("devices.syncFetchError"));
      setStep("error");
    }
  }, [date]);

  useEffect(() => {
    if (open) doFetch();
  }, [open, doFetch]);

  const handleImport = useCallback(() => {
    const ocrResults: OcrResult[] = matched.map((m) => ({
      animalId: m.animalId,
      animalName: m.animalName,
      liters: m.quantity,
      matchConfidence: 1,
      extractedName: m.tag,
    }));

    // Mark as imported
    markAsImported(records.map((r) => r.id));

    onResultsProcessed(ocrResults);
    onOpenChange(false);
  }, [matched, records, onResultsProcessed, onOpenChange]);

  const [sortField, setSortField] = useState<"tag" | "quantity">("tag");
  const [sortAsc, setSortAsc] = useState(true);

  const sortedMatched = useMemo(() => {
    const sorted = [...matched].sort((a, b) => {
      if (sortField === "tag") {
        return a.tag.localeCompare(b.tag, undefined, { numeric: true });
      }
      return a.quantity - b.quantity;
    });
    return sortAsc ? sorted : sorted.reverse();
  }, [matched, sortField, sortAsc]);

  const handleSort = (field: "tag" | "quantity") => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const totals = useMemo(() => {
    const totalWeight = matched.reduce((sum, m) => sum + m.quantity, 0);
    const unit = inputUnit.toUpperCase() as "L" | "KG" | "LB";
    const totalLiters = convertToLiters(totalWeight, unit, density);
    return { totalWeight, totalLiters };
  }, [matched, inputUnit, density]);

  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("devices.importFromScale")}</DialogTitle>
          <DialogDescription className="sr-only">
            {t("devices.importFromScaleDesc")}
          </DialogDescription>
        </DialogHeader>

        {/* Loading */}
        {step === "loading" && (
          <div className="flex items-center justify-center gap-3 py-6">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">
              {t("devices.syncLoading")}
            </span>
          </div>
        )}

        {/* Empty */}
        {step === "empty" && (
          <div className="space-y-4">
            <Alert className="border-info/20 bg-info/10 text-foreground">
              <Info className="h-4 w-4 text-info" />
              <AlertDescription className="text-info">
                {t("devices.syncEmpty")}
              </AlertDescription>
            </Alert>
            <div className="flex justify-end">
              <Button onClick={handleClose}>{t("common.close")}</Button>
            </div>
          </div>
        )}

        {/* Error */}
        {step === "error" && (
          <div className="space-y-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={handleClose}>
                {t("milk.cancelLabel")}
              </Button>
              <Button onClick={doFetch}>{t("common.retry")}</Button>
            </div>
          </div>
        )}

        {/* Results */}
        {step === "result" && (
          <div className="space-y-4">
            <Alert className="border-success/20 bg-success/10 text-foreground">
              <CheckCircle className="h-4 w-4 text-success" />
              <AlertDescription className="text-success">
                {t("devices.syncMatched", { count: matched.length })}
                <span className="block text-xs mt-1">
                  {t("milk.total")}: {totals.totalWeight.toFixed(2)} {inputUnit.toUpperCase()}
                  {inputUnit.toUpperCase() !== "L" && (
                    <span className="text-success ml-1">
                      ({totals.totalLiters.toFixed(2)} L)
                    </span>
                  )}
                </span>
              </AlertDescription>
            </Alert>

            {/* Matched list */}
            {matched.length > 0 && (
              <div>
                <div className="flex justify-between text-xs font-medium text-muted-foreground px-2 py-1 border-b">
                  <button type="button" className="flex items-center gap-1 hover:text-foreground" onClick={() => handleSort("tag")}>
                    {t("milk.animal")}
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                  <button type="button" className="flex items-center gap-1 hover:text-foreground" onClick={() => handleSort("quantity")}>
                    {t("devices.syncWeight")}
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1 mt-1">
                  {sortedMatched.map((m) => (
                    <div
                      key={m.animalId}
                      className="flex justify-between text-sm px-2 py-1 bg-muted rounded"
                    >
                      <span className="font-medium">{m.tag} - {m.animalName}</span>
                      <span>
                        {Number(m.quantity).toFixed(2)} {inputUnit.toUpperCase()}
                        {inputUnit.toUpperCase() !== "L" && (
                          <span className="text-muted-foreground ml-1">
                            ({convertToLiters(m.quantity, inputUnit.toUpperCase() as "L" | "KG" | "LB", density).toFixed(2)} L)
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Unmatched warning */}
            {unmatched.length > 0 && (
              <Alert className="border-warning/25 bg-warning/10 text-foreground">
                <AlertCircle className="h-4 w-4 text-warning" />
                <AlertDescription className="text-warning text-xs">
                  {t("devices.syncUnmatched", { count: unmatched.length })}{" "}
                  {unmatched.map((u) => u.codigo).join(", ")}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={handleClose}>
                {t("milk.cancelLabel")}
              </Button>
              {matched.length > 0 && (
                <Button onClick={handleImport}>
                  {t("devices.syncImport", { count: matched.length })}
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
