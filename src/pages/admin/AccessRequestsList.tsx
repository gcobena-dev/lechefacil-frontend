import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Inbox } from "lucide-react";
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

const statusVariant: Record<AccessRequestStatus, "warning" | "success" | "destructive"> = {
  pending: "warning",
  approved: "success",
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
    <Page width="default">
      <PageHeader title={t("accessRequests.title")} description={t("accessRequests.subtitle")} />

      <Tabs value={tab} onValueChange={(v) => setTab(v as AccessRequestStatus)}>
        <TabsList>
          {TAB_LABELS.map((tabDef) => (
            <TabsTrigger key={tabDef.value} value={tabDef.value}>
              {t(tabDef.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading && (
        <div className="grid gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      )}
      {!isLoading && data && data.items.length === 0 && (
        <Card>
          <EmptyState size="sm" icon={Inbox} title={t("accessRequests.empty")} />
        </Card>
      )}

      <div className="grid gap-3">
        {data?.items.map((req) => (
          <Card key={req.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <CardTitle>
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
    </Page>
  );
}
