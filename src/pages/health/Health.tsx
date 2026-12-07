import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProtocolsDuePanel from "@/components/health/ProtocolsDuePanel";
import HealthProtocolsPanel from "@/components/health/HealthProtocolsPanel";
import MastitisPanel from "@/components/health/MastitisPanel";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import SearchableAnimalSelect from "@/components/milk/SearchableAnimalSelect";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, AlertTriangle, Syringe, Stethoscope, Pencil, Heart, RefreshCw, X, ChevronLeft, ChevronRight, Users, History, CalendarCheck, ClipboardList, Droplets } from "lucide-react";
import { FloatingActionButton } from "@/components/ui/floating-action-button";
import {
  listAllHerdHealthRecords,
  exportHerdHealthRecordsXlsx,
  listHerdHealthRecords,
  type HerdHealthRecord,
  type HealthEventType,
} from "@/services/healthRecords";
import { formatDateOnly } from "@/utils/format";
import { getTodayLocalDateString, getTodayPlusDaysLocalDateString, toDate } from "@/utils/dateUtils";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { getApiErrorMessage } from "@/utils/errors";
import { HEALTH_TYPE_BADGE, HEALTH_TYPE_KEYS } from "@/components/health/healthTypes";

type Period = "30" | "90" | "365" | "all";
const TABS = ["history", "due", "protocols", "mastitis"] as const;
type HealthTab = (typeof TABS)[number];
const PAGE = 25;

const TYPE_KEYS = HEALTH_TYPE_KEYS;
const TYPE_BADGE = HEALTH_TYPE_BADGE;

function animalLabel(r: HerdHealthRecord) {
  if (!r.animal) return "-";
  return r.animal.name ? `${r.animal.tag} · ${r.animal.name}` : r.animal.tag;
}

function recordDetail(r: HerdHealthRecord) {
  return r.vaccine_name || r.medication || r.notes || "";
}

