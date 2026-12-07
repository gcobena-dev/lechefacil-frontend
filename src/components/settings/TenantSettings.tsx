import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Edit, Save, X } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getTenantSettings, updateTenantSettings, TenantSettings as TenantSettingsType } from "@/services/tenantSettings";
import { listBuyers } from "@/services/buyers";
import { listMilkPrices } from "@/services/milkPrices";
import { getApiErrorMessage } from "@/utils/errors";
import { formatDateOnly } from "@/utils/format";

export default function TenantSettings() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<TenantSettingsType>({
    default_buyer_id: null,
    default_density: 1.03,
    default_delivery_input_unit: "l",
    default_production_input_unit: "lb",
    default_currency: "USD",
    default_price_per_l: 0,
  });

  // Fetch tenant settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["tenant-settings"],
    queryFn: getTenantSettings,
  });

  // Fetch buyers for dropdown
  const { data: buyers = [] } = useQuery({
    queryKey: ["buyers"],
    queryFn: () => listBuyers(),
  });

  // Fetch milk prices for selected buyer
  const { data: milkPrices = [] } = useQuery({
    queryKey: ["milk-prices", formData.default_buyer_id],
    queryFn: () => listMilkPrices({ buyer_id: formData.default_buyer_id }),
    enabled: !!formData.default_buyer_id,
  });

  // Update mutation
  const { mutateAsync: updateSettings, isPending } = useMutation({
    mutationFn: updateTenantSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-settings"] });
      // useTenantSettings (currency, units, default price) reads this key
      queryClient.invalidateQueries({ queryKey: ["tenant", "settings"] });
      toast({
        title: t("common.success"),
        description: t("common.updateSuccess"),
      });
      setIsEditing(false);
    },
    onError: (error: any) => {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(error, t("common.updateError")),
        variant: "destructive",
      });
    },
  });

  // Update form data when settings are loaded
  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleInputChange = (field: keyof TenantSettingsType, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings(formData);
  };

  const handleCancel = () => {
    if (settings) {
      setFormData(settings);
    }
    setIsEditing(false);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  const selectedBuyer = buyers.find(b => b.id === formData.default_buyer_id);
  // Ensure we show the most recent price for the selected buyer; fallback to configured default
  const sortedBuyerPrices = [...milkPrices].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const latestBuyerPrice = sortedBuyerPrices[0]?.price_per_l;
  const currentPrice = latestBuyerPrice ?? formData.default_price_per_l;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle>{t("common.tenantSettings")}</CardTitle>
            <CardDescription>
              {t("common.tenantDefaults")}
            </CardDescription>
          </div>
          {!isEditing ? (
            <Button onClick={() => setIsEditing(true)} variant="outline" size="sm" className="w-full sm:w-auto">
              <Edit />
              {t("common.editSettings")}
            </Button>
          ) : (
            <Button onClick={handleCancel} variant="outline" size="sm" className="w-full sm:w-auto">
              <X />
              {t("common.cancel")}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {!isEditing ? (
          // View Mode
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">{t("common.defaultBuyer")}</p>
                <p className="text-sm text-foreground">
                  {selectedBuyer?.name || t("common.none")}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">{t("common.defaultDensity")}</p>
                <p className="text-sm text-foreground">{formData.default_density}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">{t("common.defaultDeliveryUnit")}</p>
                <p className="text-sm text-foreground">{formData.default_delivery_input_unit}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">{t("common.defaultProductionUnit")}</p>
                <p className="text-sm text-foreground">{formData.default_production_input_unit}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">{t("common.defaultCurrency")}</p>
                <p className="text-sm text-foreground">{formData.default_currency}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">{t("common.defaultPricePerLiter")}</p>
                <p className="text-sm text-foreground">
                  {currentPrice !== undefined && currentPrice !== null ? Number(currentPrice).toFixed(2) : '-'} {formData.default_currency}
                </p>
              </div>
            </div>
          </div>
        ) : (
          // Edit Mode
          <form onSubmit={handleSubmit} className="space-y-4">
            <FieldGrid>
              <Field label={t("common.defaultBuyer")} htmlFor="default_buyer">
                <Select
                  value={formData.default_buyer_id || "none"}
                  onValueChange={(value) => handleInputChange("default_buyer_id", value === "none" ? null : value)}
                >
                  <SelectTrigger id="default_buyer">
                    <SelectValue placeholder={t("common.selectOption")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("common.none")}</SelectItem>
                    {buyers.map(buyer => (
                      <SelectItem key={buyer.id} value={buyer.id}>
                        {buyer.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t("common.defaultDensity")} htmlFor="default_density">
                <Input
                  id="default_density"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={isNaN(formData.default_density) ? "" : formData.default_density}
                  onChange={(e) => handleInputChange("default_density", parseFloat(e.target.value) || 0)}
                  required
                />
              </Field>

              <Field label={t("common.defaultDeliveryUnit")} htmlFor="default_delivery_unit">
                <Select
                  value={formData.default_delivery_input_unit}
                  onValueChange={(value) => handleInputChange("default_delivery_input_unit", value)}
                >
                  <SelectTrigger id="default_delivery_unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="l">{t("common.liters")}</SelectItem>
                    <SelectItem value="lb">{t("common.pounds")}</SelectItem>
                    <SelectItem value="kg">{t("common.kilograms")}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t("common.defaultProductionUnit")} htmlFor="default_production_unit">
                <Select
                  value={formData.default_production_input_unit}
                  onValueChange={(value) => handleInputChange("default_production_input_unit", value)}
                >
                  <SelectTrigger id="default_production_unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lb">{t("common.pounds")}</SelectItem>
                    <SelectItem value="l">{t("common.liters")}</SelectItem>
                    <SelectItem value="kg">{t("common.kilograms")}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t("common.defaultCurrency")} htmlFor="default_currency">
                <Select
                  value={formData.default_currency}
                  onValueChange={(value) => handleInputChange("default_currency", value)}
                >
                  <SelectTrigger id="default_currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="COP">COP</SelectItem>
                    <SelectItem value="MXN">MXN</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t("common.defaultPricePerLiter")} htmlFor="default_price_per_l">
                {formData.default_buyer_id && formData.default_buyer_id !== "none" && milkPrices.length > 0 ? (
                  <Select
                    value={formData.default_price_per_l.toString()}
                    onValueChange={(value) => handleInputChange("default_price_per_l", parseFloat(value))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("common.selectOption")} />
                    </SelectTrigger>
                    <SelectContent>
                      {sortedBuyerPrices.map(price => (
                        <SelectItem key={price.id} value={parseFloat(price.price_per_l).toString()}>
                          {parseFloat(price.price_per_l).toFixed(2)} {formData.default_currency} - {formatDateOnly(price.date)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="default_price_per_l"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    value={isNaN(formData.default_price_per_l) ? "" : formData.default_price_per_l}
                    onChange={(e) => handleInputChange("default_price_per_l", parseFloat(e.target.value) || 0)}
                    required
                  />
                )}
              </Field>
            </FieldGrid>

            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                <Save />
                {isPending ? t("common.loading") : t("common.update")}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
