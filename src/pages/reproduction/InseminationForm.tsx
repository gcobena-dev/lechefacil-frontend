import { getApiErrorMessage } from "@/utils/errors";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { useCreateInsemination, useSemenStock } from "@/hooks/useReproduction";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field, FieldGrid } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SireSelector } from "@/components/reproduction/SireSelector";
import { TechnicianAutocomplete } from "@/components/reproduction/TechnicianAutocomplete";
import SearchableAnimalSelect from "@/components/milk/SearchableAnimalSelect";
import { getLocalDateTimeInputValue } from "@/utils/dateUtils";

const METHODS = [
  { value: "AI", labelKey: "reproduction.methodAI" },
  { value: "NATURAL", labelKey: "reproduction.methodNATURAL" },
  { value: "ET", labelKey: "reproduction.methodET" },
  { value: "IATF", labelKey: "reproduction.methodIATF" },
];

export default function InseminationForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const mutation = useCreateInsemination();

  const [animalId, setAnimalId] = useState(() => searchParams.get("animal_id") ?? "");
  const [sireId, setSireId] = useState("");
  const [serviceDate, setServiceDate] = useState(
    getLocalDateTimeInputValue()
  );
  const [method, setMethod] = useState("AI");
  const [semenInventoryId, setSemenInventoryId] = useState("");
  const [technician, setTechnician] = useState("");
  const [strawCount, setStrawCount] = useState(1);
  const [heatDetected, setHeatDetected] = useState(false);
  const [protocol, setProtocol] = useState("");
  const [notes, setNotes] = useState("");

  // Fetch semen stock for selected sire
  const isAI = method === "AI" || method === "IATF";
  const { data: semenData } = useSemenStock({
    sire_catalog_id: isAI && sireId ? sireId : undefined,
    in_stock_only: true,
  });
  const semenItems = semenData?.items ?? [];

  const handleSubmit = async () => {
    if (!animalId || !serviceDate || !method) return;
    try {
      await mutation.mutateAsync({
        animal_id: animalId,
        service_date: new Date(serviceDate).toISOString(),
        method,
        sire_catalog_id: sireId || null,
        semen_inventory_id: semenInventoryId || null,
        technician: technician.trim() || null,
        straw_count: strawCount,
        heat_detected: heatDetected,
        protocol: protocol.trim() || null,
        notes: notes.trim() || null,
      });
      toast({ title: t("reproduction.inseminationRecorded") });
      navigate("/reproduction/inseminations");
    } catch (e) {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(e, t("common.errorOccurred")),
        variant: "destructive",
      });
    }
  };

  return (
    <Page width="narrow">
      <PageHeader title={t("reproduction.recordInsemination")} back backLabel={t("common.back")} />

      <Card>
        <CardHeader>
          <CardTitle>{t("reproduction.newInsemination")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Animal */}
          <Field label={t("reproduction.selectAnimal")} required>
            <SearchableAnimalSelect
              value={animalId}
              onValueChange={setAnimalId}
              placeholder={t("reproduction.selectAnimal")}
              statusCodes="LACTATING,HEIFER,DRY"
            />
          </Field>

          <FieldGrid>
            {/* Service Date */}
            <Field label={t("reproduction.serviceDate")} htmlFor="ins-service-date" required>
              <Input
                id="ins-service-date"
                type="datetime-local"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
              />
            </Field>

            {/* Method */}
            <Field label={t("reproduction.method")} htmlFor="ins-method" required>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger id="ins-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {METHODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {t(m.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </FieldGrid>

          {/* Sire */}
          <Field label={t("reproduction.selectSire")}>
            <SireSelector value={sireId} onValueChange={setSireId} />
          </Field>

          {isAI ? (
            <FieldGrid>
              {/* Semen lot (only for AI/IATF) */}
              {isAI && sireId && (
                <Field
                  label={t("reproduction.selectSemenLot")}
                  htmlFor="ins-semen-lot"
                  hint={semenItems.length === 0 ? t("reproduction.noSemenAvailable") : undefined}
                >
                  {semenItems.length > 0 && (
                    <Select value={semenInventoryId} onValueChange={setSemenInventoryId}>
                      <SelectTrigger id="ins-semen-lot">
                        <SelectValue placeholder={t("reproduction.selectSemenLot")} />
                      </SelectTrigger>
                      <SelectContent>
                        {semenItems.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.batch_code || "Sin lote"} - {s.current_quantity}{" "}
                            {t("reproduction.strawsAvailable")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
              )}

              {/* Straw count */}
              {isAI && (
                <Field label={t("reproduction.strawCount")} htmlFor="ins-straw-count">
                  <Input
                    id="ins-straw-count"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={strawCount}
                    onChange={(e) => setStrawCount(parseInt(e.target.value) || 1)}
                  />
                </Field>
              )}
            </FieldGrid>
          ) : null}

          <FieldGrid>
            {/* Technician */}
            <Field label={t("reproduction.technician")}>
              <TechnicianAutocomplete
                value={technician}
                onChange={setTechnician}
                placeholder={t("reproduction.technicianPlaceholder")}
              />
            </Field>

            {/* Protocol */}
            <Field label={t("reproduction.protocol")} htmlFor="ins-protocol">
              <Input
                id="ins-protocol"
                value={protocol}
                onChange={(e) => setProtocol(e.target.value)}
                placeholder={t("reproduction.protocolPlaceholder")}
              />
            </Field>
          </FieldGrid>

          {/* Heat detected */}
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="ins-heat">{t("reproduction.heatDetected")}</Label>
            <Switch id="ins-heat" checked={heatDetected} onCheckedChange={setHeatDetected} />
          </div>

          {/* Notes */}
          <Field label={t("reproduction.notes")} htmlFor="ins-notes">
            <Textarea
              id="ins-notes"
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
            <Button
              onClick={handleSubmit}
              disabled={!animalId || !method || mutation.isPending}>
              {mutation.isPending ? t("reproduction.saving") : t("reproduction.save")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </Page>
  );
}
