import { useState } from "react";
import { AlertTriangle, FileDown, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useTranslation } from "@/hooks/useTranslation";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

/**
 * The bar on top of every report tab: period and filters on the left, exports
 * on the right. On the phone the filters stack and the exports share a row.
 */
export function ReportToolbar({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>
      {actions && <div className="flex shrink-0 gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
  );
}

/** "Descargar PDF": asks the API for the PDF and saves or shares it. */
export function ExportPdfButton({ onExport }: { onExport: () => Promise<void> }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await onExport();
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("reports.pdfError")));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={run} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" /> : <FileDown />}
      {t("reports.downloadPDF")}
    </Button>
  );
}

/** A report that could not load, with a retry. */
export function ReportError({ error, fallback, onRetry, retrying }: {
  error: unknown;
  fallback: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span>{getApiErrorMessage(error, fallback)}</span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry} disabled={retrying} className="self-start sm:self-auto">
            <RefreshCw className={retrying ? "animate-spin" : undefined} />
            {t("common.retry")}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

/** Placeholder of a row of StatCards while the report loads. */
export function KpiSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 lg:grid-cols-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-24 rounded-xl" />
      ))}
    </div>
  );
}
