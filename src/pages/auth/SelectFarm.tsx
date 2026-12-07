import { formatDateOnly } from "@/utils/format";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Building, MapPin, Users, Calendar, CheckCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { myTenants } from "@/services/auth";
import { performLogout } from "@/services/auth";
import { useSwitchTenant } from "@/hooks/useSwitchTenant";
import { useTranslation } from "@/hooks/useTranslation";

interface Farm {
  id: string;
  name: string;
  location: string;
  role: string;
  animalsCount: number;
  lastAccess: string;
  isActive: boolean;
}

const SelectFarm = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const switchTenant = useSwitchTenant();
  const [selectedFarm, setSelectedFarm] = useState<string | null>(null);

  const { data: memberships } = useQuery({
    queryKey: ["my-tenants"],
    queryFn: myTenants,
  });

  const userFarms: Farm[] = (memberships ?? []).map((m) => ({
    id: m.tenant_id,
    name: m.tenant_name,
    location: m.tenant_location ?? t('auth.farmLocationPlaceholder'),
    role: m.role.toLowerCase(),
    animalsCount: m.animals_count,
    lastAccess: new Date().toISOString(),
    isActive: true,
  }));

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin":
        return "default";
      case "vet":
        return "secondary";
      case "worker":
        return "outline";
      default:
        return "outline";
    }
  };

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case "admin":
        return t('auth.admin');
      case "vet":
        return t('auth.vet');
      case "worker":
        return t('auth.worker');
      default:
        return role;
    }
  };

  const handleSelectFarm = (farmId: string) => {
    setSelectedFarm(farmId);
    const must = localStorage.getItem('lf_must_change_password') === 'true';
    setTimeout(() => {
      switchTenant(farmId, { redirectTo: must ? "/force-change-password" : "/dashboard" });
    }, 300);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-linear-to-br from-primary-light via-background to-secondary p-4">
      <div className="w-full max-w-4xl space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t('auth.selectFarmTitle')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            {t('auth.selectFarmSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {userFarms.map((farm) => (
            <Card
              key={farm.id}
              className={`cursor-pointer transition-[border-color,box-shadow] hover:shadow-medium ${
                selectedFarm === farm.id
                  ? "border-primary ring-2 ring-primary/30"
                  : "hover:border-primary/50"
              } ${!farm.isActive ? "opacity-60" : ""}`}
              onClick={() => farm.isActive && handleSelectFarm(farm.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Building className="h-5 w-5 text-primary" />
                    <CardTitle>{farm.name}</CardTitle>
                  </div>
                  {selectedFarm === farm.id && (
                    <CheckCircle className="h-5 w-5 text-primary" />
                  )}
                </div>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  {farm.location}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge variant={getRoleBadgeVariant(farm.role)}>
                    {getRoleDisplayName(farm.role)}
                  </Badge>
                  {!farm.isActive && (
                    <Badge variant="muted">{t('auth.inactive')}</Badge>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      {t('auth.animals')}:
                    </span>
                    <span className="font-medium">{farm.animalsCount}</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {t('auth.lastAccess')}:
                    </span>
                    <span className="font-medium">
                      {formatDateOnly(farm.lastAccess)}
                    </span>
                  </div>
                </div>

                {farm.isActive && (
                  <Button
                    className="w-full"
                    variant={selectedFarm === farm.id ? "default" : "outline"}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectFarm(farm.id);
                    }}
                  >
                    {selectedFarm === farm.id ? t('auth.accessing') : t('auth.select')}
                  </Button>
                )}

                {!farm.isActive && (
                  <p className="text-xs text-muted-foreground text-center">
                    {t('auth.temporarilyInactive')}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="text-center">
          <Button variant="ghost" onClick={async () => { await performLogout(); navigate("/login", { replace: true }); }}>
            {t('auth.logout')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SelectFarm;
