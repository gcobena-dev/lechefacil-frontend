import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Info, Scale } from "lucide-react";
import { Page, PageHeader } from "@/components/ui/page";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import SortableHeader from "@/components/reports/SortableHeader";
import { ReportError } from "@/components/reports/ReportToolbar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/useTranslation";
import { getSiresReport, type ProgenyMetric, type ProgenyMetricKey, type SireReportRow } from "@/services/genealogy";
import { TONE_CLASS, toneOf, useMetricFormat, type Tone } from "@/components/genealogy/metricFormat";
import { cn } from "@/lib/utils";

const SERVICE_COLS: ProgenyMetricKey[] = ["semen_conception", "pregnancy_loss"];
const DAUGHTER_COLS: ProgenyMetricKey[] = [
  "heifer_conception",
  "cow_conception",
  "days_open",
  "age_first_calving_months",
  "still_in_herd",
];
type SortKey = ProgenyMetricKey | "daughters" | "milk";
/** Milk index under which the daughters count as "the same as the herd". */
const MILK_SAME = 0.05;

const metricOf = (row: { metrics: ProgenyMetric[] }, key: ProgenyMetricKey) => row.metrics.find((m) => m.key === key);

function sortValue(row: SireReportRow, key: SortKey): number | null {
  if (key === "daughters") return row.daughters;
  if (key === "milk") return row.milk?.index ?? null;
  return metricOf(row, key)?.value ?? null;
}

function MetricCell({ m }: { m?: ProgenyMetric }) {
  const { t } = useTranslation();
  const fmt = useMetricFormat();
  if (!m || m.value == null) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="leading-tight">
      <span className={cn("whitespace-nowrap font-medium tabular-nums", TONE_CLASS[toneOf(m)])}>{fmt.value(m.key, m.value)}</span>
      <span className="block text-xs text-muted-foreground tabular-nums">{t("reproduction.sireCompare.nShort", { n: m.n })}</span>
    </div>
  );
}

