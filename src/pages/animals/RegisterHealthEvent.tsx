import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getAnimal } from "@/services/animals";
import EventTypeSelector from "@/components/health/forms/EventTypeSelector";
import VaccinationForm from "@/components/health/forms/VaccinationForm";
import TreatmentForm from "@/components/health/forms/TreatmentForm";
import ObservationForm from "@/components/health/forms/ObservationForm";
import EmergencyForm from "@/components/health/forms/EmergencyForm";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";

type EventType = "VACCINATION" | "TREATMENT" | "VET_OBSERVATION" | "EMERGENCY" | null;

export default function RegisterHealthEvent() {
  const { t } = useTranslation();
  const { id: animalId } = useParams<{ id: string }>();
  const [selectedType, setSelectedType] = useState<EventType>(null);

  const { data: animal, isLoading } = useQuery({
    queryKey: ["animal", animalId],
    queryFn: () => getAnimal(animalId!),
    enabled: !!animalId,
  });

  if (isLoading) {
    return (
      <Page width="narrow" aria-busy="true" aria-label={t("health.loading")}>
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </Page>
    );
  }

  if (!animal) {
    return (
      <Page width="narrow">
        <EmptyState icon={AlertCircle} title={t("health.animalNotFound")} />
      </Page>
    );
  }

  return (
    <Page width="narrow">
      <PageHeader
        back={`/animals/${animalId}?tab=health`}
        backLabel={t("health.back")}
        title={t("health.registerHealthEvent")}
        description={`${t("health.animalColon")} ${animal.tag} ${animal.name ? `- ${animal.name}` : ""}`}
      />

      {/* Event Type Selection or Form */}
      {!selectedType ? (
        <EventTypeSelector onSelect={setSelectedType} />
      ) : (
        <div className="space-y-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedType(null)}
          >
            <ArrowLeft />
            {t("health.changeEventType")}
          </Button>

          {selectedType === "VACCINATION" && (
            <VaccinationForm animalId={animalId!} />
          )}
          {selectedType === "TREATMENT" && (
            <TreatmentForm animalId={animalId!} />
          )}
          {selectedType === "VET_OBSERVATION" && (
            <ObservationForm animalId={animalId!} />
          )}
          {selectedType === "EMERGENCY" && (
            <EmergencyForm animalId={animalId!} />
          )}
        </div>
      )}
    </Page>
  );
}
