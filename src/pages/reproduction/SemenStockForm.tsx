import { normalizeDecimalInput } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import {
  useCreateSemenStock,
  useSemenStockById,
  useUpdateSemenStock,
  useSire,
  useSemenAutocompleteValues,
} from "@/hooks/useReproduction";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { SireSelector } from "@/components/reproduction/SireSelector";
import { Autocomplete } from "@/components/ui/autocomplete";

export default function SemenStockForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;

  const createMutation = useCreateSemenStock();
  const updateMutation = useUpdateSemenStock();
  const { data: existing, isLoading: isLoadingExisting } = useSemenStockById(id);
  const { data: autocomplete } = useSemenAutocompleteValues();

  const [sireId, setSireId] = useState("");
  const [initialQuantity, setInitialQuantity] = useState("");
  const [currentQuantity, setCurrentQuantity] = useState("");
  const [batchCode, setBatchCode] = useState("");
  const [tankId, setTankId] = useState("");
  const [canisterPosition, setCanisterPosition] = useState("");
  const [supplier, setSupplier] = useState("");
  const [costPerStraw, setCostPerStraw] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [notes, setNotes] = useState("");

  const { data: editingSire } = useSire(isEdit ? sireId : undefined);

  useEffect(() => {
    if (!isEdit || !existing) return;
    setSireId(existing.sire_catalog_id);
    setInitialQuantity(String(existing.initial_quantity));
    setCurrentQuantity(String(existing.current_quantity));
    setBatchCode(existing.batch_code ?? "");
    setTankId(existing.tank_id ?? "");
    setCanisterPosition(existing.canister_position ?? "");
    setSupplier(existing.supplier ?? "");
    setCostPerStraw(
      existing.cost_per_straw !== null && existing.cost_per_straw !== undefined
        ? String(existing.cost_per_straw)
        : ""
    );
    setCurrency(existing.currency || "USD");
    setPurchaseDate(existing.purchase_date ?? "");
    setExpiryDate(existing.expiry_date ?? "");
    setNotes(existing.notes ?? "");
  }, [isEdit, existing]);

  const mutation = isEdit ? updateMutation : createMutation;

  const handleSubmit = async () => {
    try {
      if (isEdit) {
        if (!id) return;
        await updateMutation.mutateAsync({
          id,
          payload: {
            batch_code: batchCode.trim() || null,
            tank_id: tankId.trim() || null,
            canister_position: canisterPosition.trim() || null,
            current_quantity: currentQuantity ? parseInt(currentQuantity) : undefined,
            supplier: supplier.trim() || null,
            cost_per_straw: costPerStraw ? parseFloat(costPerStraw) : null,
            currency,
            purchase_date: purchaseDate || null,
            expiry_date: expiryDate || null,
            notes: notes.trim() || null,
          },
        });
        toast({ title: t("reproduction.stockUpdated") });
      } else {
        if (!sireId || !initialQuantity) return;
        await createMutation.mutateAsync({
          sire_catalog_id: sireId,
          initial_quantity: parseInt(initialQuantity),
          batch_code: batchCode.trim() || null,
          tank_id: tankId.trim() || null,
          canister_position: canisterPosition.trim() || null,
          supplier: supplier.trim() || null,
          cost_per_straw: costPerStraw ? parseFloat(costPerStraw) : null,
          currency,
          purchase_date: purchaseDate || null,
          expiry_date: expiryDate || null,
          notes: notes.trim() || null,
        });
        toast({ title: t("reproduction.stockAdded") });
      }
      navigate("/reproduction/semen");
    } catch (e) {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(e, t("common.errorOccurred")),
        variant: "destructive",
      });
    }
  };

  const title = isEdit ? t("reproduction.editStock") : t("reproduction.addStock");
  const submitDisabled = isEdit
    ? mutation.isPending || isLoadingExisting
    : !sireId || !initialQuantity || mutation.isPending;

  return (
    <Page width="narrow">
      <PageHeader title={title} back backLabel={t("common.back")} />

      <Card>
        <CardContent className="space-y-4 pt-[var(--card-p)]">
          {/* Sire */}
          <Field label={t("reproduction.selectSire")} htmlFor={isEdit ? "stock-sire" : undefined} required>
            {isEdit ? (
              <Input
                id="stock-sire"
                value={
                  editingSire
                    ? editingSire.short_code
                      ? `${editingSire.name} (${editingSire.short_code})`
                      : editingSire.name
                    : ""
                }
                disabled
                readOnly
              />
            ) : (
              <SireSelector value={sireId} onValueChange={setSireId} />
            )}
          </Field>

          <FieldGrid>
            {/* Quantity */}
            {isEdit ? (
              <>
                <Field label={t("reproduction.initialQuantity")} htmlFor="stock-initial">
                  <Input
                    id="stock-initial"
                    type="number"
                    value={initialQuantity}
                    disabled
                    readOnly
                  />
                </Field>
                <Field label={t("reproduction.currentQuantity")} htmlFor="stock-current">
                  <Input
                    id="stock-current"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={currentQuantity}
                    onChange={(e) => setCurrentQuantity(e.target.value)}
                  />
                </Field>
              </>
            ) : (
              <Field label={t("reproduction.initialQuantity")} htmlFor="stock-initial" required>
                <Input
                  id="stock-initial"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={initialQuantity}
                  onChange={(e) => setInitialQuantity(e.target.value)}
                />
              </Field>
            )}

            {/* Batch Code */}
            <Field label={t("reproduction.batchCode")} className={isEdit ? "sm:col-span-2" : undefined}>
              <Autocomplete
                value={batchCode}
                onChange={setBatchCode}
                suggestions={autocomplete?.batch_codes ?? []}
                placeholder={t("reproduction.batchCodePlaceholder")}
              />
            </Field>

            {/* Tank & Position */}
            <Field label={t("reproduction.tankId")}>
              <Autocomplete
                value={tankId}
                onChange={setTankId}
                suggestions={autocomplete?.tank_ids ?? []}
                placeholder={t("reproduction.tankIdPlaceholder")}
              />
            </Field>
            <Field label={t("reproduction.canisterPosition")}>
              <Autocomplete
                value={canisterPosition}
                onChange={setCanisterPosition}
                suggestions={autocomplete?.canister_positions ?? []}
                placeholder={t("reproduction.canisterPositionPlaceholder")}
              />
            </Field>
          </FieldGrid>

          {/* Supplier */}
          <Field label={t("reproduction.supplier")}>
            <Autocomplete
              value={supplier}
              onChange={setSupplier}
              suggestions={autocomplete?.suppliers ?? []}
              placeholder={t("reproduction.supplierPlaceholder")}
            />
          </Field>

          <FieldGrid>
            {/* Cost */}
            <Field label={t("reproduction.costPerStraw")} htmlFor="stock-cost">
              <Input
                id="stock-cost"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={costPerStraw}
                onChange={(e) => setCostPerStraw(normalizeDecimalInput(e.target.value))}
              />
            </Field>
            <Field label={t("reproduction.currency")} htmlFor="stock-currency">
              <Input
                id="stock-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                maxLength={3}
              />
            </Field>

            {/* Dates */}
            <Field label={t("reproduction.purchaseDate")} htmlFor="stock-purchase-date">
              <DateInput
                id="stock-purchase-date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
              />
            </Field>
            <Field label={t("reproduction.expiryDate")} htmlFor="stock-expiry-date">
              <DateInput
                id="stock-expiry-date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
            </Field>
          </FieldGrid>

          {/* Notes */}
          <Field label={t("reproduction.notes")} htmlFor="stock-notes">
            <Textarea
              id="stock-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("reproduction.notesPlaceholder")}
              rows={3}
            />
          </Field>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => navigate(-1)}>
              {t("reproduction.cancel")}
            </Button>
            <Button onClick={handleSubmit} disabled={submitDisabled}>
              {mutation.isPending ? t("reproduction.saving") : t("reproduction.save")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </Page>
  );
}
