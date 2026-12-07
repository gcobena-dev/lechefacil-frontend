import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Calculator, CheckCircle, ChevronDown, SlidersHorizontal } from "lucide-react";
import { convertToLiters } from "@/utils/milk";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { useTranslation } from "@/hooks/useTranslation";
import BulkAnimalSelection, { type RecordedQuantities } from "./BulkAnimalSelection";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { formatDateOnly, parseDecimal, sanitizeDecimalInput } from "@/utils/format";
import SearchableAnimalSelect from "./SearchableAnimalSelect";
import ConfigurationInfo from "./ConfigurationInfo";
import OcrPhotoUpload from "./OcrPhotoUpload";
import DeviceSyncButton from "./DeviceSyncButton";
import type { MilkCollectionFormData } from "@/hooks/useMilkCollectionForm";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface Animal {
  id: string;
  name: string;
  tag: string;
  in_milk_withdrawal?: boolean;
  withdrawal_until?: string | null;
}

interface Buyer {
  id: string;
  name: string;
}

interface MilkProductionFormProps {
  formData: MilkCollectionFormData;
  isBulkMode: boolean;
  selectedAnimals: string[];
  animalQuantities: Record<string, string>;
  activeAnimals: Animal[];
  // Server-side animals pagination (optional)
  buyers: Buyer[];
  effectivePrice?: number;
  creating: boolean;
  creatingBulk: boolean;
  onFormDataChange: (data: Partial<MilkCollectionFormData>) => void;
  onBulkModeChange: (isBulk: boolean) => void;
  onToggleAnimalSelection: (animalId: string) => void;
  onUpdateAnimalQuantity: (animalId: string, quantity: string) => void;
  onSubmit: () => void;
  ocrResetKey?: string | number;
  recordedQuantities?: RecordedQuantities;
  /** animal_id -> why the API refused it in the last bulk save. */
  invalidAnimals?: Record<string, string>;
}

interface OcrResult {
  animalId: string | null;
  animalName: string;
  liters: number;
  matchConfidence: number;
  extractedName: string;
  suggestions?: Array<{ animalId: string; name: string; similarity: number }>;
}

