import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listAccessRequests } from "@/services/accessRequests";
import type { AccessRequestStatus } from "@/services/types";
import { useTranslation } from "@/hooks/useTranslation";
import { formatDate } from "@/utils/format";

const TAB_LABELS: { value: AccessRequestStatus; labelKey: string }[] = [
  { value: "pending", labelKey: "accessRequests.tabPending" },
  { value: "approved", labelKey: "accessRequests.tabApproved" },
  { value: "rejected", labelKey: "accessRequests.tabRejected" },
];

const statusVariant: Record<AccessRequestStatus, "default" | "secondary" | "destructive"> = {
  pending: "default",
  approved: "secondary",
  rejected: "destructive",
};

export default function AccessRequestsList() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<AccessRequestStatus>("pending");
  const { data, isLoading } = useQuery({
    queryKey: ["access-requests", tab],
    queryFn: () => listAccessRequests({ status: tab, limit: 100 }),
  });

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold">{t("accessRequests.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("accessRequests.subtitle")}</p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as AccessRequestStatus)}>
        <TabsList>
          {TAB_LABELS.map((tabDef) => (
            <TabsTrigger key={tabDef.value} value={tabDef.value}>
              {t(tabDef.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading && <div className="text-sm text-muted-foreground">{t("common.loading")}</div>}
      {!isLoading && data && data.items.length === 0 && (
        <div className="text-sm text-muted-foreground">{t("accessRequests.empty")}</div>
      )}

      <div className="grid gap-3">
        {data?.items.map((req) => (
          <Card key={req.id}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base">
                  {req.full_name} — {req.farm_name}
                </CardTitle>
                <Badge variant={statusVariant[req.status]}>{t(`accessRequests.status_${req.status}`)}</Badge>
              </div>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <div>
                <span className="text-muted-foreground">{t("accessRequests.email")}: </span>
                {req.email}
              </div>
              {req.farm_location && (
                <div>
                  <span className="text-muted-foreground">{t("accessRequests.location")}: </span>
                  {req.farm_location}
                </div>
              )}
              <div>
                <span className="text-muted-foreground">{t("accessRequests.requestedRole")}: </span>
                {t(`accessRequests.role_${req.requested_role}`, { defaultValue: req.requested_role })}
              </div>
              <div className="text-xs text-muted-foreground pt-2">
                {t("accessRequests.receivedAt", { date: formatDate(req.created_at) })}
              </div>
              <div className="pt-3">
                <Button asChild variant="outline" size="sm">
                  <Link to={`/admin/requests/${req.id}`}>{t("accessRequests.viewDetail")}</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
