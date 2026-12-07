import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Users, Building2, Layers3, DollarSign, Smartphone, type LucideIcon } from "lucide-react";
import { Page, PageHeader } from "@/components/ui/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SettingsUsers from "./SettingsUsers";
import TenantSettings from "@/components/settings/TenantSettings";
import BreedingSettingsCard from "@/components/settings/BreedingSettingsCard";
import Catalogs from "@/components/settings/Catalogs";
import MilkPrices from "@/pages/milk/MilkPrices";
import DeviceSettings from "@/components/settings/DeviceSettings";
import RoleGuard from "@/components/auth/RoleGuard";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";

type TabId = "users" | "prices" | "tenant" | "catalogs" | "dispositivos";

interface TabDef {
  id: TabId;
  icon: LucideIcon;
  labelKey: string;
  shortKey: string;
  visible: boolean;
}

export default function Settings() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const perms = usePermissions();

  // Admins see everything; managers only prices and catalogs (PLAN.md, Roles)
  const tabs = useMemo<TabDef[]>(
    () =>
      [
        { id: "users", icon: Users, labelKey: "common.usersTitle", shortKey: "common.usersShort", visible: perms.manageUsers },
        { id: "prices", icon: DollarSign, labelKey: "milk.milkPricesTitle", shortKey: "common.pricesShort", visible: perms.manageCatalogs },
        { id: "tenant", icon: Building2, labelKey: "common.tenantSettings", shortKey: "common.farmShort", visible: perms.manageFarm },
        { id: "catalogs", icon: Layers3, labelKey: "common.catalogs", shortKey: "common.catalogs", visible: perms.manageCatalogs },
        { id: "dispositivos", icon: Smartphone, labelKey: "devices.title", shortKey: "devices.title", visible: perms.manageDevices },
      ].filter((tab) => tab.visible) as TabDef[],
    [perms.manageUsers, perms.manageCatalogs, perms.manageFarm, perms.manageDevices]
  );

  // The URL is the source of truth, so links like /settings?tab=prices work
  // and a tab the role cannot see falls back to the first one it can.
  const requested = searchParams.get("tab");
  const current = tabs.some((x) => x.id === requested) ? (requested as TabId) : tabs[0]?.id;

  const changeTab = (id: string) => setSearchParams({ tab: id }, { replace: true });

  return (
    <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
      <Page>
        <PageHeader title={t("common.settings")} description={t("common.manageSystemSettings")} />

        {current && (
          <Tabs value={current} onValueChange={changeTab} className="w-full">
            <TabsList>
              {tabs.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id}>
                  <tab.icon />
                  <span className="hidden sm:inline">{t(tab.labelKey)}</span>
                  <span className="sm:hidden">{t(tab.shortKey)}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {perms.manageUsers && (
              <TabsContent value="users" className="mt-4 sm:mt-6">
                <SettingsUsers />
              </TabsContent>
            )}
            {perms.manageCatalogs && (
              <TabsContent value="prices" className="mt-4 sm:mt-6">
                <MilkPrices />
              </TabsContent>
            )}
            {perms.manageFarm && (
              <TabsContent value="tenant" className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
                <TenantSettings />
                <BreedingSettingsCard />
              </TabsContent>
            )}
            {perms.manageCatalogs && (
              <TabsContent value="catalogs" className="mt-4 sm:mt-6">
                <Catalogs />
              </TabsContent>
            )}
            {perms.manageDevices && (
              <TabsContent value="dispositivos" className="mt-4 sm:mt-6">
                <DeviceSettings />
              </TabsContent>
            )}
          </Tabs>
        )}
      </Page>
    </RoleGuard>
  );
}
