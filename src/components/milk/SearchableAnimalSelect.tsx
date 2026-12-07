import { useEffect, useMemo, useRef, useState } from "react";
import { controlVariants, floatingItem } from "@/components/ui/control";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";
import { getAnimal, listAnimals } from "@/services/animals";
import { useQuery } from "@tanstack/react-query";
import type { AnimalResponse } from "@/services/types";

interface SearchableAnimalSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  statusCodes?: string;
  /** `sm` en barras de filtros (ver control.ts) */
  size?: "default" | "sm";
}

export default function SearchableAnimalSelect({
  value,
  onValueChange,
  placeholder = "Seleccionar animal...",
  statusCodes = "LACTATING",
  size = "default",
}: SearchableAnimalSelectProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [items, setItems] = useState<AnimalResponse[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  // The chosen animal may not be in the loaded page (preselected from the URL,
  // or the search was cleared): fetch it so the button still names it.
  const { data: fetchedSelected } = useQuery({
    queryKey: ["animal", value],
    queryFn: () => getAnimal(value),
    enabled: !!value && !items.some((a) => a.id === value),
    staleTime: 5 * 60 * 1000,
  });
  const selectedAnimal =
    items.find((animal) => animal.id === value) ?? (fetchedSelected?.id === value ? fetchedSelected : undefined);

  const resetAndLoad = async (q: string) => {
    setLoading(true);
    try {
      const res = await listAnimals({ status_codes: statusCodes, limit: 20, q });
      setItems(res.items || []);
      setCursor(res.next_cursor ?? null);
      setHasMore(Boolean(res.next_cursor));
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const res = await listAnimals({ status_codes: statusCodes, limit: 20, cursor, q: searchQuery });
      setItems(prev => [...prev, ...(res.items || [])]);
      setCursor(res.next_cursor ?? null);
      setHasMore(Boolean(res.next_cursor));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      resetAndLoad(searchQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (open) {
        resetAndLoad(searchQuery);
      }
    }, 250);
    return () => clearTimeout(handler);
  }, [searchQuery, open]);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
      loadMore();
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(controlVariants({ size }), "justify-between gap-2 text-left")}
        >
          <span className={cn("truncate", !selectedAnimal && "text-muted-foreground")}>
            {selectedAnimal
              ? [selectedAnimal.tag, selectedAnimal.name].filter(Boolean).join(" · ")
              : placeholder}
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
              placeholder={t("common.searchByNameOrTag")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
              autoFocus
            />
          </div>
        </div>
        <div ref={listRef} className="max-h-60 overflow-y-auto" onScroll={onScroll}>
          {items.length === 0 && !loading ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              {searchQuery ? t("common.noResults") : t("common.noAnimalsAvailable")}
            </div>
          ) : (
            <div className="space-y-1 p-2">
              {items.map((animal) => (
                <div
                  key={animal.id}
                  className={cn(
                    floatingItem,
                    "cursor-pointer hover:bg-accent",
                    value === animal.id && "bg-accent"
                  )}
                  onClick={() => {
                    onValueChange(animal.id === value ? "" : animal.id);
                    setOpen(false);
                    setSearchQuery("");
                  }}
                >
                  <Check
                    className={cn(
                      "h-4 w-4",
                      value === animal.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <div className="flex-1">
                    <div className="font-medium">{animal.tag}</div>
                    <div className="text-sm text-muted-foreground">{animal.name}</div>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="p-2 text-center text-muted-foreground text-sm">
                  {t('common.loading')}
                </div>
              )}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
