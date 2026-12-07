import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, AlertTriangle, Syringe, Stethoscope, Search, Pencil, Heart, RefreshCw } from "lucide-react";
import { FloatingActionButton } from "@/components/ui/floating-action-button";
import { listHerdHealthRecords, type HerdHealthRecord, type HealthEventType } from "@/services/healthRecords";
import { formatDateOnly } from "@/utils/format";
import { getLocalDateString, getTodayLocalDateString, getTodayPlusDaysLocalDateString, toDate } from "@/utils/dateUtils";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { getApiErrorMessage } from "@/utils/errors";

type Period = "30" | "90" | "365" | "all";
const PAGE = 25;

const TYPE_KEYS: Record<HealthEventType, string> = {
  VACCINATION: "health.vaccination",
  TREATMENT: "health.treatment",
  VET_OBSERVATION: "health.vetObservation",
  EMERGENCY: "health.emergency",
};

const TYPE_BADGE: Record<HealthEventType, string> = {
  VACCINATION: "bg-info/10 text-info border-info/20",
  TREATMENT: "bg-warning/15 text-warning border-warning/25",
  VET_OBSERVATION: "bg-muted text-foreground border-border",
  EMERGENCY: "bg-destructive/10 text-destructive border-destructive/20",
};

/** Local calendar day of a record (YYYY-MM-DD). */
const dayOf = (iso: string) => getLocalDateString(new Date(iso));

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
  const [period, setPeriod] = useState<Period>("90");
  const [type, setType] = useState<"all" | HealthEventType>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);

  // One query for the whole history: the summary cards must not change with
  // the filters below them, and the list is filtered on the device.
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["health-records", "herd"],
    queryFn: () => listHerdHealthRecords(),
    staleTime: 60_000,
  });
  const records = useMemo(() => data ?? [], [data]);

  const today = getTodayLocalDateString();
  const monthPrefix = today.slice(0, 7);
  const in30 = getTodayPlusDaysLocalDateString(30);

  const summary = useMemo(() => {
    const withdrawalAnimals = new Set<string>();
    let thisMonth = 0;
    let treatmentsThisMonth = 0;
    const upcomingDoses = new Set<string>();
    for (const r of records) {
      if (r.withdrawal_until && r.withdrawal_until.slice(0, 10) >= today && dayOf(r.occurred_at) <= today) {
        withdrawalAnimals.add(r.animal_id);
      }
      if (dayOf(r.occurred_at).startsWith(monthPrefix)) {
        thisMonth++;
        if (r.event_type === "TREATMENT") treatmentsThisMonth++;
      }
      if (r.next_dose_date && r.next_dose_date >= today && r.next_dose_date <= in30) {
        upcomingDoses.add(r.id);
      }
    }
    return {
      inWithdrawal: withdrawalAnimals.size,
      thisMonth,
      treatmentsThisMonth,
      upcomingDoses: upcomingDoses.size,
    };
  }, [records, today, monthPrefix, in30]);

  const filtered = useMemo(() => {
    const from =
      period === "all" ? null : getTodayPlusDaysLocalDateString(-(Number(period) - 1));
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (from && dayOf(r.occurred_at) < from) return false;
      if (type !== "all" && r.event_type !== type) return false;
      if (q) {
        const hay = `${r.animal?.tag ?? ""} ${r.animal?.name ?? ""} ${recordDetail(r)} ${r.veterinarian ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, period, type, search]);

  const visible = filtered.slice(0, shown);
  const isInWithdrawal = (r: HerdHealthRecord) =>
    !!r.withdrawal_until && r.withdrawal_until.slice(0, 10) >= today;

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
        {perms.writeHealth && (
          <Button asChild className="hidden md:inline-flex">
            <Link to="/health/new">
              <Plus className="mr-2 h-4 w-4" />
              {t("health.newEvent")}
            </Link>
          </Button>
        )}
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
              <div className="text-2xl font-bold mt-1">{isLoading ? <Skeleton className="h-7 w-10" /> : c.value}</div>
              <p className="text-xs text-muted-foreground">{c.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="text-lg">{t("health.herdHistory")}</CardTitle>
          <div className="grid gap-2 sm:grid-cols-[1fr_180px_180px]">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShown(PAGE);
                }}
                placeholder={t("health.searchPlaceholder")}
                className="pl-8"
                aria-label={t("health.searchPlaceholder")}
              />
            </div>
            <Select value={type} onValueChange={(v) => { setType(v as typeof type); setShown(PAGE); }}>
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
            <Select value={period} onValueChange={(v) => { setPeriod(v as Period); setShown(PAGE); }}>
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
          ) : filtered.length === 0 ? (
            <div className="text-center py-10">
              <Heart className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">
                {records.length === 0 ? t("health.noHealthEvents") : t("health.noEventsForFilters")}
              </p>
              {records.length === 0 && perms.writeHealth && (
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
                    {isInWithdrawal(r) && (
                      <p className="text-xs text-warning font-medium mt-2">
                        {t("health.withdrawalUntilShort", { date: formatDateOnly(r.withdrawal_until!.slice(0, 10)) })}
                      </p>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex flex-col items-center gap-2 pt-4 text-sm text-muted-foreground">
                <span>{t("common.showingFiltered", { shown: visible.length, total: filtered.length })}</span>
                {visible.length < filtered.length && (
                  <Button variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE)}>
                    {t("common.showMore")}
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {perms.writeHealth && <FloatingActionButton to="/health/new" ariaLabel={t("health.newEvent")} />}
    </div>
  );
}
