import { useEffect, useRef } from "react";
import { AlertTriangle, Syringe, CheckCircle2, CircleSlash, Calendar, Users } from "lucide-react";
import {
  REPRODUCTIVE_BUCKETS,
  type ReproductiveBucket,
  type BucketCounts,
} from "@/services/reproductionDashboard";
import { useTranslation } from "@/hooks/useTranslation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

interface Props {
  active: ReproductiveBucket;
  counts: BucketCounts;
  onChange: (b: ReproductiveBucket) => void;
}

// Icon per tab. The order comes from REPRODUCTIVE_BUCKETS so the bar and the
// mobile swipe navigation can never drift apart.
const TAB_STYLE: Record<ReproductiveBucket, { icon: typeof AlertTriangle; labelKey: string }> = {
  alertas: { icon: AlertTriangle, labelKey: "reproduction.tabAlertas" },
  inseminadas: { icon: Syringe, labelKey: "reproduction.tabInseminadas" },
  prenadas: { icon: CheckCircle2, labelKey: "reproduction.tabPrenadas" },
  vacias: { icon: CircleSlash, labelKey: "reproduction.tabVacias" },
  sin_inseminar: { icon: Calendar, labelKey: "reproduction.tabSinInseminar" },
  todas: { icon: Users, labelKey: "reproduction.tabTodas" },
};

export default function ReproductiveStatusTabs({ active, counts, onChange }: Props) {
  const { t } = useTranslation();
  const activeRef = useRef<HTMLButtonElement | null>(null);

  // Keep the selected tab visible when it changes from a swipe on mobile,
  // where the bar scrolls sideways.
  useEffect(() => {
    activeRef.current?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "smooth",
    });
  }, [active]);

  return (
    <Tabs value={active} onValueChange={(v) => onChange(v as ReproductiveBucket)}>
      <TabsList>
        {REPRODUCTIVE_BUCKETS.map((id) => {
          const { icon: Icon, labelKey } = TAB_STYLE[id];
          const isActive = active === id;
          return (
            <TabsTrigger key={id} value={id} ref={isActive ? activeRef : undefined}>
              <Icon className={cn(id === "alertas" && counts[id] > 0 && "text-destructive")} />
              {t(labelKey)}
              <span
                className={cn(
                  "rounded-md px-1.5 text-xs tabular-nums",
                  isActive ? "bg-muted" : "bg-background/70",
                )}
              >
                {counts[id]}
              </span>
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
