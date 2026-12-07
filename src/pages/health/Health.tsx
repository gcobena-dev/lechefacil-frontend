import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProtocolsDuePanel from "@/components/health/ProtocolsDuePanel";
import HealthProtocolsPanel from "@/components/health/HealthProtocolsPanel";
import MastitisPanel from "@/components/health/MastitisPanel";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Page, PageHeader, FilterBar } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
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
      tone: summary.inWithdrawal > 0 ? "text-warning-strong" : "text-muted-foreground",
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
    <Page width="wide">
      <PageHeader
        title={t("health.pageTitle")}
        description={t("health.pageSubtitle")}
        actions={
          <>
            <ExportExcelButton
              size="default"
              onExport={() => exportHerdHealthRecordsXlsx(filters)}
            />
            {perms.writeHealth && (
              <>
                <Button asChild variant="outline" title={t("health.bulkEventLong")}>
                  <Link to="/health/bulk">
                    <Users />
                    {t("health.bulkEvent")}
                  </Link>
                </Button>
                <Button asChild className="hidden md:inline-flex">
                  <Link to="/health/new">
                    <Plus />
                    {t("health.newEvent")}
                  </Link>
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Summary: a compact strip on phones, cards on larger screens */}
      <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible">
        {summaryCards.map((c) => (
          <StatCard
            key={c.label}
            className="min-w-[150px] flex-1"
            label={c.label}
            value={isLoadingSummary ? <Skeleton className="h-7 w-10" /> : c.value}
            hint={c.hint}
            icon={c.icon}
            iconClassName={c.tone}
          />
        ))}
      </div>

      <Tabs value={tab} onValueChange={changeTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="history">
            <History />
            {t("health.tabHistory")}
          </TabsTrigger>
          <TabsTrigger value="due">
            <CalendarCheck />
            {t("protocols.dueTab")}
          </TabsTrigger>
          <TabsTrigger value="protocols">
            <ClipboardList />
            {t("protocols.tab")}
          </TabsTrigger>
          <TabsTrigger value="mastitis">
            <Droplets />
            {t("udder.herdTitle")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="due" className="mt-0">
          <Card>
            <CardHeader>
              <CardTitle>{t("protocols.dueTitle")}</CardTitle>
              <CardDescription>{t("protocols.dueSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ProtocolsDuePanel />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="protocols" className="mt-0">
          <Card>
            <CardHeader>
              <CardTitle>{t("protocols.title")}</CardTitle>
              <CardDescription>{t("protocols.subtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <HealthProtocolsPanel />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mastitis" className="mt-0">
          <Card>
            <CardHeader>
              <CardTitle>{t("udder.herdTitle")}</CardTitle>
              <CardDescription>{t("udder.herdSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <MastitisPanel />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-0">
      <Card>
        <CardHeader className="gap-3">
          <CardTitle>{t("health.herdHistory")}</CardTitle>
          <FilterBar>
            <div className="flex min-w-0 gap-1">
              <div className="flex-1 min-w-0">
                <SearchableAnimalSelect
                  value={animalId}
                  onValueChange={(v) => { setAnimalId(v); resetPage(); }}
                  placeholder={t("health.allAnimals")}
                  statusCodes=""
                  size="sm"
                />
              </div>
              {animalId && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.clear")}
                  onClick={() => { setAnimalId(""); resetPage(); }}
                >
                  <X />
                </Button>
              )}
            </div>
            <Select value={type} onValueChange={(v) => { setType(v as typeof type); resetPage(); }}>
              <SelectTrigger size="sm" aria-label={t("health.eventType")} className="sm:w-44">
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
              <SelectTrigger size="sm" aria-label={t("health.period")} className="sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">{t("health.last30Days")}</SelectItem>
                <SelectItem value="90">{t("health.last90Days")}</SelectItem>
                <SelectItem value="365">{t("health.lastYear")}</SelectItem>
                <SelectItem value="all">{t("health.allHistory")}</SelectItem>
              </SelectContent>
            </Select>
          </FilterBar>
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
            <EmptyState
              size="sm"
              icon={AlertTriangle}
              title={getApiErrorMessage(error, t("health.loadError"))}
              action={
                <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
                  <RefreshCw />
                  {t("common.retry")}
                </Button>
              }
            />
          ) : visible.length === 0 ? (
            <EmptyState
              size="sm"
              icon={Heart}
              title={hasFilters ? t("health.noEventsForFilters") : t("health.noHealthEvents")}
              action={
                !hasFilters && perms.writeHealth && (
                  <Button asChild variant="outline">
                    <Link to="/health/new">
                      <Plus />
                      {t("health.newEvent")}
                    </Link>
                  </Button>
                )
              }
            />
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
                          <Badge variant={TYPE_BADGE[r.event_type]}>{t(TYPE_KEYS[r.event_type])}</Badge>
                        </TableCell>
                        <TableCell className="max-w-[280px] truncate" title={recordDetail(r)}>{recordDetail(r) || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {r.withdrawal_until ? (
                            <span className={isInWithdrawal(r) ? "text-warning-strong font-medium" : "text-muted-foreground"}>
                              {isInWithdrawal(r) ? t("health.withdrawalUntilShort", { date: formatDateOnly(r.withdrawal_until.slice(0, 10)) }) : formatDateOnly(r.withdrawal_until.slice(0, 10))}
                            </span>
                          ) : "-"}
                        </TableCell>
                        <TableCell>{r.veterinarian || "-"}</TableCell>
                        {perms.writeHealth && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              
                              aria-label={t("health.editRecordAria")}
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/animals/${r.animal_id}/health/${r.id}/edit`);
                              }}
                            >
                              <Pencil />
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
                    className="w-full rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-muted/40 active:bg-muted/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{animalLabel(r)}</div>
                        <div className="text-xs text-muted-foreground">{formatDateOnly(toDate(r.occurred_at))}</div>
                      </div>
                      <Badge variant={TYPE_BADGE[r.event_type]} className="shrink-0">{t(TYPE_KEYS[r.event_type])}</Badge>
                    </div>
                    {recordDetail(r) && <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{recordDetail(r)}</p>}
                    {isInWithdrawal(r) && r.withdrawal_until && (
                      <p className="text-xs text-warning-strong font-medium mt-2">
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
                    <ChevronLeft />
                    {t("common.previous")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={(page + 1) * PAGE >= total || isFetching}
                  >
                    {t("common.next")}
                    <ChevronRight />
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
    </Page>
  );
}
