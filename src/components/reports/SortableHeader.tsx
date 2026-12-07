import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import type { SortDirection } from "./useSortableTable";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface Props {
  /** Visible column label. */
  label: string;
  /** Identifier for this column, passed to onSort. */
  sortKey: string;
  /** Currently sorted column. */
  activeKey: string;
  /** Direction of the active column. */
  direction: SortDirection;
  onSort: (key: string) => void;
  align?: "left" | "right" | "center";
  className?: string;
}

/**
 * A table header cell whose label is a button that toggles sorting for its column.
 * Shows a neutral icon when inactive and an up/down arrow when it is the
 * active sort column.
 */
export default function SortableHeader({
  label,
  sortKey,
  activeKey,
  direction,
  onSort,
  align = "left",
  className = "",
}: Props) {
  const { t } = useTranslation();
  const isActive = activeKey === sortKey;
  const alignClass =
    align === "right"
      ? "text-right"
      : align === "center"
        ? "text-center"
        : "text-left";
  const justifyClass =
    align === "right"
      ? "justify-end"
      : align === "center"
        ? "justify-center"
        : "justify-start";

  const Icon = !isActive ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  const dirLabel = isActive
    ? direction === "asc"
      ? t("reports.sortedAscending")
      : t("reports.sortedDescending")
    : "";

  return (
    <TableHead className={cn(alignClass, className)} aria-sort={isActive ? (direction === "asc" ? "ascending" : "descending") : undefined}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        title={`${t("reports.sortByColumn")}${dirLabel ? ` · ${dirLabel}` : ""}`}
        aria-label={`${label} — ${t("reports.sortByColumn")}`}
        className={cn(
          "inline-flex w-full items-center gap-1 uppercase transition-colors hover:text-primary focus-visible:outline-hidden focus-visible:text-primary",
          justifyClass,
          isActive && "text-primary",
        )}
      >
        <span>{label}</span>
        <Icon className={cn("h-3.5 w-3.5 shrink-0", !isActive && "opacity-40")} />
      </button>
    </TableHead>
  );
}
