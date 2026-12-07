import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";
import DeviceSyncWizard from "./DeviceSyncWizard";
import type { ScaleImportResponse } from "@/services/deviceSync";

interface DeviceSyncButtonProps {
  disabled?: boolean;
  density: number;
  date: string;
  onImported?: (result: ScaleImportResponse) => void;
}

/** Opens the scale import: the backend creates the productions directly. */
export default function DeviceSyncButton({ disabled, density, date, onImported }: DeviceSyncButtonProps) {
  const { t } = useTranslation();
  const [wizardOpen, setWizardOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={disabled}
        onClick={() => setWizardOpen(true)}
      >
        <Download className="h-4 w-4 mr-2" />
        {t("devices.importFromScale")}
      </Button>

      <DeviceSyncWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onImported={onImported}
        density={Number.isFinite(density) && density > 0 ? density : 1.03}
        date={date}
      />
    </>
  );
}
