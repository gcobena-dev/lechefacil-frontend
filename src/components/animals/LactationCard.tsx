import { APP_LOCALE } from "@/utils/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { Calendar, Droplets, TrendingUp, Clock, Wallet, LineChart, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import LactationCurveChart from "./LactationCurveChart";
import { formatDate } from "@/utils/format";
import {
  type Lactation,
  getLactationStatusLabel,
  getLactationStatusColor,
} from "@/services/lactations";
import { useTranslation } from "@/hooks/useTranslation";

interface LactationCardProps {
  lactation: Lactation;
}

export default function LactationCard({ lactation }: LactationCardProps) {
  const { t } = useTranslation();
  const formatNumber = (num: number | undefined) => {
    if (num === undefined || num === null) return '-';
    return new Intl.NumberFormat(APP_LOCALE, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(num);
  };

  // The currency comes with the lactation (the one its productions were sold
  // in, or the farm's default); no second lookup is needed to label the total.
  const formatMoney = (amount: number | undefined | null) => {
    if (amount === undefined || amount === null) return '-';
    return new Intl.NumberFormat(APP_LOCALE, {
      style: 'currency',
      currency: lactation.currency || 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const isOpen = lactation.status === 'open';
  const hasProductions = (lactation.production_count ?? 0) > 0;
  // The current lactation opens with its curve; older ones on demand.
  const [showCurve, setShowCurve] = useState(isOpen && hasProductions);

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-xl">
            {t('animals.lactation')} #{lactation.number}
          </CardTitle>
          <Badge className={getLactationStatusColor(lactation.status)} variant="secondary">
            {isOpen ? '🟢' : '⚪'} {t(getLactationStatusLabel(lactation.status))}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Dates */}
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-muted-foreground">{t('animals.start')}:</span>
          <span className="font-medium">{formatDate(lactation.start_date)}</span>
        </div>

        {lactation.end_date && (
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">{t('animals.end')}:</span>
            <span className="font-medium">{formatDate(lactation.end_date)}</span>
          </div>
        )}

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t">
          {/* Days in Milk */}
          <div className="space-y-1">
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">{t('animals.daysInMilk')}</p>
            </div>
            <p className="text-lg font-semibold">
              {lactation.days_in_milk !== undefined ? lactation.days_in_milk : '-'}
            </p>
          </div>

          {/* Total Volume */}
          <div className="space-y-1">
            <div className="flex items-center gap-1">
              <Droplets className="h-3 w-3 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">{t('animals.total')}</p>
            </div>
            <p className="text-lg font-semibold">
              {formatNumber(lactation.total_volume_l)} L
            </p>
          </div>

          {/* Average Daily */}
          <div className="space-y-1">
            <div className="flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">{t('animals.average')}</p>
            </div>
            <p className="text-lg font-semibold">
              {formatNumber(lactation.average_daily_l)} {t('animals.litersPerDay')}
            </p>
          </div>

          {/* Revenue */}
          <div className="space-y-1">
            <div className="flex items-center gap-1">
              <Wallet className="h-3 w-3 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">{t('animals.lactationRevenue')}</p>
            </div>
            <p className="text-lg font-semibold">
              {formatMoney(lactation.total_amount)}
            </p>
            {/* A lactation whose milk was recorded before prices were set has
                litres but no value; saying so beats showing a bare 0. */}
            {hasProductions && !lactation.total_amount && (
              <p className="text-xs text-muted-foreground">
                {t('animals.lactationRevenueNoPrice')}
              </p>
            )}
          </div>
        </div>

        {/* Production Count */}
        {lactation.production_count !== undefined && (
          <div className="text-xs text-muted-foreground pt-2 border-t">
            {lactation.production_count} {t('animals.productionRecords')}
          </div>
        )}

        {/* Lactation curve */}
        {hasProductions && (
          <div className="space-y-3 pt-2 border-t">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 -ml-2 gap-1.5"
              aria-expanded={showCurve}
              onClick={() => setShowCurve((v) => !v)}
            >
              <LineChart className="h-4 w-4" />
              {showCurve ? t('animals.curve.hide') : t('animals.curve.show')}
              <ChevronDown className={`h-4 w-4 transition-transform ${showCurve ? 'rotate-180' : ''}`} />
            </Button>
            {showCurve && <LactationCurveChart lactationId={lactation.id} />}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
