import { formatDateOnly } from "@/utils/format";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { useSire, useInseminations } from "@/hooks/useReproduction";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Edit, Heart, Syringe } from "lucide-react";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import SireServicesCard from "@/components/genealogy/SireServicesCard";
import { SireSemenStockCard } from "@/components/reproduction/SireSemenStockCard";
import OffspringSection from "@/components/genealogy/OffspringSection";
import { usePermissions } from "@/hooks/usePermissions";

const STATUS_VARIANTS: Record<string, "info" | "success" | "warning" | "destructive" | "muted"> = {
  PENDING: "info",
  CONFIRMED: "success",
  OPEN: "warning",
  LOST: "destructive",
};

export default function SireDetail() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const perms = usePermissions();
  const { id } = useParams<{ id: string }>();

  const permissions = usePermissions();
  const { data: sire, isLoading } = useSire(id);
  const { data: inseminationsData } = useInseminations({
    sire_catalog_id: id,
    limit: 10,
  });

  const inseminations = inseminationsData?.items ?? [];

  if (isLoading) {
    return (
      <Page width="narrow">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </Page>
    );
  }

  if (!sire) {
    return (
      <Page width="narrow">
        <PageHeader title={t("reproduction.sireCatalog")} back="/reproduction/sires" backLabel={t("common.back")} />
        <Card>
          <EmptyState icon={Heart} title={t("reproduction.noResults")} />
        </Card>
      </Page>
    );
  }

  return (
    <Page width="narrow">
      <PageHeader
        title={sire.name}
        back="/reproduction/sires"
        backLabel={t("common.back")}
        meta={
          <Badge variant={sire.is_active ? "success" : "muted"}>
            {sire.is_active ? t("reproduction.active") : t("reproduction.inactive")}
          </Badge>
        }
        actions={
          perms.manageSires && (
            <Button variant="outline" onClick={() => navigate(`/reproduction/sires/${id}/edit`)}>
              <Edit />
              {t("reproduction.editSire")}
            </Button>
          )
        }
      />

      {/* Sire Info */}
      <Card>
        <CardContent className="space-y-2 pt-[var(--card-p)]">
          {sire.short_code && (
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">{t("reproduction.shortCode")}</span>
              <span className="text-sm font-medium">{sire.short_code}</span>
            </div>
          )}
          {sire.registry_code && (
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">{t("reproduction.registryCode")}</span>
              <span className="text-sm font-medium">{sire.registry_code}</span>
            </div>
          )}
          {sire.registry_name && (
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">{t("reproduction.registryName")}</span>
              <span className="text-sm font-medium">{sire.registry_name}</span>
            </div>
          )}
          {sire.genetic_notes && (
            <div>
              <span className="text-sm text-muted-foreground">{t("reproduction.geneticNotes")}</span>
              <p className="text-sm mt-1">{sire.genetic_notes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Straws still in the tank */}
      {id && <SireSemenStockCard sireId={id} />}

      {/* His services: conception and how the pregnancies ended, against the other bulls */}
      {id && <SireServicesCard variant="card" parent={{ kind: "catalog", id }} />}

      {/* Daughters and sons born in the herd (AI or, if linked, as herd bull) */}
      {id && (
        <Card>
          <CardContent className="pt-6">
            <OffspringSection
              parent={{ kind: "catalog", id }}
              parentLabel={sire.name}
              role="SIRE"
              canEdit={permissions.registerEvent}
            />
          </CardContent>
        </Card>
      )}

      {/* Recent Inseminations */}
      <Card>
        <CardHeader>
          <CardTitle>{t("reproduction.recentInseminations")}</CardTitle>
        </CardHeader>
        <CardContent>
          {inseminations.length === 0 ? (
            <EmptyState size="sm" icon={Syringe} title={t("reproduction.noInseminations")} />
          ) : (
            <div className="space-y-3">
              {inseminations.map((ins) => (
                <div key={ins.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="text-sm font-medium">
                      {ins.animal_tag || ins.animal_id.slice(0, 8)}{ins.animal_name ? ` - ${ins.animal_name}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateOnly(ins.service_date)} - {t(`reproduction.method${ins.method}`)}
                    </p>
                    {ins.technician && (
                      <p className="text-xs text-muted-foreground">{ins.technician}</p>
                    )}
                  </div>
                  <Badge variant={STATUS_VARIANTS[ins.pregnancy_status] || "muted"}>
                    {t(`reproduction.${ins.pregnancy_status.toLowerCase()}`)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Page>
  );
}
