import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Home,
  FileText,
  Heart,
  Milk,
  Settings,
  Stethoscope,
  Wallet,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";
import { bullHead } from "@lucide/lab";
import { VersionLabel } from "@/components/updates/VersionLabel";
import { usePermissions } from "@/hooks/usePermissions";

const CowHead = createLucideIcon("CowHead", bullHead as any);

interface NavItem {
  titleKey: string;
  url: string;
  icon: LucideIcon;
  /** Sub-pages listed under the item when the sidebar is expanded. */
  children?: { titleKey: string; url: string }[];
}

const itemClass = (isActive: boolean) =>
  // Activo tonal + barra de marca: menos peso visual que un bloque sólido y
  // consistente en claro y oscuro
  `relative flex items-center gap-3 px-3 py-2.5 rounded-control font-medium transition-colors ${
    isActive
      ? "bg-accent text-accent-foreground before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-full before:bg-primary"
      : "text-muted-foreground hover:bg-muted hover:text-foreground"
  }`;

export function AppSidebar() {
  const { state, setOpenMobile } = useSidebar();
  const { t } = useTranslation();
  const location = useLocation();
  const perms = usePermissions();
  const collapsed = state === "collapsed";

  const navigationItems: NavItem[] = [
    { titleKey: "common.home", url: "/dashboard", icon: Home },
    { titleKey: "animals.title", url: "/animals", icon: CowHead },
    { titleKey: "milk.navTitle", url: "/milk/collect", icon: Milk },
    { titleKey: "health.pageTitle", url: "/health", icon: Stethoscope },
    {
      titleKey: "reproduction.title",
      url: "/reproduction",
      icon: Heart,
      children: [
        { titleKey: "reproduction.inseminations", url: "/reproduction/inseminations" },
        { titleKey: "reproduction.pregnancyChecks", url: "/reproduction/pregnancy-checks" },
        { titleKey: "reproduction.sireCatalog", url: "/reproduction/sires" },
        { titleKey: "reproduction.sireCompare.title", url: "/reproduction/sires/compare" },
        { titleKey: "reproduction.semenInventory", url: "/reproduction/semen" },
      ],
    },
    { titleKey: "dashboard.reports", url: "/reports", icon: FileText },
    ...(perms.manageCosts ? [{ titleKey: "costs.title", url: "/costs", icon: Wallet }] : []),
    ...(perms.seeSettings ? [{ titleKey: "common.settings", url: "/settings", icon: Settings }] : []),
  ];

  const close = () => setOpenMobile(false);

  return (
    <Sidebar className={collapsed ? "w-16" : "w-64"} collapsible="icon">
      <SidebarContent>
        <div className={`flex items-center justify-center ${collapsed ? "py-2 px-2" : "py-1 px-2"}`}>
          <img
            src={collapsed ? "/logo.png" : "/logo.webp"}
            alt="LecheFácil"
            className={collapsed ? "h-10 w-10 object-contain" : "h-40 w-auto"}
          />
        </div>

        <SidebarGroup className={collapsed ? "mt-1" : "-mt-8"}>
          <SidebarGroupLabel>{t("common.navMenu")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item) => {
                const inSection =
                  location.pathname.startsWith(item.url) ||
                  (item.url === "/dashboard" && location.pathname === "/");
                return (
                  <SidebarMenuItem key={item.titleKey}>
                    <SidebarMenuButton asChild tooltip={t(item.titleKey)}>
                      <NavLink
                        to={item.url}
                        onClick={close}
                        className={() => itemClass(inSection)}
                      >
                        <item.icon className="h-5 w-5 shrink-0" />
                        {!collapsed && <span>{t(item.titleKey)}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                    {item.children && !collapsed && inSection && (
                      <SidebarMenuSub>
                        {item.children.map((child) => (
                          <SidebarMenuSubItem key={child.url}>
                            <SidebarMenuSubButton asChild>
                              <NavLink
                                to={child.url}
                                end
                                onClick={close}
                                className={({ isActive }) =>
                                  isActive ? "font-medium text-foreground" : "text-muted-foreground"
                                }
                              >
                                <span>{t(child.titleKey)}</span>
                              </NavLink>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className="flex items-center justify-center px-3 py-2 border-t">
          <VersionLabel variant="small" />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
