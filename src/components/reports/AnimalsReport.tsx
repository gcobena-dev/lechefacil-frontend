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
import { Users, Download, Filter, Activity, CheckCircle, XCircle, ChevronDown, ChevronUp } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import FilterChip from "./FilterChip";
import { generateAnimalsReport, downloadPDFReport, type ReportRequest, type AnimalsReportData } from "@/services/reports";
import { getAnimalStatuses, listAnimals, getLabelSuggestions } from "@/services/animals";
import { getBreeds } from "@/services/breeds";
import { getLots } from "@/services/lots";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { getStatusKeyFromCode } from "@/utils/animals";
import { getAnimalStatusTone } from "@/utils/status-colors";
import SortableHeader from "@/components/reports/SortableHeader";
import { useSortableTable } from "@/components/reports/useSortableTable";

type AnimalRow = AnimalsReportData["animals"][number];
type AnimalSortKey =
  | "name"
  | "tag"
  | "status"
  | "total_liters"
  | "records_count"
  | "avg_per_record";

interface AnimalsFilters {
  date_from: string;
  date_to: string;
  include_inactive: boolean;
  animal_ids?: string[];
  labels?: string[];
  breed_ids?: string[];
  lot_ids?: string[];
  status_ids?: string[];
}

export default function AnimalsReport() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("summary");
  const [reportData, setReportData] = useState<AnimalsReportData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const { data: animalStatuses = [] } = useQuery({
    queryKey: ["animal-statuses"],
    queryFn: () => getAnimalStatuses('es'),
  });
  const { data: animalsData } = useQuery({
    queryKey: ["animals-list-all"],
    queryFn: () => listAnimals({ limit: 500 }),
  });
  const { data: breedsData } = useQuery({
    queryKey: ["breeds"],
    queryFn: () => getBreeds(),
  });
  const { data: lotsData } = useQuery({
    queryKey: ["lots"],
    queryFn: () => getLots(),
  });
  const { data: labelsData } = useQuery({
    queryKey: ["all-labels"],
    queryFn: () => getLabelSuggestions(''),
  });
  const animals = animalsData?.items || [];
  const breeds = breedsData || [];
  const lots = lotsData || [];
  const allLabels = labelsData || [];

  // Helper function to get local date in YYYY-MM-DD format
  const getLocalDateString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Default filters - today
  const [filters, setFilters] = useState<AnimalsFilters>(() => {
    // Opens on the last month: a single day is rarely what anyone wants to read
    const range = quickRange("lastMonth");

    return {
      date_from: range.date_from,
      date_to: range.date_to,
      include_inactive: false,
      animal_ids: [],
      labels: [],
      breed_ids: [],
      lot_ids: [],
      status_ids: [],
    };
  });

  const loadReportData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: ReportRequest = {
        date_from: filters.date_from,
        date_to: filters.date_to,
        format: 'json',
        filters: {
          animal_ids: filters.animal_ids && filters.animal_ids.length > 0 ? filters.animal_ids : undefined,
          labels: filters.labels && filters.labels.length > 0 ? filters.labels : undefined,
          breed_ids: filters.breed_ids && filters.breed_ids.length > 0 ? filters.breed_ids : undefined,
          lot_ids: filters.lot_ids && filters.lot_ids.length > 0 ? filters.lot_ids : undefined,
          status_ids: filters.status_ids && filters.status_ids.length > 0 ? filters.status_ids : undefined,
          include_inactive: filters.include_inactive,
        }
      };

      const response = await generateAnimalsReport(params);

      if (response.data) {
        setReportData(response.data as AnimalsReportData);
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`${t("reports.animalsReportError")}: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  }, [filters, t]);

  const downloadPDF = async () => {
    try {
      const params: ReportRequest = {
        date_from: filters.date_from,
        date_to: filters.date_to,
        format: 'pdf',
        filters: {
          animal_ids: filters.animal_ids && filters.animal_ids.length > 0 ? filters.animal_ids : undefined,
          labels: filters.labels && filters.labels.length > 0 ? filters.labels : undefined,
          breed_ids: filters.breed_ids && filters.breed_ids.length > 0 ? filters.breed_ids : undefined,
          lot_ids: filters.lot_ids && filters.lot_ids.length > 0 ? filters.lot_ids : undefined,
          status_ids: filters.status_ids && filters.status_ids.length > 0 ? filters.status_ids : undefined,
          include_inactive: filters.include_inactive,
        }
      };

      const response = await generateAnimalsReport(params);
      downloadPDFReport(response);
      toast.success(t("reports.animalsReportSuccess"));
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`${t("reports.animalsReportError")}: ${errorMessage}`);
    }
  };

  const setQuickDateRange = (range: 'today' | 'lastWeek' | 'lastMonth' | 'last3Months' | 'thisYear') => {
    const today = new Date();
    const startDate = new Date();

    switch (range) {
      case 'today': {
        // Set both dates to today - create fresh date instance
        const currentDate = new Date();
        setFilters(prev => ({
          ...prev,
          date_from: getLocalDateString(currentDate),
          date_to: getLocalDateString(currentDate)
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

  

  const getStatusBadge = (statusLabelOrCode: string) => {
    // Resolve incoming value (may be a code from backend in future, or a localized name from current report)
    const resolved = animalStatuses.find(
      s => s.code === statusLabelOrCode || s.name.toLowerCase() === statusLabelOrCode.toLowerCase()
    );
    const code = resolved?.code || statusLabelOrCode.toUpperCase();
    const name = resolved?.name || statusLabelOrCode;
    const description = resolved?.description;

    // Use the proper status determination function
    const statusKey = getStatusKeyFromCode(code);
    const isActive = statusKey === 'active';

    // Tono por etapa productiva: paleta categórica del design system
    const tone = getAnimalStatusTone(code);

    return (
      <Badge variant="outline" className={`flex items-center gap-1 border ${tone}`}>
        {isActive ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
        <span title={description}>{name}</span>
      </Badge>
    );
  };

  // Filter animals based on active/inactive status and with records in selected period
  const getFilteredAnimals = () => {
    if (!reportData?.animals) return [];

    return reportData.animals
      .filter(animal => {
        // Resolve status that may arrive as localized label or backend code
        const resolved = animalStatuses.find(
          s => s.code === animal.status || s.name.toLowerCase() === (animal.status ?? '').toLowerCase()
        );
        const code = resolved?.code || (animal.status ?? '').toUpperCase();
        const statusKey = getStatusKeyFromCode(code);
        const isActive = statusKey === 'active';

        // If include_inactive is false, only show active animals
        // If include_inactive is true, show all animals
        return filters.include_inactive || isActive;
      })
      // Only show animals that have records in the selected period
      .filter(animal => (animal.records_count ?? 0) > 0 || (animal.total_liters ?? 0) > 0);
  };

  // Calculate totals for filtered animals table
  const calculateAnimalsTotals = () => {
    const filteredAnimals = getFilteredAnimals();

    return {
      totalAnimals: filteredAnimals.length,
      totalLiters: filteredAnimals.reduce((sum, animal) => sum + animal.total_liters, 0),
      totalRecords: filteredAnimals.reduce((sum, animal) => sum + animal.records_count, 0),
      avgPerRecord: filteredAnimals.length > 0
        ? filteredAnimals.reduce((sum, animal) => sum + animal.avg_per_record, 0) / filteredAnimals.length
        : 0
    };
  };

  // Sortable table state for the "Tablas" tab.
  const getAnimalValue = useCallback(
    (animal: AnimalRow, key: AnimalSortKey): string | number => {
      switch (key) {
        case "name":
          return animal.name ?? "";
        case "tag":
          return animal.tag ?? "";
        case "status":
          return animal.status ?? "";
        case "total_liters":
          return animal.total_liters;
        case "records_count":
          return animal.records_count;
        case "avg_per_record":
          return animal.avg_per_record;
      }
    },
    [],
  );
  const {
    sortedRows: sortedAnimals,
    sortKey: animalSortKey,
    sortDir: animalSortDir,
    toggleSort: toggleAnimalSort,
  } = useSortableTable<AnimalRow, AnimalSortKey>(
    getFilteredAnimals(),
    getAnimalValue,
    "total_liters",
    "desc",
  );
  const handleAnimalSort = (key: string) => toggleAnimalSort(key as AnimalSortKey);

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

          <FieldGrid>
            <Field label={t("reports.dateFrom")} htmlFor="animals-from">
              <DateInput
                id="animals-from"
                value={filters.date_from}
                onChange={(e) => setFilters(prev => ({ ...prev, date_from: e.target.value }))}
              />
            </Field>
            <Field label={t("reports.dateTo")} htmlFor="animals-to">
              <DateInput
                id="animals-to"
                value={filters.date_to}
                onChange={(e) => setFilters(prev => ({ ...prev, date_to: e.target.value }))}
              />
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
                {((filters.animal_ids?.length || 0) + (filters.labels?.length || 0) + (filters.breed_ids?.length || 0) + (filters.lot_ids?.length || 0) + (filters.status_ids?.length || 0)) > 0 && (
                  <Badge variant="secondary">
                    {(filters.animal_ids?.length || 0) + (filters.labels?.length || 0) + (filters.breed_ids?.length || 0) + (filters.lot_ids?.length || 0) + (filters.status_ids?.length || 0)}
                  </Badge>
                )}
              </span>
              {showAdvancedFilters ? <ChevronUp /> : <ChevronDown />}
            </Button>

            {showAdvancedFilters && (
              <div className="mt-4 space-y-4 rounded-lg border bg-muted/30 p-4">
                {/* Animals Multi-Select */}
                <Field label={t("reports.selectAnimals")}>
                  <Select value="" onValueChange={(value) => {
                    if (!filters.animal_ids?.includes(value)) {
                      setFilters(prev => ({ ...prev, animal_ids: [...(prev.animal_ids || []), value] }));
                    }
                  }}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("reports.selectAnimalPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {animals.map((a: any) => (
                        <SelectItem key={a.id} value={a.id}>{a.tag} {a.name ? `- ${a.name}` : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!!filters.animal_ids?.length && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {filters.animal_ids.map((id) => {
                        const a = animals.find((x: any) => x.id === id);
                        return (
                          <FilterChip key={id} label={String(a ? (a.name ? `${a.name} (${a.tag})` : a.tag) : id)} onRemove={() => setFilters(prev => ({ ...prev, animal_ids: (prev.animal_ids || []).filter(x => x !== id) }))} />
                        );
                      })}
                    </div>
                  )}
                </Field>

                {/* Labels Multi-Select */}
                <Field label={t("reports.filterLabels")}>
                  <Select value="" onValueChange={(value) => {
                    if (!filters.labels?.includes(value)) {
                      setFilters(prev => ({ ...prev, labels: [...(prev.labels || []), value] }));
                    }
                  }}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("reports.selectLabelPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {allLabels.map((label: string) => (
                        <SelectItem key={label} value={label}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!!filters.labels?.length && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {filters.labels.map((label) => (
                        <FilterChip key={label} label={label} onRemove={() => setFilters(prev => ({ ...prev, labels: (prev.labels || []).filter(l => l !== label) }))} />
                      ))}
                    </div>
                  )}
                </Field>

                {/* Breeds, Lots, Status in a grid */}
                <FieldGrid cols={3}>
                  {/* Breeds */}
                  <Field label={t("reports.filterBreeds")}>
                    <Select value="" onValueChange={(value) => {
                      if (!filters.breed_ids?.includes(value)) {
                        setFilters(prev => ({ ...prev, breed_ids: [...(prev.breed_ids || []), value] }));
                      }
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("reports.selectPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {breeds.map((b: any) => (
                          <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!!filters.breed_ids?.length && (
                      <div className="flex flex-wrap gap-1">
                        {filters.breed_ids.map((id) => {
                          const b = breeds.find((x: any) => x.id === id);
                          return (
                            <FilterChip key={id} label={String(b?.name || id)} onRemove={() => setFilters(prev => ({ ...prev, breed_ids: (prev.breed_ids || []).filter(x => x !== id) }))} />
                          );
                        })}
                      </div>
                    )}
                  </Field>

                  {/* Lots */}
                  <Field label={t("reports.filterLots")}>
                    <Select value="" onValueChange={(value) => {
                      if (!filters.lot_ids?.includes(value)) {
                        setFilters(prev => ({ ...prev, lot_ids: [...(prev.lot_ids || []), value] }));
                      }
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("reports.selectPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {lots.map((l: any) => (
                          <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!!filters.lot_ids?.length && (
                      <div className="flex flex-wrap gap-1">
                        {filters.lot_ids.map((id) => {
                          const l = lots.find((x: any) => x.id === id);
                          return (
                            <FilterChip key={id} label={String(l?.name || id)} onRemove={() => setFilters(prev => ({ ...prev, lot_ids: (prev.lot_ids || []).filter(x => x !== id) }))} />
                          );
                        })}
                      </div>
                    )}
                  </Field>

                  {/* Status */}
                  <Field label={t("reports.filterStatuses")}>
                    <Select value="" onValueChange={(value) => {
                      if (!filters.status_ids?.includes(value)) {
                        setFilters(prev => ({ ...prev, status_ids: [...(prev.status_ids || []), value] }));
                      }
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("reports.selectPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {animalStatuses.map((s: any) => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!!filters.status_ids?.length && (
                      <div className="flex flex-wrap gap-1">
                        {filters.status_ids.map((id) => {
                          const s = animalStatuses.find((x: any) => x.id === id);
                          return (
                            <FilterChip key={id} label={String(s?.name || id)} onRemove={() => setFilters(prev => ({ ...prev, status_ids: (prev.status_ids || []).filter(x => x !== id) }))} />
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
            <Button onClick={downloadPDF} variant="outline">
              <Download />
              {t("reports.downloadPDF")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Visualization Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="summary">{t("reports.summary")}</TabsTrigger>
          <TabsTrigger value="charts">{t("reports.charts")}</TabsTrigger>
          <TabsTrigger value="tables">{t("reports.tables")}</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-4">
          {reportData?.summary && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              <StatCard icon={Users} label={t("reports.totalAnimals")} value={reportData.summary.total_animals} />
              <StatCard icon={CheckCircle} label={t("reports.activeAnimals")} value={reportData.summary.active_animals} />
              <StatCard icon={XCircle} label={t("reports.inactiveAnimals")} value={reportData.summary.inactive_animals} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="charts" className="space-y-4">
          {!reportData && (
            <EmptyState size="sm" icon={Activity} title={isLoading ? t("common.loading") : t("reports.noDataAvailable")} />
          )}

          {reportData && getFilteredAnimals().length > 0 && (
            <div className="space-y-6">
              {/* Status Distribution Pie Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-5 w-5" />
                    {t("reports.animalStatusDistribution")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: t("common.active"), value: reportData.summary?.active_animals || 0, color: 'hsl(var(--chart-6))' },
                          { name: t("common.inactive"), value: reportData.summary?.inactive_animals || 0, color: 'hsl(var(--muted-foreground))' }
                        ]}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        dataKey="value"
                      >
                        {[
                          { name: t("common.active"), value: reportData.summary?.active_animals || 0, color: 'hsl(var(--chart-6))' },
                          { name: t("common.inactive"), value: reportData.summary?.inactive_animals || 0, color: 'hsl(var(--muted-foreground))' }
                        ].map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Top Performers Bar Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Top 10 - {t("reports.topPerformers")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="w-full h-[280px] sm:h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={getFilteredAnimals()
                          .filter(animal => animal.total_liters > 0)
                          .sort((a, b) => b.total_liters - a.total_liters)
                          .slice(0, 10)
                          .map(animal => ({
                            tag: animal.tag || animal.name,
                            fullName: animal.name || animal.tag,
                            totalLiters: animal.total_liters,
                            avgPerRecord: Number(animal.avg_per_record.toFixed(1))
                          }))
                        }
                        margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                          dataKey="tag"
                          angle={-45}
                          textAnchor="end"
                          height={70}
                          interval={0}
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis tick={{ fontSize: 11 }} width={40} />
                        <Tooltip
                          contentStyle={{ backgroundColor: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                          labelStyle={{ color: 'hsl(var(--popover-foreground))', fontWeight: 'bold' }}
                          itemStyle={{ color: 'hsl(var(--muted-foreground))' }}
                          labelFormatter={(label: string, payload: any[]) => {
                            const item = payload?.[0]?.payload;
                            return item?.fullName ? `${item.fullName} (${label})` : label;
                          }}
                          formatter={(value: number) => [
                            `${value}L`,
                            t("reports.totalLiters")
                          ]}
                        />
                        <Legend />
                        <Bar dataKey="totalLiters" fill="hsl(var(--chart-1))" name={t("reports.totalLiters")} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Production Average Bar Chart */}
              {getFilteredAnimals().filter(animal => animal.records_count > 0).length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-5 w-5" />
                      Top 10 - {t("reports.averageProduction")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="w-full h-[280px] sm:h-[400px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={getFilteredAnimals()
                            .filter(animal => animal.records_count > 0)
                            .sort((a, b) => b.avg_per_record - a.avg_per_record)
                            .slice(0, 10)
                            .map(animal => ({
                              tag: animal.tag || animal.name,
                              fullName: animal.name || animal.tag,
                              avgProduction: Number(animal.avg_per_record.toFixed(1)),
                              recordsCount: animal.records_count
                            }))
                          }
                          margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="tag"
                            angle={-45}
                            textAnchor="end"
                            height={70}
                            interval={0}
                            tick={{ fontSize: 11 }}
                          />
                          <YAxis tick={{ fontSize: 11 }} width={40} />
                          <Tooltip
                            contentStyle={{ backgroundColor: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                            labelStyle={{ color: 'hsl(var(--popover-foreground))', fontWeight: 'bold' }}
                            itemStyle={{ color: 'hsl(var(--muted-foreground))' }}
                            labelFormatter={(label: string, payload: any[]) => {
                              const item = payload?.[0]?.payload;
                              return item?.fullName ? `${item.fullName} (${label})` : label;
                            }}
                            formatter={(value: number, name: string) => [
                              name === 'avgProduction' ? `${value}L` : `${value}`,
                              name === 'avgProduction' ? t("reports.avgPerRecord") : t("reports.recordsCount")
                            ]}
                          />
                          <Legend />
                          <Bar dataKey="avgProduction" fill="hsl(var(--chart-3))" name={t("reports.avgPerRecord")} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {reportData && (!reportData.animals || getFilteredAnimals().length === 0) && (
            <Card>
              <EmptyState size="sm" icon={Activity} title={t("reports.noAnimalsDataForCharts")} />
            </Card>
          )}
        </TabsContent>

        <TabsContent value="tables" className="space-y-4">
          {reportData?.animals && getFilteredAnimals().length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t("reports.animalPerformance")}</CardTitle>
              </CardHeader>
              <CardContent>
                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-lg border md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <SortableHeader
                            label={t("common.name")}
                            sortKey="name"
                            activeKey={animalSortKey}
                            direction={animalSortDir}
                            onSort={handleAnimalSort}
                            align="left"
                          />
                          <SortableHeader
                            label={t("reports.tagColumn")}
                            sortKey="tag"
                            activeKey={animalSortKey}
                            direction={animalSortDir}
                            onSort={handleAnimalSort}
                            align="left"
                          />
                          <SortableHeader
                            label={t("reports.animalStatus")}
                            sortKey="status"
                            activeKey={animalSortKey}
                            direction={animalSortDir}
                            onSort={handleAnimalSort}
                            align="center"
                          />
                          <SortableHeader
                            label={t("reports.totalLiters")}
                            sortKey="total_liters"
                            activeKey={animalSortKey}
                            direction={animalSortDir}
                            onSort={handleAnimalSort}
                            align="right"
                          />
                          <SortableHeader
                            label={t("reports.recordsCount")}
                            sortKey="records_count"
                            activeKey={animalSortKey}
                            direction={animalSortDir}
                            onSort={handleAnimalSort}
                            align="right"
                          />
                          <SortableHeader
                            label={t("reports.avgPerRecord")}
                            sortKey="avg_per_record"
                            activeKey={animalSortKey}
                            direction={animalSortDir}
                            onSort={handleAnimalSort}
                            align="right"
                          />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedAnimals.map((animal) => (
                          <TableRow key={animal.tag}>
                            <TableCell className="font-medium">{animal.name}</TableCell>
                            <TableCell className="text-muted-foreground">{animal.tag}</TableCell>
                            <TableCell className="text-center">{getStatusBadge(animal.status)}</TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {animal.total_liters.toLocaleString(APP_LOCALE)}L
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{animal.records_count}</TableCell>
                            <TableCell className="text-right tabular-nums">{animal.avg_per_record.toFixed(1)}L</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow className="font-semibold">
                          <TableCell className="font-bold">{t("reports.total")}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {calculateAnimalsTotals().totalAnimals} {t("animals.animalsFound")}
                          </TableCell>
                          <TableCell className="text-center">-</TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-info-strong">
                            {calculateAnimalsTotals().totalLiters.toLocaleString(APP_LOCALE)}L
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-success-strong">
                            {calculateAnimalsTotals().totalRecords.toLocaleString(APP_LOCALE)}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums">
                            {calculateAnimalsTotals().avgPerRecord.toFixed(1)}L
                          </TableCell>
                        </TableRow>
                      </TableFooter>
                    </Table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {/* Mobile Totals Card (moved to top) */}
                  <div className="rounded-lg border border-primary/40 bg-muted/50 p-4">
                    <div className="flex justify-between items-center mb-3">
                      <div className="font-bold text-lg">{t("reports.total")}</div>
                      <div className="text-sm text-muted-foreground">
                        {calculateAnimalsTotals().totalAnimals} {t("animals.animalsFound")}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="space-y-2">
                        <div>
                          <span className="text-muted-foreground text-xs">{t("reports.totalLiters")}: </span>
                          <span className="font-bold text-info-strong">
                            {calculateAnimalsTotals().totalLiters.toLocaleString(APP_LOCALE)}L
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground text-xs">{t("reports.recordsCount")}: </span>
                          <span className="font-bold text-success-strong">
                            {calculateAnimalsTotals().totalRecords.toLocaleString(APP_LOCALE)}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">{t("reports.avgPerRecord")}</div>
                        <div className="font-bold text-lg">
                          {calculateAnimalsTotals().avgPerRecord.toFixed(1)}L
                        </div>
                      </div>
                    </div>
                  </div>

                  {sortedAnimals.map((animal) => (
                      <div key={animal.tag} className="rounded-lg border bg-card p-3">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <div className="font-medium">{animal.name}</div>
                            <div className="text-sm text-muted-foreground">{animal.tag}</div>
                          </div>
                          <div>
                            {getStatusBadge(animal.status)}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div className="space-y-2">
                            <div>
                              <span className="text-muted-foreground text-xs">{t("reports.totalLiters")}: </span>
                              <span className="font-medium text-info-strong">
                                {animal.total_liters.toLocaleString(APP_LOCALE)}L
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-xs">{t("reports.recordsCount")}: </span>
                              <span className="font-medium">
                                {animal.records_count}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-muted-foreground">{t("reports.avgPerRecord")}</div>
                            <div className="font-medium text-success-strong">
                              {animal.avg_per_record.toFixed(1)}L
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
