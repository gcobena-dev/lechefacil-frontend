import { useStickyState } from "@/hooks/useStickyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCw, AlertTriangle, BarChart3, Users, DollarSign, Stethoscope, TrendingUp } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import MarginReport from "@/components/costs/MarginReport";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/useTranslation";
import { useReportDefinitions } from "@/hooks/useReports";
import ProductionReport from "@/components/reports/ProductionReport";
import AnimalsReport from "@/components/reports/AnimalsReport";
import FinancialReport from "@/components/reports/FinancialReport";
import HealthReport from "@/components/reports/HealthReport";
import LowProducersCard from "@/components/reports/LowProducersCard";

const TABS = [
  { id: "production", icon: BarChart3, shortKey: "reports.tabProduction" },
  { id: "financial", icon: DollarSign, shortKey: "reports.tabFinancial" },
  { id: "health", icon: Stethoscope, shortKey: "reports.tabHealth" },
  { id: "animals", icon: Users, shortKey: "reports.tabAnimals" },
  { id: "margin", icon: TrendingUp, shortKey: "costs.tabMargin" },
] as const;

export default function Reports() {
  const { t } = useTranslation();
  // La pestaña elegida se conserva al entrar a un detalle y volver.
  const [storedTab, setActiveTab] = useStickyState("prefs:reports:tab", "production");
  const perms = usePermissions();
  // Margin (costs) is for the farm's managers only
  const tabs = TABS.filter((tab) => tab.id !== "margin" || perms.manageCosts);
  const activeTab = tabs.some((tab) => tab.id === storedTab) ? storedTab : "production";

  const { isLoading, error, refetch, isFetching } = useReportDefinitions();

  const header = <PageHeader title={t("reports.title")} description={t("reports.subtitle")} />;

  if (isLoading) {
    return (
      <Page>
        {header}
        <Skeleton className="h-11 w-full max-w-lg" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </Page>
    );
  }

  if (error) {
    return (
      <Page>
        {header}
        <Card>
          <EmptyState
            icon={AlertTriangle}
            title={t("reports.errorLoadingDefinitions")}
            action={
              <Button onClick={() => refetch()} disabled={isFetching}>
                <RefreshCw className={isFetching ? "animate-spin" : undefined} />
                {t("dashboard.retry")}
              </Button>
            }
          />
        </Card>
      </Page>
    );
  }

  return (
    <Page>
      {header}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4 sm:space-y-6">
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              <tab.icon />
              {t(tab.shortKey)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="production" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                {t("reports.productionReport")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ProductionReport />
            </CardContent>
          </Card>
          <LowProducersCard />
        </TabsContent>

        <TabsContent value="financial" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                {t("reports.financialReport")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FinancialReport />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="health" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Stethoscope className="h-5 w-5" />
                {t("reports.healthReport")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <HealthReport />
            </CardContent>
          </Card>
        </TabsContent>

        {perms.manageCosts && (
          <TabsContent value="margin" className="space-y-4 sm:space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  {t("reports.marginReport")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <MarginReport />
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="animals" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                {t("reports.animalsReport")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AnimalsReport />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Page>
  );
}