/** Every bull side by side: his services and how his daughters do on this farm. */
export default function SireCompare() {
  const { t } = useTranslation();
  const fmt = useMetricFormat();
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "daughters", desc: true });
  const { data, isLoading, error } = useQuery({ queryKey: ["genealogy", "sires-report"], queryFn: getSiresReport });

  const rows = useMemo(() => {
    const list = [...(data?.rows ?? [])];
    return list.sort((a, b) => {
      const va = sortValue(a, sort.key);
      const vb = sortValue(b, sort.key);
      if (va == null && vb == null) return a.label.localeCompare(b.label);
      if (va == null) return 1; // no data always last
      if (vb == null) return -1;
      return sort.desc ? vb - va : va - vb;
    });
  }, [data, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: true }));
  const sortProps = (k: SortKey) => ({
    sortKey: k,
    activeKey: sort.key,
    direction: (sort.desc ? "desc" : "asc") as "asc" | "desc",
    onSort: (key: string) => toggleSort(key as SortKey),
    align: "right" as const,
    // Long labels wrap on two lines instead of pushing the last columns out of view
    className: "h-auto min-w-16 max-w-28 px-2 py-2 align-bottom whitespace-normal [&_span]:text-right",
  });

  const milkCell = (row: SireReportRow) => {
    const m = row.milk;
    if (!m || m.index == null) return null;
    const pct = Math.round(Math.abs(m.index) * 100);
    const tone: Tone = m.low_confidence ? "few" : Math.abs(m.index) < MILK_SAME ? "same" : m.index > 0 ? "good" : "bad";
    return {
      text: m.index >= 0 ? t("reproduction.sireCompare.milkValueUp", { pct }) : t("reproduction.sireCompare.milkValueDown", { pct }),
      n: m.daughters_with_data,
      tone,
    };
  };

  const sireHref = (row: SireReportRow) =>
    row.sire_catalog_id ? `/reproduction/sires/${row.sire_catalog_id}` : row.animal_id ? `/animals/${row.animal_id}` : null;

  const herdMetric = (key: ProgenyMetricKey) => data?.herd.find((m) => m.key === key);
  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "daughters", label: t("reproduction.sireCompare.daughtersCount") },
    { key: "milk", label: t("reproduction.sireCompare.milk") },
    ...[...SERVICE_COLS, ...DAUGHTER_COLS].map((k) => ({ key: k as SortKey, label: t(`animals.family.metric.${k}`) })),
  ];

  return (
    <Page>
      <PageHeader
        title={t("reproduction.sireCompare.title")}
        description={t("reproduction.sireCompare.description")}
        back="/reproduction/sires"
        backLabel={t("common.back")}
      />

      <Alert variant="info">
        <Info className="h-4 w-4" />
        <AlertDescription className="text-foreground">{t("reproduction.sireCompare.explain", { min: data?.min_n ?? 5 })}</AlertDescription>
      </Alert>

      {error ? (
        <ReportError error={error} fallback={t("reproduction.sireCompare.loadError")} />
      ) : isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : rows.length === 0 ? (
        <EmptyState icon={Scale} title={t("reproduction.sireCompare.empty")} />
      ) : (
        <>
          {/* Desktop: one table, sortable by any column */}
          <Card className="hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead />
                  <TableHead colSpan={SERVICE_COLS.length} className="border-l text-center">
                    {t("reproduction.sireCompare.services")}
                  </TableHead>
                  <TableHead colSpan={DAUGHTER_COLS.length + 2} className="border-l text-center">
                    {t("reproduction.sireCompare.daughters")}
                  </TableHead>
                </TableRow>
                <TableRow>
                  <TableHead>{t("reproduction.sireCompare.sire")}</TableHead>
                  {SERVICE_COLS.map((k) => (
                    <SortableHeader key={k} {...sortProps(k)} label={t(`animals.family.metric.${k}`)} />
                  ))}
                  <SortableHeader {...sortProps("daughters")} label={t("reproduction.sireCompare.daughtersCount")} />
                  <SortableHeader {...sortProps("milk")} label={t("reproduction.sireCompare.milk")} />
                  {DAUGHTER_COLS.map((k) => (
                    <SortableHeader key={k} {...sortProps(k)} label={t(`animals.family.metric.${k}`)} />
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="bg-muted/40 text-muted-foreground hover:bg-muted/40">
                  <TableCell className="font-medium">{t("reproduction.sireCompare.herdRow")}</TableCell>
                  {SERVICE_COLS.map((k) => (
                    <TableCell key={k} className="whitespace-nowrap text-right tabular-nums">
                      {fmt.value(k, herdMetric(k)?.value)}
                    </TableCell>
                  ))}
                  <TableCell />
                  <TableCell />
                  {DAUGHTER_COLS.map((k) => (
                    <TableCell key={k} className="whitespace-nowrap text-right tabular-nums">
                      {fmt.value(k, herdMetric(k)?.value)}
                    </TableCell>
                  ))}
                </TableRow>
                {rows.map((row) => {
                  const href = sireHref(row);
                  const milk = milkCell(row);
                  return (
                    <TableRow key={`${row.sire_catalog_id}-${row.animal_id}`}>
                      <TableCell className="max-w-44">
                        {href ? (
                          <Link to={href} className="block truncate font-medium hover:underline" title={row.label}>
                            {row.label}
                          </Link>
                        ) : (
                          <span className="block truncate font-medium">{row.label}</span>
                        )}
                      </TableCell>
                      {SERVICE_COLS.map((k) => (
                        <TableCell key={k} className="text-right">
                          <MetricCell m={metricOf(row, k)} />
                        </TableCell>
                      ))}
                      <TableCell className="text-right tabular-nums">{row.daughters || "—"}</TableCell>
                      <TableCell className="text-right">
                        {milk ? (
                          <div className="leading-tight">
                            <span className={cn("font-medium tabular-nums", TONE_CLASS[milk.tone])}>{milk.text}</span>
                            <span className="block text-xs text-muted-foreground">
                              {t("reproduction.sireCompare.nShort", { n: milk.n })}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      {DAUGHTER_COLS.map((k) => (
                        <TableCell key={k} className="text-right">
                          <MetricCell m={metricOf(row, k)} />
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          {/* Phone: one card per bull, only the figures it has */}
          <div className="space-y-3 md:hidden">
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-sm text-muted-foreground">{t("reproduction.sireCompare.sortBy")}</span>
              <Select value={sort.key} onValueChange={(k) => setSort({ key: k as SortKey, desc: true })}>
                <SelectTrigger size="sm" className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((o) => (
                    <SelectItem key={o.key} value={o.key}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Card className="bg-muted/40">
              <CardContent className="space-y-2 p-4">
                <p className="font-medium">{t("reproduction.sireCompare.herdRow")}</p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {(data?.herd ?? [])
                    .filter((m) => m.value != null)
                    .map((m) => (
                      <div key={m.key}>
                        <dt className="text-xs text-muted-foreground">{t(`animals.family.metric.${m.key}`)}</dt>
                        <dd className="font-medium tabular-nums">{fmt.value(m.key, m.value)}</dd>
                      </div>
                    ))}
                </dl>
              </CardContent>
            </Card>
            {rows.map((row) => {
              const href = sireHref(row);
              const milk = milkCell(row);
              const shown = [...SERVICE_COLS, ...DAUGHTER_COLS]
                .map((k) => metricOf(row, k))
                .filter((m): m is ProgenyMetric => !!m && m.value != null);
              return (
                <Card key={`${row.sire_catalog_id}-${row.animal_id}`}>
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      {href ? (
                        <Link to={href} className="min-w-0 truncate font-medium hover:underline">
                          {row.label}
                        </Link>
                      ) : (
                        <span className="min-w-0 truncate font-medium">{row.label}</span>
                      )}
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {t("reproduction.sireCompare.offspring", { count: row.offspring })}
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      {milk && (
                        <div>
                          <dt className="text-xs text-muted-foreground">{t("reproduction.sireCompare.milk")}</dt>
                          <dd className={cn("font-medium tabular-nums", TONE_CLASS[milk.tone])}>{milk.text}</dd>
                        </div>
                      )}
                      {shown.map((m) => (
                        <div key={m.key}>
                          <dt className="text-xs text-muted-foreground">{t(`animals.family.metric.${m.key}`)}</dt>
                          <dd>
                            <span className={cn("font-medium tabular-nums", TONE_CLASS[toneOf(m)])}>
                              {fmt.value(m.key, m.value)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {" "}
                              · {t("reproduction.sireCompare.nShort", { n: m.n })}
                            </span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </Page>
  );
}
