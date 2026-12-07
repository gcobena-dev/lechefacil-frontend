import { normalizeDecimalInput } from "@/utils/format";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft } from "lucide-react";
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
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate("/settings?tab=prices")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-bold">{t('milk.newMilkPrice')}</h1>
      </div>

      <Card className="max-w-4xl mx-auto">
        <CardHeader>
          <CardTitle>{t('milk.priceInformation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="buyer">{t('milk.buyerRequired')}</Label>
              <Select value={formData.buyerId} onValueChange={(value: string) => handleInputChange("buyerId", value)} disabled={buyers.length === 0}>
                <SelectTrigger>
                  <SelectValue placeholder={t('milk.selectBuyer')} />
                </SelectTrigger>
                <SelectContent>
                  {buyers.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {buyers.length === 0 && (
                <p className="text-sm text-muted-foreground">{t('milk.noBuyersHelper')}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pricePerL">{t('milk.pricePerLiterRequired')}</Label>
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
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">{t('milk.dateRequired')}</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => handleInputChange("date", e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Button type="submit" className="flex-1" disabled={isPending}>
                {t('milk.savePriceLabel')}
              </Button>
              <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => navigate("/settings?tab=prices")}>
                {t('milk.cancelLabel')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>

    {/* No buyers dialog */}
    <Dialog open={showNoBuyersDialog} onOpenChange={setShowNoBuyersDialog}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('milk.noBuyersTitle')}</DialogTitle>
          <DialogDescription>{t('milk.noBuyersDescription')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => navigate('/buyers/new')}>{t('milk.createBuyerCta')}</Button>
          <Button variant="outline" onClick={() => navigate('/settings?tab=prices')}>{t('milk.cancelLabel')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
