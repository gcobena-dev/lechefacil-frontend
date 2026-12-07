import { quickRange } from "./ReportDateRange";
import { APP_LOCALE } from "@/utils/format";
import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Calendar, Download, BarChart3, Filter, TrendingUp, DollarSign, ChevronDown, ChevronUp } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import FilterChip from "./FilterChip";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { generateProductionReport, downloadPDFReport, downloadReportXlsx, type ReportRequest, type ProductionReportData } from "@/services/reports";
import { useTenantSettings } from "@/hooks/useTenantSettings";
import { toast } from "sonner";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useQuery } from "@tanstack/react-query";
import { getLabelSuggestions, listAnimals } from "@/services/animals";
import { getBreeds } from "@/services/breeds";
import { getLots } from "@/services/lots";
import { getAnimalStatuses } from "@/services/animals";
import DailyDetailReport from "./DailyDetailReport";
import SortableHeader from "@/components/reports/SortableHeader";
import { useSortableTable } from "@/components/reports/useSortableTable";

interface ProdTableRow {
  date: string;
  dayName: string;
  originalDate: string;
  producidos: number;
  entregados: number;
  ingresos: number;
  ingresos_producidos: number;
}

type ProdSortKey =
  | "date"
  | "dayName"
  | "producidos"
  | "entregados"
  | "ingresos_producidos"
  | "ingresos";

interface ProductionFilters {
  date_from: string;
  date_to: string;
  period: 'daily' | 'weekly' | 'monthly';
  include_inactive: boolean;
  animal_ids: string[];
  labels: string[];
  breed_ids: string[];
  lot_ids: string[];
  status_ids: string[];
}

