import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import ProtocolFormDialog from "@/components/health/ProtocolFormDialog";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/use-toast";
import { deleteHealthProtocol, listHealthProtocols, type HealthProtocol } from "@/services/healthProtocols";
import { getLots } from "@/services/lots";
import { getApiErrorMessage } from "@/utils/errors";
import { invalidateProtocolQueries } from "@/lib/queryInvalidation";
import { HEALTH_TYPE_BADGE, HEALTH_TYPE_KEYS } from "@/components/health/healthTypes";

/** Health protocols: vaccines and treatments that repeat every N days. */
export default function HealthProtocolsPanel() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const perms = usePermissions();
  const queryClient = useQueryClient();
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<HealthProtocol | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<HealthProtocol | null>(null);

  const { data = [], isLoading, error, refetch } = useQuery({
    queryKey: ["health-protocols", "list", showInactive],
    queryFn: () => listHealthProtocols(showInactive),
  });
  const { data: lots = [] } = useQuery({
    queryKey: ["lots", { active: true }],
    queryFn: () => getLots({ active: true }),
    staleTime: 5 * 60 * 1000,
  });
  const lotName = (id: string | null) => lots.find((l) => l.id === id)?.name ?? "-";

  const del = useMutation({
    mutationFn: (id: string) => deleteHealthProtocol(id),
    onSuccess: () => {
      void invalidateProtocolQueries(queryClient);
      toast({ title: t("protocols.deleted") });
      setDeleting(null);
    },
    onError: (e) => toast({ variant: "destructive", title: getApiErrorMessage(e, t("protocols.deleteError")) }),
  });

  const scopeText = (p: HealthProtocol) => {
    const parts = [p.scope === "LOT" ? `${t("protocols.scopeLOT")}: ${lotName(p.lot_id)}` : t(`protocols.scope${p.scope}`)];
    if (p.min_age_months != null && p.max_age_months != null)
      parts.push(t("protocols.ageRangeText", { min: p.min_age_months, max: p.max_age_months }));
    else if (p.min_age_months != null) parts.push(t("protocols.ageFromText", { min: p.min_age_months }));
    else if (p.max_age_months != null) parts.push(t("protocols.ageToText", { max: p.max_age_months }));
    return parts.join(" · ");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Switch id="protocols-inactive" checked={showInactive} onCheckedChange={setShowInactive} />
          <Label htmlFor="protocols-inactive" className="text-sm font-normal">
            {t("protocols.showInactive")}
          </Label>
        </div>
        {perms.writeHealth && (
          <Button size="sm" onClick={() => setEditing(null)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t("protocols.newProtocol")}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : error ? (
        <div className="space-y-2 py-6 text-center">
          <p className="text-sm text-destructive">{getApiErrorMessage(error, t("protocols.loadError"))}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("common.retry")}
          </Button>
        </div>
      ) : data.length === 0 ? (
        <div className="py-10 text-center">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="font-medium">{t("protocols.empty")}</p>
          <p className="text-sm text-muted-foreground">{t("protocols.emptyHint")}</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.map((p) => (
            <Card key={p.id} className={p.active ? "" : "opacity-60"}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold leading-tight">{p.name}</p>
                    {p.product && <p className="text-sm text-muted-foreground">{p.product}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {perms.writeHealth && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={t("protocols.editAria")} onClick={() => setEditing(p)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {perms.deleteHealth && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={t("protocols.deleteAria")} onClick={() => setDeleting(p)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className={HEALTH_TYPE_BADGE[p.event_type]}>
                    {t(HEALTH_TYPE_KEYS[p.event_type])}
                  </Badge>
                  <Badge variant="secondary">{t("protocols.everyDays", { count: p.interval_days })}</Badge>
                  {p.withdrawal_days ? (
                    <Badge variant="outline" className="border-warning/30 bg-warning/15 text-warning">
                      {t("health.withdrawal")}: {p.withdrawal_days} {t("health.days")}
                    </Badge>
                  ) : null}
                  {!p.active && <Badge variant="outline">{t("protocols.inactive")}</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{scopeText(p)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {editing !== undefined && (
        <ProtocolFormDialog
          key={editing?.id ?? "new"}
          protocol={editing}
          open
          onOpenChange={(o) => !o && setEditing(undefined)}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t("protocols.deleteTitle")}
        description={t("protocols.deleteDescription")}
        destructive
        loading={del.isPending}
        onConfirm={() => deleting && del.mutateAsync(deleting.id)}
      />
    </div>
  );
}
