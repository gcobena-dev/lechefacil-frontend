import { normalizeDecimalInput } from "@/utils/format";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listBuyers } from "@/services/buyers";
import { createMilkPrice } from "@/services/milkPrices";
import { useTranslation } from "@/hooks/useTranslation";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getTodayLocalDateString } from "@/utils/dateUtils";

interface MilkPriceFormData {
  buyerId: string;
  pricePerL: string;
  date: string;
}

export default function MilkPriceForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [formData, setFormData] = useState<MilkPriceFormData>({
    buyerId: "",
    pricePerL: "",
    date: getTodayLocalDateString(),
  });

  // Only active buyers can get a new price.
  const { data: buyers = [], isSuccess: buyersLoaded } = useQuery({ queryKey: ["buyers"], queryFn: () => listBuyers() });
  // Ask to create a buyer only once the list has loaded empty, not while it loads.
  const [noBuyersDismissed, setNoBuyersDismissed] = useState(false);
  const showNoBuyersDialog = buyersLoaded && buyers.length === 0 && !noBuyersDismissed;
  const setShowNoBuyersDialog = (open: boolean) => setNoBuyersDismissed(!open);
  const { mutateAsync: doCreate, isPending } = useMutation({
    mutationFn: (vars: MilkPriceFormData) => createMilkPrice({
      date: vars.date,
      price_per_l: vars.pricePerL,
      buyer_id: vars.buyerId,
    }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Frontend validation: require buyer selection
    if (!formData.buyerId) {
      toast({ title: t('milk.buyerRequiredTitle'), description: t('milk.buyerRequiredDescription'), variant: "destructive" });
      return;
    }
    try {
      await doCreate(formData);
      // The prices tab and the collection screen read from this root, and the
      // backend also rewrites the farm's default buyer and price, so the tenant
      // settings caches are stale too.
      void queryClient.invalidateQueries({ queryKey: ["milk-prices"] });
      void queryClient.invalidateQueries({ queryKey: ["tenant-settings"] });
      void queryClient.invalidateQueries({ queryKey: ["tenant-billing"] });
      toast({ title: t('milk.priceRegistered'), description: t('milk.priceSavedCorrectly') });
      navigate("/settings?tab=prices");
    } catch (err) {
      console.error(err);
      toast({ title: t('common.error'), description: t('milk.couldNotRegisterPrice'), variant: "destructive" });
    }
  };

  const handleInputChange = (field: keyof MilkPriceFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <>
    <Page width="narrow">
      <PageHeader title={t('milk.newMilkPrice')} back="/settings?tab=prices" />

      <Card>
        <CardHeader>
          <CardTitle>{t('milk.priceInformation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field
              label={t('milk.buyerRequired')}
              htmlFor="buyer"
              hint={buyers.length === 0 ? t('milk.noBuyersHelper') : undefined}
            >
              <Select value={formData.buyerId} onValueChange={(value: string) => handleInputChange("buyerId", value)} disabled={buyers.length === 0}>
                <SelectTrigger id="buyer">
                  <SelectValue placeholder={t('milk.selectBuyer')} />
                </SelectTrigger>
                <SelectContent>
                  {buyers.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <FieldGrid>
              <Field label={t('milk.pricePerLiterRequired')} htmlFor="pricePerL">
                <Input
                  id="pricePerL"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={formData.pricePerL}
                  onChange={(e) => handleInputChange("pricePerL", normalizeDecimalInput(e.target.value))}
                  placeholder="0.00"
                  required
                />
              </Field>

              <Field label={t('milk.dateRequired')} htmlFor="date">
                <DateInput
                  id="date"
                  value={formData.date}
                  onChange={(e) => handleInputChange("date", e.target.value)}
                  required
                />
              </Field>
            </FieldGrid>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => navigate("/settings?tab=prices")}>
                {t('milk.cancelLabel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {t('milk.savePriceLabel')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </Page>

    {/* No buyers dialog */}
    <Dialog open={showNoBuyersDialog} onOpenChange={setShowNoBuyersDialog}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('milk.noBuyersTitle')}</DialogTitle>
          <DialogDescription>{t('milk.noBuyersDescription')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => navigate('/settings?tab=prices')}>{t('milk.cancelLabel')}</Button>
          <Button onClick={() => navigate('/buyers/new')}>{t('milk.createBuyerCta')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
