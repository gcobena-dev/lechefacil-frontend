import { formatDateOnly } from "@/utils/format";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useSemenStock } from "@/hooks/useReproduction";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, Plus } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

interface Props {
  sireId: string;
}

/** Straws of this bull still in the tank, with the batches they belong to. */
export function SireSemenStockCard({ sireId }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { manageSires: canEdit } = usePermissions();
  const { data, isLoading } = useSemenStock({ sire_catalog_id: sireId });

  const batches = data?.items ?? [];
  const available = batches.reduce((sum, b) => sum + b.current_quantity, 0);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{t("reproduction.semenStock")}</CardTitle>
        {canEdit && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/reproduction/semen/new")}
          >
            <Plus />
            {t("reproduction.addStock")}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="py-2 text-sm text-muted-foreground">{t("reproduction.loading")}</p>
        ) : batches.length === 0 ? (
          <EmptyState size="sm" icon={Package} title={t("reproduction.noStock")} />
        ) : (
          <div className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums">{available}</span>
              <span className="text-sm text-muted-foreground">
                {t("reproduction.strawsAvailable")}
              </span>
            </div>

            {batches.map((batch) => (
              <button
                key={batch.id}
                type="button"
                disabled={!canEdit}
                onClick={() => navigate(`/reproduction/semen/${batch.id}/edit`)}
                className="flex w-full items-center justify-between gap-3 rounded-md border-b px-1 py-2 text-left transition-colors last:border-0 hover:bg-muted/40 disabled:cursor-default disabled:hover:bg-transparent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {batch.batch_code || t("reproduction.batchCode")}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[
                      batch.tank_id && `${t("reproduction.tankId")}: ${batch.tank_id}`,
                      batch.canister_position,
                      batch.expiry_date &&
                        `${t("reproduction.expiryDate")}: ${formatDateOnly(batch.expiry_date)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>
                <Badge
                  variant={batch.current_quantity > 0 ? "success" : "muted"}
                  className="shrink-0 tabular-nums"
                >
                  {batch.current_quantity} / {batch.initial_quantity}
                </Badge>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
