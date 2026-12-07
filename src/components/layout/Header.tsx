import { Button } from "@/components/ui/button";
import { Check, ChevronDown, CloudUpload, ShieldCheck, User, UserCircle } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { myTenants, performLogout } from "@/services/auth";
import { getTenantId } from "@/services/config";
import { useSwitchTenant } from "@/hooks/useSwitchTenant";
import { useIsSuperAdmin } from "@/hooks/useIsSuperAdmin";
import { useTranslation } from "@/hooks/useTranslation";
import { NotificationBell } from "./NotificationBell";
import { purgeScopedQueryCache } from "@/lib/queryClient";
import { useOutbox } from "@/hooks/useOutbox";
import { useTheme } from "@/hooks/useTheme.tsx";

export function Header() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const switchTenant = useSwitchTenant();
  const queryClient = useQueryClient();
  const { isSuperAdmin } = useIsSuperAdmin();
  const { pending, needsAttention } = useOutbox();
  const unsent = pending + needsAttention;
  const { setTheme } = useTheme();

  const { data: memberships } = useQuery({
    queryKey: ["my-tenants"],
    queryFn: myTenants,
  });
  const activeTenantId = getTenantId();
  const currentTenant = memberships?.find((m) => m.tenant_id === activeTenantId);
  const hasMultiple = (memberships?.length ?? 0) > 1;
  const farmName = currentTenant?.tenant_name ?? "...";

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-4">
          {/* Hamburger menu for mobile */}
          <SidebarTrigger className="md:hidden" aria-label={t("common.openMenu")} />
          {/* Logo on the left */}
          <Link to="/dashboard" className="flex items-center">
            <img src="/logo.png" alt="LecheFácil" className="h-8 w-8 object-contain" />
          </Link>
          <div>
            {hasMultiple ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="group flex items-center gap-1 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="text-base md:text-lg font-semibold text-foreground truncate max-w-[160px] md:max-w-none">{farmName}</span>
                    <ChevronDown className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[240px]">
                  <DropdownMenuLabel>{t("common.changeFarm")}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {memberships!.map((m) => {
                    const isActive = m.tenant_id === activeTenantId;
                    return (
                      <DropdownMenuItem
                        key={m.tenant_id}
                        className="cursor-pointer flex items-start gap-2"
                        onClick={() => {
                          if (!isActive) switchTenant(m.tenant_id);
                        }}
                      >
                        <div className="flex-1">
                          <div className="font-medium">{m.tenant_name}</div>
                          {m.tenant_location && (
                            <div className="text-xs text-muted-foreground">
                              {m.tenant_location}
                            </div>
                          )}
                        </div>
                        {isActive && <Check className="h-4 w-4 text-primary mt-1" />}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <p className="text-base md:text-lg font-semibold text-foreground truncate max-w-[160px] md:max-w-none">{farmName}</p>
            )}
            <p className="hidden md:block text-sm text-muted-foreground">
              {t("common.milkManagementSystem")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* On phones the theme lives in the account menu: the header needs the room */}
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {/* Records saved on this device and not yet sent: always one tap away */}
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            asChild>
            <Link
              to="/milk/pending"
              aria-label={t("offline.pendingAria", { count: unsent })}
              title={t("offline.pendingAria", { count: unsent })}
            >
              <CloudUpload className={`h-5 w-5 ${needsAttention > 0 ? "text-destructive" : ""}`} />
              {unsent > 0 && (
                <span
                  className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-semibold leading-[18px] text-center ${
                    needsAttention > 0 ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground"
                  }`}
                >
                  {unsent > 99 ? "99+" : unsent}
                </span>
              )}
            </Link>
          </Button>

          <NotificationBell />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t("common.myAccount")}>
                <User className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{t("common.myAccount")}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => navigate("/account")}
              >
                <UserCircle className="mr-2 h-4 w-4" />
                {t("common.myAccount")}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="sm:hidden" />
              <DropdownMenuLabel className="sm:hidden text-xs text-muted-foreground font-normal">
                {t("animals.toggleTheme")}
              </DropdownMenuLabel>
              <DropdownMenuItem className="sm:hidden cursor-pointer" onClick={() => setTheme("light")}>
                {t("animals.lightTheme")}
              </DropdownMenuItem>
              <DropdownMenuItem className="sm:hidden cursor-pointer" onClick={() => setTheme("dark")}>
                {t("animals.darkTheme")}
              </DropdownMenuItem>
              <DropdownMenuItem className="sm:hidden cursor-pointer" onClick={() => setTheme("system")}>
                {t("animals.systemTheme")}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="sm:hidden" />
              {isSuperAdmin && (
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => navigate("/admin/requests")}
                >
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  {t("common.accessRequests")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="text-destructive cursor-pointer"
                onClick={async () => {
                  // Purge before the token goes: the cache key is derived from
                  // it. The outbox stays — unsent records must outlive a logout.
                  await purgeScopedQueryCache();
                  await performLogout();
                  queryClient.clear();
                  navigate("/login", { replace: true });
                }}
              >
                {t("common.logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
