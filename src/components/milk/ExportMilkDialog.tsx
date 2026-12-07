import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import ReportDateRange, { quickRange, type DateRange } from "@/components/reports/ReportDateRange";
import { useTranslation } from "@/hooks/useTranslation";
import { exportMilkProductionsXlsx } from "@/services/milkProductions";

/** "Exportar a Excel" for milk records: pick the dates, get every record. */
export default function ExportMilkDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange>(() => quickRange("lastMonth"));

  return (
    <>
      <Button variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)}>
        <FileSpreadsheet className="h-4 w-4" />
        {t("common.exportExcel")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("milk.exportTitle")}</DialogTitle>
            <DialogDescription>{t("milk.exportDescription")}</DialogDescription>
          </DialogHeader>
          <ReportDateRange value={range} onChange={setRange} />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <ExportExcelButton
              variant="default"
              size="default"
              onExport={async () => {
                const name = await exportMilkProductionsXlsx(range);
                setOpen(false);
                return name;
              }}
            />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
