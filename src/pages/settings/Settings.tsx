import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Settings as SettingsIcon, Users, Building2, Layers3, DollarSign, Smartphone, type LucideIcon } from "lucide-react";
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
      <div className="max-w-7xl mx-auto space-y-6 px-4">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 sm:w-16 sm:h-16 bg-primary rounded-full flex items-center justify-center mb-4">
            <SettingsIcon className="w-6 h-6 sm:w-8 sm:h-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{t("common.settings")}</h1>
          <p className="text-muted-foreground text-sm sm:text-base">{t("common.manageSystemSettings")}</p>
        </div>

        {current && (
          <Tabs value={current} onValueChange={changeTab} className="w-full">
            <TabsList className="w-full flex-nowrap justify-start sm:justify-center overflow-x-auto h-auto p-1">
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="flex shrink-0 items-center justify-center gap-1.5 px-3 py-2"
                >
                  <tab.icon className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">{t(tab.labelKey)}</span>
                  <span className="sm:hidden text-xs">{t(tab.shortKey)}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {perms.manageUsers && (
              <TabsContent value="users" className="mt-6">
                <SettingsUsers />
              </TabsContent>
            )}
            {perms.manageCatalogs && (
              <TabsContent value="prices" className="mt-6">
                <MilkPrices />
              </TabsContent>
            )}
            {perms.manageFarm && (
              <TabsContent value="tenant" className="mt-6 space-y-6">
                <TenantSettings />
                <BreedingSettingsCard />
              </TabsContent>
            )}
            {perms.manageCatalogs && (
              <TabsContent value="catalogs" className="mt-6">
                <Catalogs />
              </TabsContent>
            )}
            {perms.manageDevices && (
              <TabsContent value="dispositivos" className="mt-6">
                <DeviceSettings />
              </TabsContent>
            )}
          </Tabs>
        )}
      </div>
    </RoleGuard>
  );
}
