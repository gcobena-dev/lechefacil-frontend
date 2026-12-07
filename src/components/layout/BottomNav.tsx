import { NavLink, useLocation } from "react-router-dom";
import { Home, Milk, Heart, Stethoscope, createLucideIcon } from "lucide-react";
import { bullHead } from "@lucide/lab";
import { useTranslation } from "@/hooks/useTranslation";

const CowHead = createLucideIcon("CowHead", bullHead as any);

export function BottomNav() {
  const location = useLocation();
  const { t } = useTranslation();

  // Five daily destinations; reports, notifications and settings live in the
  // side menu (hamburger) so the labels stay readable at 390 px.
  const items = [
    { to: "/dashboard", icon: Home, labelKey: "common.home" },
    { to: "/animals", icon: CowHead, labelKey: "animals.title" },
    { to: "/milk/collect", icon: Milk, labelKey: "milk.navTitle" },
    { to: "/health", icon: Stethoscope, labelKey: "health.pageTitle" },
    { to: "/reproduction", icon: Heart, labelKey: "reproduction.title" },
  ];

  // Hide on routes like login
  if (location.pathname === "/login") return null;

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-xs md:hidden safe-bottom"
      aria-label={t("common.navMenu")}
    >
      <ul className="flex items-stretch justify-around h-16">
        {items.map(({ to, icon: Icon, labelKey }) => {
          const active =
            location.pathname.startsWith(to) || (to === "/dashboard" && location.pathname === "/");
          return (
            <li key={to} className="flex-1 min-w-0">
              <NavLink
                to={to}
                aria-current={active ? "page" : undefined}
                className={`h-full flex flex-col items-center justify-center gap-1 px-0.5 transition-colors ${
                  active ? "text-primary" : "text-muted-foreground active:text-foreground"
                }`}
              >
                {/* Píldora de fondo en el activo: se identifica de un vistazo */}
                <span
                  className={`flex items-center justify-center rounded-full px-3 py-0.5 transition-colors ${
                    active ? "bg-primary-light" : "bg-transparent"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-medium leading-none truncate max-w-full">
                  {t(labelKey)}
                </span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
