import { Receipt, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FarmCostsManager from "@/components/costs/FarmCostsManager";
import MarginReport from "@/components/costs/MarginReport";
import { useStickyState } from "@/hooks/useStickyState";
import { useTranslation } from "@/hooks/useTranslation";

/** Costos: what the farm spends, and the margin the milk leaves (ADMIN, MANAGER). */
export default function Costs() {
  const { t } = useTranslation();
  const [tab, setTab] = useStickyState("prefs:costs:tab", "costs");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{t("costs.title")}</h1>
        <p className="text-sm sm:text-base text-muted-foreground">{t("costs.subtitle")}</p>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 sm:inline-flex sm:w-auto">
          <TabsTrigger value="costs" className="gap-1.5">
            <Receipt className="h-4 w-4" />
            {t("costs.tabCosts")}
          </TabsTrigger>
          <TabsTrigger value="margin" className="gap-1.5">
            <TrendingUp className="h-4 w-4" />
            {t("costs.tabMargin")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="costs">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <FarmCostsManager />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="margin">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <MarginReport />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
