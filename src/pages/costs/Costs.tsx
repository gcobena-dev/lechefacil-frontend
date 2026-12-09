import { Fence, Receipt, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Page, PageHeader } from "@/components/ui/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FarmCostsManager from "@/components/costs/FarmCostsManager";
import MarginReport from "@/components/costs/MarginReport";
import GrazingManager from "@/components/costs/GrazingManager";
import { useStickyState } from "@/hooks/useStickyState";
import { useTranslation } from "@/hooks/useTranslation";

/** Costos: what the farm spends, and the margin the milk leaves (ADMIN, MANAGER). */
export default function Costs() {
  const { t } = useTranslation();
  const [tab, setTab] = useStickyState("prefs:costs:tab", "costs");

  return (
    <Page>
      <PageHeader title={t("costs.title")} description={t("costs.subtitle")} />
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="costs">
            <Receipt />
            {t("costs.tabCosts")}
          </TabsTrigger>
          <TabsTrigger value="grazing">
            <Fence />
            {t("costs.tabGrazing")}
          </TabsTrigger>
          <TabsTrigger value="margin">
            <TrendingUp />
            {t("costs.tabMargin")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="costs">
          <Card>
            <CardContent className="pt-[var(--card-p)]">
              <FarmCostsManager />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="grazing">
          <Card>
            <CardContent className="pt-[var(--card-p)]">
              <GrazingManager />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="margin">
          <Card>
            <CardContent className="pt-[var(--card-p)]">
              <MarginReport />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