export default function Health() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const perms = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") as HealthTab | null;
  const tab: HealthTab = requestedTab && TABS.includes(requestedTab) ? requestedTab : "history";
  const changeTab = (v: string) => setSearchParams(v === "history" ? {} : { tab: v }, { replace: true });
  const [period, setPeriod] = useState<Period>("90");
  const [type, setType] = useState<"all" | HealthEventType>("all");
  const [animalId, setAnimalId] = useState("");
  const [onlyWithdrawal, setOnlyWithdrawal] = useState(false);
  const [page, setPage] = useState(0);

  const today = getTodayLocalDateString();
  const monthStart = `${today.slice(0, 7)}-01`;
  const in30 = getTodayPlusDaysLocalDateString(30);

  // The summary is about today and does not move with the filters below it.
  const summaryQuery = useQuery({
    queryKey: ["health-records", "summary", today],
    queryFn: async () => {
      const [withdrawal, month, treatments, vaccinations] = await Promise.all([
        listAllHerdHealthRecords({ in_withdrawal: true }),
        listHerdHealthRecords({ date_from: monthStart, date_to: today, limit: 1 }),
        listHerdHealthRecords({ date_from: monthStart, date_to: today, event_type: "TREATMENT", limit: 1 }),
        // Next doses fall at most a year after the vaccination
        listAllHerdHealthRecords({ event_type: "VACCINATION", date_from: getTodayPlusDaysLocalDateString(-400) }),
      ]);
      return {
        inWithdrawal: new Set(withdrawal.map((r) => r.animal_id)).size,
        thisMonth: month.total,
        treatmentsThisMonth: treatments.total,
        upcomingDoses: vaccinations.filter(
          (r) => r.next_dose_date && r.next_dose_date >= today && r.next_dose_date <= in30
        ).length,
      };
    },
    staleTime: 60_000,
  });
  const summary = summaryQuery.data ?? { inWithdrawal: 0, thisMonth: 0, treatmentsThisMonth: 0, upcomingDoses: 0 };

  const filters = useMemo(
    () => ({
      date_from: period === "all" ? undefined : getTodayPlusDaysLocalDateString(-(Number(period) - 1)),
      date_to: undefined as string | undefined,
      event_type: type === "all" ? undefined : type,
      animal_id: animalId || undefined,
      in_withdrawal: onlyWithdrawal || undefined,
    }),
    [period, type, animalId, onlyWithdrawal]
  );

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["health-records", "herd", filters, page],
    queryFn: () => listHerdHealthRecords({ ...filters, limit: PAGE, offset: page * PAGE }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const visible = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasFilters = period !== "all" || type !== "all" || !!animalId || onlyWithdrawal;
  const isLoadingSummary = summaryQuery.isLoading;

  const resetPage = () => setPage(0);
  const isInWithdrawal = (r: HerdHealthRecord) =>
    r.in_withdrawal ?? (!!r.withdrawal_until && r.withdrawal_until.slice(0, 10) >= today);

  const openRecord = (r: HerdHealthRecord) => navigate(`/animals/${r.animal_id}?tab=health`);

  const summaryCards = [
    {
      label: t("health.summaryInWithdrawal"),
      hint: t("health.summaryInWithdrawalHint"),
      value: summary.inWithdrawal,
      icon: AlertTriangle,
      tone: summary.inWithdrawal > 0 ? "text-warning" : "text-muted-foreground",
    },
    {
      label: t("health.summaryThisMonth"),
      hint: t("health.summaryTreatmentsThisMonth", { count: summary.treatmentsThisMonth }),
      value: summary.thisMonth,
      icon: Stethoscope,
      tone: "text-primary",
    },
    {
      label: t("health.summaryUpcomingDoses"),
      hint: t("health.summaryUpcomingDosesHint"),
      value: summary.upcomingDoses,
      icon: Syringe,
      tone: "text-info",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{t("health.pageTitle")}</h1>
          <p className="text-muted-foreground text-sm sm:text-base">{t("health.pageSubtitle")}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <ExportExcelButton
            compact
            className="h-10"
            onExport={() => exportHerdHealthRecordsXlsx(filters)}
          />
          {perms.writeHealth && (
          <>
            <Button asChild variant="outline" title={t("health.bulkEventLong")}>
              <Link to="/health/bulk">
                <Users className="h-4 w-4 sm:mr-2" />
                <span className="sr-only sm:not-sr-only">{t("health.bulkEvent")}</span>
              </Link>
            </Button>
            <Button asChild className="hidden md:inline-flex">
              <Link to="/health/new">
                <Plus className="mr-2 h-4 w-4" />
                {t("health.newEvent")}
              </Link>
            </Button>
          </>
          )}
        </div>
      </div>

      {/* Summary: a compact strip on phones, cards on larger screens */}
      <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible">
        {summaryCards.map((c) => (
          <Card key={c.label} className="min-w-[150px] flex-1">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">{c.label}</p>
                <c.icon className={`h-4 w-4 shrink-0 ${c.tone}`} />
              </div>
              <div className="text-2xl font-bold mt-1">{isLoadingSummary ? <Skeleton className="h-7 w-10" /> : c.value}</div>
              <p className="text-xs text-muted-foreground">{c.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={tab} onValueChange={changeTab} className="space-y-4">
        <TabsList className="w-full flex-nowrap justify-start overflow-x-auto h-auto">
          <TabsTrigger value="history" className="flex shrink-0 items-center gap-1.5">
            <History className="h-4 w-4" />
            {t("health.tabHistory")}
          </TabsTrigger>
          <TabsTrigger value="due" className="flex shrink-0 items-center gap-1.5">
            <CalendarCheck className="h-4 w-4" />
            {t("protocols.dueTab")}
          </TabsTrigger>
          <TabsTrigger value="protocols" className="flex shrink-0 items-center gap-1.5">
            <ClipboardList className="h-4 w-4" />
            {t("protocols.tab")}
          </TabsTrigger>
          <TabsTrigger value="mastitis" className="flex shrink-0 items-center gap-1.5">
            <Droplets className="h-4 w-4" />
            {t("udder.herdTitle")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="due" className="mt-0">
          <Card>
            <CardHeader className="px-3 pb-3 sm:px-6">
              <CardTitle className="text-lg">{t("protocols.dueTitle")}</CardTitle>
              <p className="text-sm text-muted-foreground">{t("protocols.dueSubtitle")}</p>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              <ProtocolsDuePanel />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="protocols" className="mt-0">
          <Card>
            <CardHeader className="px-3 pb-3 sm:px-6">
              <CardTitle className="text-lg">{t("protocols.title")}</CardTitle>
              <p className="text-sm text-muted-foreground">{t("protocols.subtitle")}</p>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              <HealthProtocolsPanel />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mastitis" className="mt-0">
          <Card>
            <CardHeader className="px-3 pb-3 sm:px-6">
              <CardTitle className="text-lg">{t("udder.herdTitle")}</CardTitle>
              <p className="text-sm text-muted-foreground">{t("udder.herdSubtitle")}</p>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              <MastitisPanel />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-0">
      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="text-lg">{t("health.herdHistory")}</CardTitle>
          <div className="grid gap-2 sm:grid-cols-[1fr_180px_180px]">
            <div className="flex gap-1 min-w-0">
              <div className="flex-1 min-w-0">
                <SearchableAnimalSelect
                  value={animalId}
                  onValueChange={(v) => { setAnimalId(v); resetPage(); }}
                  placeholder={t("health.allAnimals")}
                  statusCodes=""
                />
              </div>
              {animalId && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("common.clear")}
                  onClick={() => { setAnimalId(""); resetPage(); }}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            <Select value={type} onValueChange={(v) => { setType(v as typeof type); resetPage(); }}>
              <SelectTrigger aria-label={t("health.eventType")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("health.allTypes")}</SelectItem>
                {(Object.keys(TYPE_KEYS) as HealthEventType[]).map((k) => (
                  <SelectItem key={k} value={k}>{t(TYPE_KEYS[k])}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={period} onValueChange={(v) => { setPeriod(v as Period); resetPage(); }}>
              <SelectTrigger aria-label={t("health.period")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">{t("health.last30Days")}</SelectItem>
                <SelectItem value="90">{t("health.last90Days")}</SelectItem>
                <SelectItem value="365">{t("health.lastYear")}</SelectItem>
                <SelectItem value="all">{t("health.allHistory")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="health-only-withdrawal"
              checked={onlyWithdrawal}
              onCheckedChange={(v) => { setOnlyWithdrawal(v); resetPage(); }}
            />
            <Label htmlFor="health-only-withdrawal" className="text-sm font-normal">
              {t("health.onlyInWithdrawal")}
            </Label>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : error ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-destructive text-sm">{getApiErrorMessage(error, t("health.loadError"))}</p>
              <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
                <RefreshCw className="h-4 w-4 mr-2" />
                {t("common.retry")}
              </Button>
            </div>
          ) : visible.length === 0 ? (
            <div className="text-center py-10">
              <Heart className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">
                {hasFilters ? t("health.noEventsForFilters") : t("health.noHealthEvents")}
              </p>
              {!hasFilters && perms.writeHealth && (
                <Button asChild variant="outline" className="mt-4">
                  <Link to="/health/new">
                    <Plus className="mr-2 h-4 w-4" />
                    {t("health.newEvent")}
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("health.date")}</TableHead>
                      <TableHead>{t("health.animal")}</TableHead>
                      <TableHead>{t("health.eventType")}</TableHead>
                      <TableHead>{t("health.detail")}</TableHead>
                      <TableHead>{t("health.withdrawal")}</TableHead>
                      <TableHead>{t("health.veterinarian")}</TableHead>
                      {perms.writeHealth && <TableHead className="w-10" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((r) => (
                      <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openRecord(r)}>
                        <TableCell className="whitespace-nowrap">{formatDateOnly(toDate(r.occurred_at))}</TableCell>
                        <TableCell className="font-medium">{animalLabel(r)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={TYPE_BADGE[r.event_type]}>{t(TYPE_KEYS[r.event_type])}</Badge>
                        </TableCell>
                        <TableCell className="max-w-[280px] truncate" title={recordDetail(r)}>{recordDetail(r) || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {r.withdrawal_until ? (
                            <span className={isInWithdrawal(r) ? "text-warning font-medium" : "text-muted-foreground"}>
                              {isInWithdrawal(r) ? t("health.withdrawalUntilShort", { date: formatDateOnly(r.withdrawal_until.slice(0, 10)) }) : formatDateOnly(r.withdrawal_until.slice(0, 10))}
                            </span>
                          ) : "-"}
                        </TableCell>
                        <TableCell>{r.veterinarian || "-"}</TableCell>
                        {perms.writeHealth && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={t("health.editRecordAria")}
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/animals/${r.animal_id}/health/${r.id}/edit`);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile */}
              <div className="md:hidden space-y-3">
                {visible.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => openRecord(r)}
                    className="w-full text-left border border-border rounded-lg p-3 bg-card active:bg-muted/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{animalLabel(r)}</div>
                        <div className="text-xs text-muted-foreground">{formatDateOnly(toDate(r.occurred_at))}</div>
                      </div>
                      <Badge variant="outline" className={`shrink-0 ${TYPE_BADGE[r.event_type]}`}>{t(TYPE_KEYS[r.event_type])}</Badge>
                    </div>
                    {recordDetail(r) && <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{recordDetail(r)}</p>}
                    {isInWithdrawal(r) && r.withdrawal_until && (
                      <p className="text-xs text-warning font-medium mt-2">
                        {t("health.withdrawalUntilShort", { date: formatDateOnly(r.withdrawal_until!.slice(0, 10)) })}
                      </p>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-4 text-sm text-muted-foreground">
                <span>
                  {t("common.showingRange", {
                    from: page * PAGE + 1,
                    to: page * PAGE + visible.length,
                    total,
                  })}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0 || isFetching}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    {t("common.previous")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={(page + 1) * PAGE >= total || isFetching}
                  >
                    {t("common.next")}
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
        </TabsContent>
      </Tabs>

      {perms.writeHealth && <FloatingActionButton to="/health/new" ariaLabel={t("health.newEvent")} />}
    </div>
  );
}