export default function MilkProductionForm({
  formData,
  isBulkMode,
  selectedAnimals,
  animalQuantities,
  activeAnimals,
  buyers,
  effectivePrice,
  creating,
  creatingBulk,
  onFormDataChange,
  onBulkModeChange,
  onToggleAnimalSelection,
  onUpdateAnimalQuantity,
  onSubmit,
  ocrResetKey,
  recordedQuantities,
  invalidAnimals,
}: MilkProductionFormProps) {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  const todayStr = getTodayLocalDateString();
  // Field errors appear after the first submit attempt, next to the field
  const [triedSubmit, setTriedSubmit] = useState(false);
  // A finished save clears the form: forget the attempt so the emptied
  // fields don't light up as errors.
  const saving = creating || creatingBulk;
  const [wasSaving, setWasSaving] = useState(saving);
  if (wasSaving !== saving) {
    setWasSaving(saving);
    if (!saving) setTriedSubmit(false);
  }
  const singleQty = parseFloat(formData.inputValue);
  const quantityError = triedSubmit && !isBulkMode && !(singleQty > 0) ? t("milk.quantityRequired") : null;
  const animalError = triedSubmit && !isBulkMode && !formData.animalId ? t("milk.animalRequired") : null;
  const withdrawalCount = activeAnimals.filter((a) => a.in_milk_withdrawal && selectedAnimals.includes(a.id)).length;
  const singleAnimal = !isBulkMode && formData.animalId ? activeAnimals.find((a) => a.id === formData.animalId) : undefined;

  // The price is per litre; when milk is weighed, also say what one weighed
  // unit is worth so "0,49 por litro" is not read as "per pound".
  const unitCode = (formData.inputUnit || "L").toUpperCase();
  const unitShort = unitCode === "LB" ? "lb" : unitCode === "KG" ? "kg" : "L";
  const pricePerUnit =
    effectivePrice !== undefined && unitCode !== "L"
      ? effectivePrice * convertToLiters(1, unitCode as never, parseFloat(formData.density))
      : undefined;
  const priceText =
    effectivePrice !== undefined ? `${formatCurrency(effectivePrice)}/L` : t("milk.notConfigured");

  const calculatedLiters = formData.inputValue ?
    convertToLiters(parseFloat(formData.inputValue), formData.inputUnit as any, parseFloat(formData.density)) : 0;

  const bulkCalculatedTotal = Object.values(animalQuantities).reduce((sum, quantity) => {
    return sum + (quantity ? convertToLiters(parseFloat(quantity), formData.inputUnit as any, parseFloat(formData.density)) : 0);
  }, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTriedSubmit(true);
    onSubmit();
  };

  const handleOcrResults = (results: OcrResult[]) => {
    // Auto-fill quantities based on OCR results
    results.forEach((result) => {
      if (result.animalId && result.matchConfidence > 0.7) {
        // Only auto-fill if confidence is high enough
        // Convert liters to the current input unit
        const quantity = result.liters.toString();
        onUpdateAnimalQuantity(result.animalId, quantity);

        // Ensure animal is selected
        if (!selectedAnimals.includes(result.animalId)) {
          onToggleAnimalSelection(result.animalId);
        }
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("milk.milkingData")}</CardTitle>
      </CardHeader>
      {/* Tighter gutters on phones: 24px of padding each side is a lot of
          screen when the row has to fit a name, an input and a unit. */}
      <CardContent className="px-3 sm:px-6">
        <div className="space-y-6">
          {/* Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 md:p-4 bg-muted rounded-lg">
            <Label htmlFor="bulkMode" className="text-sm md:text-base">{t("milk.registrationMode")}</Label>
            <div className="flex items-center gap-2">
              <span className={!isBulkMode ? "font-medium" : ""}>{t("milk.individual")}</span>
              <Switch id="bulkMode" checked={isBulkMode} onCheckedChange={onBulkModeChange} />
              <span className={isBulkMode ? "font-medium" : ""}>{t("milk.bulk")}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="date">{t("common.date")}</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => onFormDataChange({ date: e.target.value })}
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  max={todayStr}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="shift">{t("milk.shift")}</Label>
                <Select value={formData.shift} onValueChange={(value) => onFormDataChange({ shift: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AM">{t("milk.morning")}</SelectItem>
                    <SelectItem value="PM">{t("milk.evening")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!isBulkMode ? (
              /* Individual Mode */
              <div className="space-y-2">
                <Label htmlFor="animal">{t("milk.animal")}</Label>
                <SearchableAnimalSelect
                  value={formData.animalId}
                  onValueChange={(value) => onFormDataChange({ animalId: value })}
                  placeholder={t("common.selectAnimal")}
                />
                {animalError && <p className="text-xs text-destructive">{animalError}</p>}
                {singleAnimal?.in_milk_withdrawal && (
                  <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-warning" />
                    <span>
                      {singleAnimal.withdrawal_until
                        ? t("milk.inWithdrawalUntil", { date: formatDateOnly(singleAnimal.withdrawal_until) })
                        : t("milk.withdrawalWarning", { count: 1 })}
                    </span>
                  </div>
                )}
                {formData.animalId && recordedQuantities?.[formData.animalId] && (
                  <p className="text-xs text-warning">
                    {t("milk.alreadyRecorded", recordedQuantities[formData.animalId])}
                  </p>
                )}
              </div>
            ) : (
              /* Bulk Mode */
              <div className="space-y-4">
                {/* OCR Photo Upload */}
                <OcrPhotoUpload
                  key={String(ocrResetKey ?? '')}
                  onResultsProcessed={handleOcrResults}
                  disabled={creating || creatingBulk}
                  resetKey={ocrResetKey}
                />

                <DeviceSyncButton
                  disabled={creating || creatingBulk}
                  density={parseDecimal(formData.density)}
                  date={formData.date}
                />

                {withdrawalCount > 0 && (
                  <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-warning" />
                    <span>{t("milk.withdrawalWarning", { count: withdrawalCount })}</span>
                  </div>
                )}

                {/* Bulk Animal Selection */}
                <BulkAnimalSelection
                  recorded={recordedQuantities}
                  invalid={invalidAnimals}
                  animals={activeAnimals}
                  selectedAnimals={selectedAnimals}
                  animalQuantities={animalQuantities}
                  inputUnit={formData.inputUnit}
                  density={formData.density}
                  onToggleSelection={onToggleAnimalSelection}
                  onUpdateQuantity={onUpdateAnimalQuantity}
                />
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              {!isBulkMode && (
                <div className="space-y-2">
                  <Label htmlFor="inputValue">{t("common.quantity")}</Label>
                  <Input
                    id="inputValue"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={formData.inputValue}
                    onChange={(e) =>
                      onFormDataChange({ inputValue: sanitizeDecimalInput(e.target.value).replace(",", ".") })
                    }
                    aria-invalid={!!quantityError}
                    aria-describedby={quantityError ? "inputValue-error" : undefined}
                  />
                  {quantityError && <p id="inputValue-error" className="text-xs text-destructive">{quantityError}</p>}
                </div>
              )}

              {/* Desktop (md+) secondary info always visible */}
              <div className="hidden md:block md:col-span-2">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>{t("milk.priceLabel")}</Label>
                    <div className="p-3 bg-muted rounded-md">
                      <p className="text-sm font-medium">{priceText}</p>
                      {pricePerUnit !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          {t("milk.pricePerUnitHint", { price: formatCurrency(pricePerUnit), unit: unitShort })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>{t("milk.unit")}</Label>
                    <div className="p-3 bg-muted rounded-md">
                      <p className="text-sm font-medium">
                        {formData.inputUnit === 'L' ? t('milk.litersL') : formData.inputUnit === 'KG' ? t('milk.kilogramsKG') : t('milk.poundsLB')}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>{t("milk.density")}</Label>
                    <div className="p-3 bg-muted rounded-md">
                      <p className="text-sm font-medium">{formData.density} (kg/m³)</p>
                    </div>
                  </div>
                </div>
              </div>
              {/* Desktop (md+) buyer in remaining column when bulk mode (fills the empty spot) */}
              {isBulkMode && (
                <div className="hidden md:block">
                  <div className="space-y-2">
                    <Label>{t("milk.buyerText")}</Label>
                    <div className="p-3 bg-muted rounded-md">
                      <p className="text-sm font-medium">
                        {formData.buyerId ? buyers.find(b => b.id === formData.buyerId)?.name || t('milk.notFound') : t('milk.notConfigured')}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {((!isBulkMode && formData.inputValue) || (isBulkMode && bulkCalculatedTotal > 0)) && (
              <Card className="bg-accent/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <Calculator className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">{t("milk.automaticConversion")}</p>
                      {!isBulkMode ? (
                        <p className="text-sm text-muted-foreground">
                          {formData.inputValue} {formData.inputUnit} =
                          <span className="font-medium text-primary ml-1">
                            {calculatedLiters.toFixed(2)} L
                          </span>
                        </p>
                      ) : (
                        <div className="text-sm text-muted-foreground">
                          <p>
                            <span className="font-medium text-primary">
                              {t("milk.total")}: {bulkCalculatedTotal.toFixed(2)} L
                            </span>
                          </p>
                          <p className="text-xs mt-1">
                            {Object.entries(animalQuantities).filter(([_, quantity]) => quantity).length} {t("milk.animalsWithProduction")}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Mobile (sm) collapsible for secondary fields */}
            <div className="md:hidden">
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button variant="outline" className="w-full justify-between">
                    <span className="flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4" /> {t('milk.additionalOptions')}
                    </span>
                    <ChevronDown className="h-4 w-4 opacity-70" />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 pt-4">
                  <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label>{t("milk.priceLabel")}</Label>
                      <div className="p-3 bg-muted rounded-md">
                        <p className="text-sm font-medium">{priceText}</p>
                        {pricePerUnit !== undefined && (
                          <p className="text-xs text-muted-foreground">
                            {t("milk.pricePerUnitHint", { price: formatCurrency(pricePerUnit), unit: unitShort })}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{t("milk.unit")}</Label>
                      <div className="p-3 bg-muted rounded-md">
                        <p className="text-sm font-medium">
                          {formData.inputUnit === 'L' ? t('milk.litersL') : formData.inputUnit === 'KG' ? t('milk.kilogramsKG') : t('milk.poundsLB')}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{t("milk.density")}</Label>
                      <div className="p-3 bg-muted rounded-md">
                        <p className="text-sm font-medium">{formData.density} (kg/m³)</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>{t("milk.buyerText")}</Label>
                    <div className="p-3 bg-muted rounded-md">
                      <p className="text-sm font-medium">
                        {formData.buyerId ? buyers.find(b => b.id === formData.buyerId)?.name || t('milk.notFound') : t('milk.notConfigured')}
                      </p>
                    </div>
                  </div>

                  <ConfigurationInfo />

                  <div className="space-y-2">
                    <Label htmlFor="notes">{t("milk.optionalNotes")}</Label>
                    <Textarea
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => onFormDataChange({ notes: e.target.value })}
                      placeholder={t("common.milkingNotes")}
                      rows={2}
                    />
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>

            {/* Desktop (md+) buyer, config info and notes */}
            <div className="hidden md:block space-y-4">
              {!isBulkMode && (
                <div className="space-y-2">
                  <Label>{t("milk.buyerText")}</Label>
                  <div className="p-3 bg-muted rounded-md">
                    <p className="text-sm font-medium">
                      {formData.buyerId ? buyers.find(b => b.id === formData.buyerId)?.name || t('milk.notFound') : t('milk.notConfigured')}
                    </p>
                  </div>
                </div>
              )}

              <ConfigurationInfo />

              <div className="space-y-2">
                <Label htmlFor="notes">{t("milk.optionalNotes")}</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => onFormDataChange({ notes: e.target.value })}
                  placeholder={t("common.milkingNotes")}
                  rows={2}
                />
              </div>
            </div>

            <Button type="submit" className="w-full px-4" size="lg" disabled={creating || creatingBulk}>
              <CheckCircle className="w-4 h-4 mr-2" />
              {creating || creatingBulk ? t('milk.saving') : t('milk.registerBulkProduction')}
            </Button>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
