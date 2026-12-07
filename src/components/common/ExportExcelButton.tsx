import { useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

interface Props extends Omit<ButtonProps, "onClick"> {
  /** Downloads the file and resolves with its name (see downloadXlsx). */
  onExport: () => Promise<string>;
  label?: string;
  /** On phones show only the icon (the label stays as aria-label). */
  compact?: boolean;
}

/** "Exportar a Excel": asks the API for the .xlsx and saves or shares it. */
export default function ExportExcelButton({
  onExport,
  label,
  compact = false,
  variant = "outline",
  size = "sm",
  className,
  disabled,
  ...rest
}: Props) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const text = label ?? t("common.exportExcel");

  const run = async () => {
    setBusy(true);
    try {
      const name = await onExport();
      toast.success(t("common.exportExcelDone", { name }));
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("common.exportExcelError")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={cn("gap-2", className)}
      onClick={run}
      disabled={busy || disabled}
      aria-label={text}
      title={text}
      {...rest}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
      <span className={compact ? "sr-only sm:not-sr-only sm:whitespace-nowrap" : undefined}>{text}</span>
    </Button>
  );
}
