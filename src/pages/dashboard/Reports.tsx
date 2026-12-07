import { useStickyState } from "@/hooks/useStickyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCw, AlertTriangle, BarChart3, Users, DollarSign, Stethoscope, TrendingUp } from "lucide-react";
import { usePermissions } from "@/hooks/usePermissions";
import MarginReport from "@/components/costs/MarginReport";
import { Button } from "@/components/ui/button";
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">{t("reports.loadingDefinitions")}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-lg font-semibold mb-2">{t("reports.errorLoadingDefinitions")}</h2>
          <Button onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
            {t("dashboard.retry")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{t("reports.title")}</h1>
          <p className="text-muted-foreground text-sm sm:text-base">{t("reports.subtitle")}</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="w-full flex-nowrap justify-start sm:justify-center overflow-x-auto h-auto p-1">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="flex shrink-0 items-center gap-1.5 px-3 py-2">
              <tab.icon className="h-4 w-4" />
              {t(tab.shortKey)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="production" className="space-y-6">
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

        <TabsContent value="financial" className="space-y-6">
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

        <TabsContent value="health" className="space-y-6">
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
          <TabsContent value="margin" className="space-y-6">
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

        <TabsContent value="animals" className="space-y-6">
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
    </div>
  );
}