export default function ProductionReport() {
  const { t } = useTranslation();
  const { data: tenantSettings } = useTenantSettings();
  const [activeTab, setActiveTab] = useState("detalle");
  const [reportData, setReportData] = useState<ProductionReportData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Helper function to get local date in YYYY-MM-DD format
  const getLocalDateString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Default filters - today
  const [filters, setFilters] = useState<ProductionFilters>(() => {
    // Opens on the last month: a single day is rarely what anyone wants to read
    const range = quickRange("lastMonth");

    return {
      date_from: range.date_from,
      date_to: range.date_to,
      period: 'daily',
      include_inactive: false,
      animal_ids: [],
      labels: [],
      breed_ids: [],
      lot_ids: [],
      status_ids: [],
    };
  });

  // Fetch data for filters
  const { data: breedsData } = useQuery({
    queryKey: ["breeds"],
    queryFn: () => getBreeds(),
  });

  const { data: lotsData } = useQuery({
    queryKey: ["lots"],
    queryFn: () => getLots(),
  });

  const { data: statusesData } = useQuery({
    queryKey: ["animal-statuses"],
    queryFn: () => getAnimalStatuses('es'),
  });

  const { data: labelsData } = useQuery({
    queryKey: ["all-labels"],
    queryFn: () => getLabelSuggestions(''),
  });

  const { data: animalsData } = useQuery({
    queryKey: ["animals-list-all"],
    queryFn: () => listAnimals({ limit: 500 }),
  });

  const animals = animalsData?.items || [];
  const breeds = breedsData || [];
  const lots = lotsData || [];
  const statuses = statusesData || [];
  const allLabels = labelsData || [];

  const loadReportData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: ReportRequest = {
        date_from: filters.date_from,
        date_to: filters.date_to,
        period: filters.period,
        format: 'json',
        filters: {
          animal_ids: filters.animal_ids.length > 0 ? filters.animal_ids : undefined,
          labels: filters.labels.length > 0 ? filters.labels : undefined,
          breed_ids: filters.breed_ids.length > 0 ? filters.breed_ids : undefined,
          lot_ids: filters.lot_ids.length > 0 ? filters.lot_ids : undefined,
          status_ids: filters.status_ids.length > 0 ? filters.status_ids : undefined,
          include_inactive: filters.include_inactive,
        }
      };

      const response = await generateProductionReport(params);

      if (response.data) {
        setReportData(response.data as ProductionReportData);
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`${t("reports.productionReportError")}: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  }, [filters, t]);

  // Parse a date string that may be "dd/mm" (no year) by inferring
  // the correct year from the report period range (handles cross-year periods).
  const parseDateString = (dateString: string): Date => {
    if (dateString.match(/^\d{1,2}\/\d{1,2}$/)) {
      const [day, month] = dateString.split('/');
      const m = parseInt(month) - 1;
      const d = parseInt(day);

      const fromDate = reportData?.summary?.period_from
        ? new Date(reportData.summary.period_from)
        : null;
      const toDate = reportData?.summary?.period_to
        ? new Date(reportData.summary.period_to)
        : null;

      if (fromDate && toDate && fromDate.getFullYear() !== toDate.getFullYear()) {
        // Cross-year period: if the month is <= the end month of the end year,
        // and the month is < the start month of the start year, use end year
        const startYear = fromDate.getFullYear();
        const endYear = toDate.getFullYear();
        const startMonth = fromDate.getMonth();
        // If month is before the start month, it belongs to the next year
        const year = m < startMonth ? endYear : startYear;
        return new Date(year, m, d);
      }

      const year = fromDate?.getFullYear() ?? new Date().getFullYear();
      return new Date(year, m, d);
    }
    return new Date(dateString);
  };

  // Helper functions for date formatting and calculations
  const formatDate = (dateString: string) => {
    try {
      const date = parseDateString(dateString);

      if (isNaN(date.getTime())) {
        return { formatted: t('forms.invalidDate'), dayName: '' };
      }

      return {
        formatted: date.toLocaleDateString(APP_LOCALE, {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }),
        dayName: date.toLocaleDateString(APP_LOCALE, { weekday: 'long' })
      };
    } catch (error) {
      return { formatted: t('forms.invalidDate'), dayName: '' };
    }
  };

  const calculateRevenue = (liters: number): number => {
    const pricePerLiter = tenantSettings?.default_price_per_l || 0;
    return liters * pricePerLiter;
  };

  const formatCurrency = (amount: number): string => {
    const currency = tenantSettings?.default_currency || 'USD';
    return new Intl.NumberFormat(APP_LOCALE, {
      style: 'currency',
      currency: currency
    }).format(amount);
  };

  // Prepare chart data combining production and delivery data
  const prepareChartData = () => {
    if (!reportData?.period_production_data && !reportData?.period_delivery_data) return [];

    // Get all unique dates from both datasets
    const allDates = new Set([
      ...Object.keys(reportData.period_production_data || {}),
      ...Object.keys(reportData.period_delivery_data || {})
    ]);


    return Array.from(allDates)
      .map((date) => {
        const { formatted: formattedDate, dayName } = formatDate(date);
        const producedLiters = reportData.period_production_data?.[date] || 0;
        const deliveredLiters = reportData.period_delivery_data?.[date] || 0;
        const revenueDelivered = calculateRevenue(deliveredLiters);
        const revenueProduced = calculateRevenue(producedLiters);

        return {
          date: formattedDate,
          dayName,
          originalDate: date,
          producidos: Number(producedLiters),
          entregados: Number(deliveredLiters),
          ingresos: Number(revenueDelivered.toFixed(2)),
          ingresos_producidos: Number(revenueProduced.toFixed(2)),
        };
      })
      .sort((a, b) => {
        return parseDateString(a.originalDate).getTime() - parseDateString(b.originalDate).getTime();
      });
  };

  // Calculate totals for the table
  const calculateTableTotals = () => {
    const data = prepareChartData();
    return {
      totalProduced: data.reduce((sum, row) => sum + row.producidos, 0),
      totalDelivered: data.reduce((sum, row) => sum + row.entregados, 0),
      totalRevenue: data.reduce((sum, row) => sum + row.ingresos, 0),
      totalRevenueProduced: data.reduce((sum, row) => sum + (row as any).ingresos_producidos, 0),
      recordCount: data.length
    };
  };

  // Sortable table state for the "Tablas" tab.
  const getProdValue = (row: ProdTableRow, key: ProdSortKey): string | number => {
    switch (key) {
      case "date":
        return parseDateString(row.originalDate).getTime();
      case "dayName":
        return row.dayName;
      case "producidos":
        return row.producidos;
      case "entregados":
        return row.entregados;
      case "ingresos_producidos":
        return row.ingresos_producidos;
      case "ingresos":
        return row.ingresos;
    }
  };
  const {
    sortedRows: sortedProdRows,
    sortKey: prodSortKey,
    sortDir: prodSortDir,
    toggleSort: toggleProdSort,
  } = useSortableTable<ProdTableRow, ProdSortKey>(
    prepareChartData(),
    getProdValue,
    "date",
    "desc",
  );
  const handleProdSort = (key: string) => toggleProdSort(key as ProdSortKey);

  const reportParams = (format: "pdf" | "xlsx"): ReportRequest => ({
    date_from: filters.date_from,
    date_to: filters.date_to,
    period: filters.period,
    format,
    filters: {
      animal_ids: filters.animal_ids.length > 0 ? filters.animal_ids : undefined,
      labels: filters.labels.length > 0 ? filters.labels : undefined,
      breed_ids: filters.breed_ids.length > 0 ? filters.breed_ids : undefined,
      lot_ids: filters.lot_ids.length > 0 ? filters.lot_ids : undefined,
      status_ids: filters.status_ids.length > 0 ? filters.status_ids : undefined,
      include_inactive: filters.include_inactive,
    },
  });

  const downloadPDF = async () => {
    try {
      const response = await generateProductionReport(reportParams("pdf"));
      downloadPDFReport(response);
      toast.success(t("reports.productionReportSuccess"));
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`${t("reports.productionReportError")}: ${errorMessage}`);
    }
  };

  const setQuickDateRange = (range: 'today' | 'lastWeek' | 'lastMonth' | 'last3Months' | 'thisYear') => {
    const today = new Date();
    const startDate = new Date();

    switch (range) {
      case 'today': {
        // Set both dates to today - create fresh date instance
        const currentDate = new Date();
        const todayString = getLocalDateString(currentDate);
        setFilters(prev => ({
          ...prev,
          date_from: todayString,
          date_to: todayString
        }));
        return;
      }
      case 'lastWeek':
        startDate.setDate(today.getDate() - 7);
        break;
      case 'lastMonth':
        startDate.setMonth(today.getMonth() - 1);
        break;
      case 'last3Months':
        startDate.setMonth(today.getMonth() - 3);
        break;
      case 'thisYear':
        startDate.setMonth(0);
        startDate.setDate(1);
        break;
    }

    setFilters(prev => ({
      ...prev,
      date_from: getLocalDateString(startDate),
      date_to: getLocalDateString(today)
    }));
  };

  // Load data on component mount and when filters change
  useEffect(() => {
    loadReportData();
  }, [filters, loadReportData]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Filters Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-4 w-4" />
            {t("reports.filters")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Quick date range buttons */}
          <Field label={t("reports.selectPeriod")}>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('today')}
                type="button"
              >
                {t("reports.today")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('lastWeek')}
                type="button"
              >
                {t("reports.lastWeek")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('lastMonth')}
                type="button"
              >
                {t("reports.lastMonth")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('last3Months')}
                type="button"
              >
                {t("reports.last3Months")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('thisYear')}
                type="button"
              >
                {t("reports.thisYear")}
              </Button>
            </div>
          </Field>

          <FieldGrid cols={3}>
            <Field label={t("reports.dateFrom")} htmlFor="production-from">
              <DateInput
                id="production-from"
                value={filters.date_from}
                onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value }))}
              />
            </Field>
            <Field label={t("reports.dateTo")} htmlFor="production-to">
              <DateInput
                id="production-to"
                value={filters.date_to}
                onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value }))}
              />
            </Field>
            <Field label={t("reports.period")} htmlFor="production-period">
              <Select
                value={filters.period}
                onValueChange={(value: 'daily' | 'weekly' | 'monthly') =>
                  setFilters(prev => ({ ...prev, period: value }))
                }
              >
                <SelectTrigger id="production-period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">{t("reports.daily")}</SelectItem>
                  <SelectItem value="weekly">{t("reports.weekly")}</SelectItem>
                  <SelectItem value="monthly">{t("reports.monthly")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </FieldGrid>

          {/* Advanced Filters Toggle */}
          <div className="border-t pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="w-full justify-between"
            >
              <span className="flex items-center gap-2">
                <Filter />
                {t("reports.advancedFilters")}
                {(filters.animal_ids.length > 0 || filters.labels.length > 0 || filters.breed_ids.length > 0 || filters.lot_ids.length > 0 || filters.status_ids.length > 0) && (
                  <Badge variant="secondary">
                    {filters.animal_ids.length + filters.labels.length + filters.breed_ids.length + filters.lot_ids.length + filters.status_ids.length}
                  </Badge>
                )}
              </span>
              {showAdvancedFilters ? <ChevronUp /> : <ChevronDown />}
            </Button>

            {showAdvancedFilters && (
              <div className="mt-4 space-y-4 rounded-lg border bg-muted/30 p-4">
                {/* Animals Multi-Select */}
                <Field label={t("reports.selectAnimals")}>
                  <Select
                    value=""
                    onValueChange={(value) => {
                      if (!filters.animal_ids.includes(value)) {
                        setFilters(prev => ({ ...prev, animal_ids: [...prev.animal_ids, value] }));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("reports.selectAnimalPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {animals.map((a: any) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.tag} {a.name ? `- ${a.name}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {filters.animal_ids.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {filters.animal_ids.map((id) => {
                        const a = animals.find((x: any) => x.id === id);
                        return (
                          <FilterChip key={id} label={String(a ? (a.name ? `${a.name} (${a.tag})` : a.tag) : id)} onRemove={() => setFilters(prev => ({ ...prev, animal_ids: prev.animal_ids.filter(aid => aid !== id) }))} />
                        );
                      })}
                    </div>
                  )}
                </Field>

                {/* Labels Multi-Select */}
                <Field label={t("reports.filterLabels")}>
                  <Select
                    value=""
                    onValueChange={(value) => {
                      if (!filters.labels.includes(value)) {
                        setFilters(prev => ({ ...prev, labels: [...prev.labels, value] }));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("reports.selectLabelPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {allLabels.map((label: string) => (
                        <SelectItem key={label} value={label}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {filters.labels.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {filters.labels.map((label) => (
                        <FilterChip key={label} label={label} onRemove={() => setFilters(prev => ({ ...prev, labels: prev.labels.filter(l => l !== label) }))} />
                      ))}
                    </div>
                  )}
                </Field>

                {/* Breeds, Lots, Status in a grid */}
                <FieldGrid cols={3}>
                  {/* Breeds */}
                  <Field label={t("reports.filterBreeds")}>
                    <Select
                      value=""
                      onValueChange={(value) => {
                        if (!filters.breed_ids.includes(value)) {
                          setFilters(prev => ({ ...prev, breed_ids: [...prev.breed_ids, value] }));
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("reports.selectPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {breeds.map((breed: any) => (
                          <SelectItem key={breed.id} value={breed.id}>
                            {breed.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {filters.breed_ids.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {filters.breed_ids.map((id) => {
                          const breed = breeds.find((b: any) => b.id === id);
                          return (
                            <FilterChip key={id} label={String(breed?.name || id)} onRemove={() => setFilters(prev => ({ ...prev, breed_ids: prev.breed_ids.filter(bid => bid !== id) }))} />
                          );
                        })}
                      </div>
                    )}
                  </Field>

                  {/* Lots */}
                  <Field label={t("reports.filterLots")}>
                    <Select
                      value=""
                      onValueChange={(value) => {
                        if (!filters.lot_ids.includes(value)) {
                          setFilters(prev => ({ ...prev, lot_ids: [...prev.lot_ids, value] }));
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("reports.selectPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {lots.map((lot: any) => (
                          <SelectItem key={lot.id} value={lot.id}>
                            {lot.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {filters.lot_ids.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {filters.lot_ids.map((id) => {
                          const lot = lots.find((l: any) => l.id === id);
                          return (
                            <FilterChip key={id} label={String(lot?.name || id)} onRemove={() => setFilters(prev => ({ ...prev, lot_ids: prev.lot_ids.filter(lid => lid !== id) }))} />
                          );
                        })}
                      </div>
                    )}
                  </Field>

                  {/* Status */}
                  <Field label={t("reports.filterStatuses")}>
                    <Select
                      value=""
                      onValueChange={(value) => {
                        if (!filters.status_ids.includes(value)) {
                          setFilters(prev => ({ ...prev, status_ids: [...prev.status_ids, value] }));
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("reports.selectPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {statuses.map((status: any) => (
                          <SelectItem key={status.id} value={status.id}>
                            {status.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {filters.status_ids.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {filters.status_ids.map((id) => {
                          const status = statuses.find((s: any) => s.id === id);
                          return (
                            <FilterChip key={id} label={String(status?.name || id)} onRemove={() => setFilters(prev => ({ ...prev, status_ids: prev.status_ids.filter(sid => sid !== id) }))} />
                          );
                        })}
                      </div>
                    )}
                  </Field>
                </FieldGrid>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Checkbox
                id="include_inactive"
                checked={filters.include_inactive}
                onCheckedChange={(checked) => setFilters(prev => ({ ...prev, include_inactive: checked === true }))}
              />
              <Label htmlFor="include_inactive">{t("reports.includeInactiveAnimals")}</Label>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <ExportExcelButton
                size="default"
                onExport={() => downloadReportXlsx("production", reportParams("xlsx"))}
              />
              <Button onClick={downloadPDF} variant="outline">
                <Download />
                {t("reports.downloadPDF")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Visualization Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="detalle">{t('reports.dailyDetail')}</TabsTrigger>
          <TabsTrigger value="summary">{t("reports.summary")}</TabsTrigger>
          <TabsTrigger value="charts">{t("reports.charts")}</TabsTrigger>
          <TabsTrigger value="tables">{t("reports.tables")}</TabsTrigger>
        </TabsList>

        {/* Detalle Diario Tab */}
        <TabsContent value="detalle" className="space-y-4">
          {reportData && <DailyDetailReport reportData={reportData} />}
        </TabsContent>

        <TabsContent value="summary" className="space-y-4">
          {reportData?.summary && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                <StatCard
                  icon={BarChart3}
                  label={t("reports.litersProduced")}
                  value={reportData.summary.total_liters_produced.toLocaleString(APP_LOCALE)}
                  unit="L"
                />
                <StatCard
                  icon={TrendingUp}
                  label={t("reports.litersDelivered")}
                  value={reportData.summary.total_liters_delivered.toLocaleString(APP_LOCALE)}
                  unit="L"
                />
                <StatCard
                  icon={DollarSign}
                  label={t("reports.totalRevenue")}
                  value={formatCurrency(calculateRevenue(reportData.summary.total_liters_delivered))}
                />
                <StatCard icon={Calendar} label={t("reports.totalRecords")} value={reportData.summary.total_records} />
                <StatCard
                  icon={BarChart3}
                  label={t("reports.difference")}
                  value={
                    <span className={reportData.summary.retention_difference >= 0 ? "text-success-strong" : "text-destructive"}>
                      {reportData.summary.retention_difference >= 0 ? '+' : ''}{reportData.summary.retention_difference.toFixed(1)}
                    </span>
                  }
                  unit="L"
                />
                <StatCard
                  icon={TrendingUp}
                  label={t("reports.avgPerRecord")}
                  value={reportData.summary.avg_per_record.toFixed(1)}
                  unit="L"
                />
              </div>
            </>
          )}

          {reportData?.top_producers && reportData.top_producers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t("reports.topProducers")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y rounded-lg border">
                  {reportData.top_producers.slice(0, 5).map((animal, index) => (
                    <div key={animal.animal_tag} className="flex items-center justify-between gap-3 p-3">
                      <div className="flex items-center gap-3">
                        <span className="w-8 shrink-0 text-lg font-semibold tabular-nums text-muted-foreground">#{index + 1}</span>
                        <div>
                          <p className="font-medium">{animal.animal_name}</p>
                          <p className="text-sm text-muted-foreground">{animal.animal_tag}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{animal.total_liters.toLocaleString(APP_LOCALE)}L</p>
                        <p className="text-sm text-muted-foreground">{animal.avg_per_day.toFixed(1)}L/{t('reports.dayOfWeek').toLowerCase()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="charts" className="space-y-4">
          {!reportData && (
            <EmptyState size="sm" icon={BarChart3} title={isLoading ? t("common.loading") : t("reports.noDataAvailable")} />
          )}

          {reportData && (() => {
            const chartData = prepareChartData();
            const useLineChart = chartData.length > 7;
            return (
            <div className="space-y-4">
              {/* Production Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    {t("reports.dailyProduction")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="w-full h-[280px] sm:h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      {useLineChart ? (
                        <LineChart
                          data={chartData}
                          margin={{
                            top: 10,
                            right: 10,
                            left: 0,
                            bottom: 5,
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10 }}
                            angle={-45}
                            textAnchor="end"
                            height={60}
                            interval="preserveStartEnd"
                          />
                          <YAxis
                            yAxisId="litros"
                            orientation="left"
                            tick={{ fontSize: 11 }}
                            width={40}
                            domain={[
                              (dataMin: number) => Math.max(0, Math.floor(dataMin - 10)),
                              (dataMax: number) => Math.ceil(dataMax + 10),
                            ]}
                          />
                          <YAxis
                            yAxisId="ingresos"
                            orientation="right"
                            tick={{ fontSize: 11 }}
                            width={45}
                            domain={[
                              (dataMin: number) => Math.max(0, Math.floor(dataMin * 0.9)),
                              (dataMax: number) => Math.ceil(dataMax * 1.1),
                            ]}
                          />
                          <Tooltip
                            formatter={(value: number, name: string) => {
                              if (name === 'producidos') return [`${value.toLocaleString(APP_LOCALE)}L`, t("reports.litersProduced")];
                              if (name === 'entregados') return [`${value.toLocaleString(APP_LOCALE)}L`, t("reports.litersDelivered")];
                              if (name === 'ingresos') return [formatCurrency(value), t("reports.totalRevenue")];
                              return [value, name];
                            }}
                            labelFormatter={(label: string) => `${t('reports.dateLabel')}: ${label}`}
                          />
                          <Legend />
                          <Line
                            yAxisId="litros"
                            type="monotone"
                            dataKey="producidos"
                            stroke="hsl(var(--chart-1))"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                            activeDot={{ r: 5 }}
                            name={t("reports.litersProduced")}
                          />
                          <Line
                            yAxisId="litros"
                            type="monotone"
                            dataKey="entregados"
                            stroke="hsl(var(--chart-6))"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                            activeDot={{ r: 5 }}
                            name={t("reports.litersDelivered")}
                          />
                          <Line
                            yAxisId="ingresos"
                            type="monotone"
                            dataKey="ingresos"
                            stroke="hsl(var(--chart-3))"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                            activeDot={{ r: 5 }}
                            name={t("reports.totalRevenue")}
                          />
                        </LineChart>
                      ) : (
                        <BarChart
                          data={chartData}
                          margin={{
                            top: 10,
                            right: 10,
                            left: 0,
                            bottom: 5,
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 11 }}
                            angle={-45}
                            textAnchor="end"
                            height={70}
                          />
                          <YAxis
                            yAxisId="litros"
                            orientation="left"
                            tick={{ fontSize: 11 }}
                            width={40}
                            domain={[
                              (dataMin: number) => Math.max(0, Math.floor(dataMin - 10)),
                              (dataMax: number) => Math.ceil(dataMax + 10),
                            ]}
                          />
                          <YAxis
                            yAxisId="ingresos"
                            orientation="right"
                            tick={{ fontSize: 11 }}
                            width={45}
                            domain={[
                              (dataMin: number) => Math.max(0, Math.floor(dataMin * 0.9)),
                              (dataMax: number) => Math.ceil(dataMax * 1.1),
                            ]}
                          />
                          <Tooltip
                            formatter={(value: number, name: string) => {
                              if (name === 'producidos') return [`${value.toLocaleString(APP_LOCALE)}L`, t("reports.litersProduced")];
                              if (name === 'entregados') return [`${value.toLocaleString(APP_LOCALE)}L`, t("reports.litersDelivered")];
                              if (name === 'ingresos') return [formatCurrency(value), t("reports.totalRevenue")];
                              return [value, name];
                            }}
                            labelFormatter={(label: string) => `${t('reports.dateLabel')}: ${label}`}
                          />
                          <Legend />
                          <Bar
                            yAxisId="litros"
                            dataKey="producidos"
                            fill="hsl(var(--chart-1))"
                            name={t("reports.litersProduced")}
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            yAxisId="litros"
                            dataKey="entregados"
                            fill="hsl(var(--chart-6))"
                            name={t("reports.litersDelivered")}
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            yAxisId="ingresos"
                            dataKey="ingresos"
                            fill="hsl(var(--chart-3))"
                            name={t("reports.totalRevenue")}
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
            );
          })()}
        </TabsContent>

        <TabsContent value="tables" className="space-y-4">
          {((reportData?.period_production_data && Object.keys(reportData.period_production_data).length > 0) ||
            (reportData?.period_delivery_data && Object.keys(reportData.period_delivery_data).length > 0)) && (
            <Card>
              <CardHeader>
                <CardTitle>{t("reports.dailyProduction")}</CardTitle>
              </CardHeader>
              <CardContent>
                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-lg border md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <SortableHeader
                            label={t("reports.dateLabel")}
                            sortKey="date"
                            activeKey={prodSortKey}
                            direction={prodSortDir}
                            onSort={handleProdSort}
                            align="left"
                          />
                          <SortableHeader
                            label={t("reports.dayOfWeek")}
                            sortKey="dayName"
                            activeKey={prodSortKey}
                            direction={prodSortDir}
                            onSort={handleProdSort}
                            align="left"
                          />
                          <SortableHeader
                            label={`${t("reports.produced")} (L)`}
                            sortKey="producidos"
                            activeKey={prodSortKey}
                            direction={prodSortDir}
                            onSort={handleProdSort}
                            align="right"
                          />
                          <SortableHeader
                            label={`${t("reports.delivered")} (L)`}
                            sortKey="entregados"
                            activeKey={prodSortKey}
                            direction={prodSortDir}
                            onSort={handleProdSort}
                            align="right"
                          />
                          <SortableHeader
                            label={`${t("reports.produced")} (${tenantSettings?.default_currency || 'USD'})`}
                            sortKey="ingresos_producidos"
                            activeKey={prodSortKey}
                            direction={prodSortDir}
                            onSort={handleProdSort}
                            align="right"
                          />
                          <SortableHeader
                            label={`${t("reports.delivered")} (${tenantSettings?.default_currency || 'USD'})`}
                            sortKey="ingresos"
                            activeKey={prodSortKey}
                            direction={prodSortDir}
                            onSort={handleProdSort}
                            align="right"
                          />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedProdRows.map((row) => (
                          <TableRow key={row.originalDate}>
                            <TableCell>{row.date}</TableCell>
                            <TableCell className="text-muted-foreground capitalize">{row.dayName}</TableCell>
                            <TableCell className="text-right font-medium tabular-nums text-info-strong">
                              {row.producidos > 0 ? `${row.producidos.toLocaleString(APP_LOCALE)}L` : '-'}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums text-success-strong">
                              {row.entregados > 0 ? `${row.entregados.toLocaleString(APP_LOCALE)}L` : '-'}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums text-info-strong">
                              {row.producidos > 0 ? formatCurrency((row as any).ingresos_producidos) : '-'}
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums text-success-strong">
                              {row.entregados > 0 ? formatCurrency(row.ingresos) : '-'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow className="font-semibold">
                          <TableCell className="font-bold">{t("reports.total")}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {calculateTableTotals().recordCount} {t("reports.records")}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-info-strong">
                            {calculateTableTotals().totalProduced > 0 ? `${calculateTableTotals().totalProduced.toLocaleString(APP_LOCALE)}L` : '-'}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-success-strong">
                            {calculateTableTotals().totalDelivered > 0 ? `${calculateTableTotals().totalDelivered.toLocaleString(APP_LOCALE)}L` : '-'}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-info-strong">
                            {calculateTableTotals().totalRevenueProduced > 0 ? formatCurrency(calculateTableTotals().totalRevenueProduced) : '-'}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-success-strong">
                            {calculateTableTotals().totalRevenue > 0 ? formatCurrency(calculateTableTotals().totalRevenue) : '-'}
                          </TableCell>
                        </TableRow>
                      </TableFooter>
                    </Table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {/* Mobile Totals Card (moved to top on mobile) */}
                  <div className="rounded-lg border border-primary/40 bg-muted/50 p-4">
                    <div className="flex justify-between items-center mb-3">
                      <div className="font-bold text-lg">{t("reports.total")}</div>
                      <div className="text-sm text-muted-foreground">
                        {calculateTableTotals().recordCount} {t("reports.records")}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 text-sm">
                      <div className="space-y-2">
                        <div>
                          <span className="text-muted-foreground text-xs">{t("reports.produced")}: </span>
                          <span className="font-bold text-info-strong">
                            {calculateTableTotals().totalProduced > 0
                              ? `(${calculateTableTotals().totalProduced.toLocaleString(APP_LOCALE)}L) ${formatCurrency(calculateTableTotals().totalRevenueProduced)}`
                              : '-'}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-xs">{t("reports.delivered")}: </span>
                          <span className="font-bold text-success-strong">
                            {calculateTableTotals().totalDelivered > 0
                              ? `(${calculateTableTotals().totalDelivered.toLocaleString(APP_LOCALE)}L) ${formatCurrency(calculateTableTotals().totalRevenue)}`
                              : '-'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {sortedProdRows.map((row) => (
                      <div key={row.originalDate} className="rounded-lg border bg-card p-3">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <div className="font-medium">{row.date}</div>
                            <div className="text-sm text-muted-foreground capitalize">{row.dayName}</div>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 text-sm">
                          <div className="space-y-2">
                            <div>
                              <span className="text-muted-foreground text-xs">{t("reports.produced")}: </span>
                              <span className="font-medium text-info-strong">
                                {row.producidos > 0 ? `(${row.producidos.toLocaleString(APP_LOCALE)}L) ${formatCurrency((row as any).ingresos_producidos)}` : '-'}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-xs">{t("reports.delivered")}: </span>
                              <span className="font-medium text-success-strong">
                                {row.entregados > 0 ? `(${row.entregados.toLocaleString(APP_LOCALE)}L) ${formatCurrency(row.ingresos)}` : '-'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
