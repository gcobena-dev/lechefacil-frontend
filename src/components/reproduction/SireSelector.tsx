import { useState, useEffect, useRef } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { useSires } from "@/hooks/useReproduction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { controlVariants, floatingItem } from "@/components/ui/control";
import { CreateSireDialog } from "./CreateSireDialog";

interface SireSelectorProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
}

export function SireSelector({
  value,
  onValueChange,
  placeholder,
}: SireSelectorProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  const { data } = useSires({
    active_only: true,
    search: search || undefined,
    limit: 50,
  });

  const items = data?.items || [];
  const selected = items.find((s) => s.id === value);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            className={cn(controlVariants(), "justify-between gap-2 text-left")}
          >
            <span className={cn("truncate", !selected && "text-muted-foreground")}>
              {selected
                ? `${selected.name}${selected.short_code ? ` (${selected.short_code})` : ""}`
                : placeholder || t("reproduction.selectSire")}
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(400px,calc(100vw-2rem))] p-0" align="start">
          <div className="p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                size="sm"
                placeholder={t("reproduction.search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {items.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                {t("reproduction.noResults")}
              </div>
            ) : (
              <div className="space-y-1 p-2">
                {items.map((sire) => (
                  <div
                    key={sire.id}
                    className={cn(
                      floatingItem,
                      "cursor-pointer hover:bg-accent",
                      value === sire.id && "bg-accent"
                    )}
                    onClick={() => {
                      onValueChange(sire.id === value ? "" : sire.id);
                      setOpen(false);
                      setSearch("");
                    }}
                  >
                    <Check
                      className={cn(
                        "h-4 w-4",
                        value === sire.id ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex-1">
                      <div className="font-medium">{sire.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {[sire.short_code, sire.registry_code]
                          .filter(Boolean)
                          .join(" - ")}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="border-t p-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                setOpen(false);
                setShowCreateDialog(true);
              }}
            >
              <Plus />
              {t("reproduction.createSireInline")}
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <CreateSireDialog
        isOpen={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onCreated={(sireId) => {
          onValueChange(sireId);
        }}
      />
    </>
  );
}
