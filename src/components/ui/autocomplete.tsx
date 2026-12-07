import { useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { floatingItem, floatingSurface, type ControlSize } from "@/components/ui/control";
import { cn } from "@/lib/utils";

interface AutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  id?: string;
  maxItems?: number;
  size?: Exclude<ControlSize, "auto">;
}

/** Campo de texto libre con sugerencias. Misma apariencia que Input y que la lista de Select. */
export function Autocomplete({ value, onChange, suggestions, placeholder, id, maxItems = 8, size }: AutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const filtered = (
    value ? suggestions.filter((s) => s.toLowerCase().includes(value.toLowerCase())) : suggestions
  ).slice(0, maxItems);
  const show = open && filtered.length > 0;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const pick = (s: string) => {
    onChange(s);
    setOpen(false);
    setActive(-1);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <Input
        id={id}
        size={size}
        value={value}
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % filtered.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i <= 0 ? filtered.length - 1 : i - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            pick(filtered[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
      />
      {show && (
        <div id={listId} role="listbox" className={cn(floatingSurface, "absolute mt-1 max-h-60 w-full overflow-y-auto p-1")}>
          {filtered.map((s, i) => (
            <div
              key={s}
              role="option"
              aria-selected={i === active}
              data-highlighted={i === active ? "" : undefined}
              className={cn(floatingItem, "cursor-pointer hover:bg-accent hover:text-accent-foreground")}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
            >
              {s}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
