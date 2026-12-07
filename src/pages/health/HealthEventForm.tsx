import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ArrowLeft } from "lucide-react";
import SearchableAnimalSelect from "@/components/milk/SearchableAnimalSelect";
import EventTypeSelector from "@/components/health/forms/EventTypeSelector";
import VaccinationForm from "@/components/health/forms/VaccinationForm";
import TreatmentForm from "@/components/health/forms/TreatmentForm";
import ObservationForm from "@/components/health/forms/ObservationForm";
import EmergencyForm from "@/components/health/forms/EmergencyForm";
import { useTranslation } from "@/hooks/useTranslation";
import type { HealthEventType } from "@/services/healthRecords";

/** Every status of a living animal of the farm: health events apply to all of them. */
const LIVE_STATUSES = "LACTATING,DRY,PREGNANT_DRY,CALF,HEIFER,PREGNANT_HEIFER,BULL";

/**
 * New health event from the herd-wide Salud screen: pick the animal (search by
 * tag or name), then the type; the form itself is the same one the animal's
 * own health tab uses, dated today.
 */
export default function HealthEventForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [animalId, setAnimalId] = useState(searchParams.get("animal") ?? "");
  const [type, setType] = useState<HealthEventType | null>(() => {
    const requested = searchParams.get("type");
    return requested && ["VACCINATION", "TREATMENT", "VET_OBSERVATION", "EMERGENCY"].includes(requested)
      ? (requested as HealthEventType)
      : null;
  });

  return (
    <div className="space-y-4 sm:space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate("/health")} aria-label={t("health.back")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl sm:text-2xl font-bold">{t("health.registerHealthEvent")}</h1>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("health.stepAnimal")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label className="sr-only">{t("health.animal")}</Label>
          <SearchableAnimalSelect
            value={animalId}
            onValueChange={setAnimalId}
            placeholder={t("health.selectAnimal")}
            statusCodes={LIVE_STATUSES}
          />
        </CardContent>
      </Card>

      {animalId && (
        <div className="space-y-4">
          {!type ? (
            <>
              <h2 className="text-base font-semibold">{t("health.stepType")}</h2>
              <EventTypeSelector onSelect={setType} />
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => setType(null)}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t("health.changeEventType")}
              </Button>
              {/* key: a different animal starts a clean form */}
              {type === "VACCINATION" && <VaccinationForm key={animalId} animalId={animalId} redirectTo="/health" />}
              {type === "TREATMENT" && <TreatmentForm key={animalId} animalId={animalId} redirectTo="/health" />}
              {type === "VET_OBSERVATION" && <ObservationForm key={animalId} animalId={animalId} redirectTo="/health" />}
              {type === "EMERGENCY" && <EmergencyForm key={animalId} animalId={animalId} redirectTo="/health" />}
            </>
          )}
        </div>
      )}
    </div>
  );
}
