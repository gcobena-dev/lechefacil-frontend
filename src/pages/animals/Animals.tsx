import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { FloatingActionButton } from "@/components/ui/floating-action-button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Page, PageHeader, FilterBar } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import WithdrawalBadge from "@/components/animals/WithdrawalBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import {
  Plus,
  Search,
  Edit,
  Milk,
  Beef,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { listAnimals, exportAnimalsXlsx, type ListAnimalsParams } from "@/services/animals";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { useTranslation } from "@/hooks/useTranslation";
import { getAnimalImageUrl, getStatusKeyFromCode } from "@/utils/animals";
import { AnimalPhotoLightbox } from "@/components/animals/AnimalPhotoLightbox";
import AnimalsFilters, {
  EMPTY_ANIMAL_FILTERS,
  normalizeAnimalFilters,
  type AnimalFilterState,
} from "@/components/animals/AnimalsFilters";
import { ReproStatusBadge } from "@/components/animals/ReproStatusBadge";
import { getPref, setPref, hasPref } from "@/utils/prefs";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useAnimalStatuses,
  activeStatusCodes,
  inactiveStatusCodes,
} from "@/hooks/useAnimalStatuses";

const FILTERS_PREF_KEY = 'prefs:animals:filters';

export default function Animals() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const perms = usePermissions();
  const [searchTerm, setSearchTerm] = useState(() => getPref<string>('prefs:animals:search', '', { session: true }));
  const [filters, setFilters] = useState<AnimalFilterState>(() =>
    normalizeAnimalFilters(getPref<AnimalFilterState>(FILTERS_PREF_KEY, EMPTY_ANIMAL_FILTERS, { session: true })),
  );
  // Until the default status filter is resolved we don't query or persist,
  // so the list never flashes sold/dead animals on first load.
  const [filtersReady, setFiltersReady] = useState(() =>
    hasPref(FILTERS_PREF_KEY, { session: true }),
  );
  const [pageSize, setPageSize] = useState<number>(() => getPref<number>('prefs:animals:pageSize', 10, { session: true }));
  const [page, setPage] = useState<number>(() => getPref<number>('prefs:animals:page', 0, { session: true }));
  const [sortBy, setSortBy] = useState<string>(() => getPref<string>('prefs:animals:sortBy', 'tag', { session: true }));
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(() => getPref<'asc' | 'desc'>('prefs:animals:sortDir', 'asc', { session: true }));

  // Persist changes during the session
  useEffect(() => { setPref('prefs:animals:search', searchTerm, { session: true }); }, [searchTerm]);
  useEffect(() => {
    if (filtersReady) setPref(FILTERS_PREF_KEY, filters, { session: true });
  }, [filters, filtersReady]);
  useEffect(() => { setPref('prefs:animals:pageSize', pageSize, { session: true }); }, [pageSize]);
  useEffect(() => { setPref('prefs:animals:page', page, { session: true }); }, [page]);
  useEffect(() => { setPref('prefs:animals:sortBy', sortBy, { session: true }); }, [sortBy]);
  useEffect(() => { setPref('prefs:animals:sortDir', sortDir, { session: true }); }, [sortDir]);

  const {
    data: statuses = [],
    isSuccess: statusesLoaded,
    isError: statusesFailed,
  } = useAnimalStatuses();

  // Default view: only the animals still in the herd. The status checkboxes
  // show exactly that selection, so it is visible and easy to undo.
  useEffect(() => {
    if (filtersReady) return;
    if (statusesLoaded) {
      setFilters((prev) => ({ ...prev, status: activeStatusCodes(statuses) }));
      setFiltersReady(true);
    } else if (statusesFailed) {
      // Never block the list because the status catalog failed to load
      setFiltersReady(true);
    }
  }, [filtersReady, statusesLoaded, statusesFailed, statuses]);

  // The list's filters, shared by the page query and the Excel export.
  const filterParams: Omit<ListAnimalsParams, "limit" | "offset"> = {
    q: searchTerm || undefined,
    sort_by: sortBy,
    sort_dir: sortDir,
    status_codes: filters.status.length ? filters.status.join(',') : undefined,
    breed_ids: filters.breed.length ? filters.breed : undefined,
    lot_ids: filters.lot.length ? filters.lot : undefined,
    sex: filters.sex.length ? filters.sex : undefined,
    labels: filters.labels.length ? filters.labels : undefined,
    in_milk_withdrawal:
      filters.in_milk_withdrawal.length === 1
        ? filters.in_milk_withdrawal[0] === 'true'
        : undefined,
    repro_status: filters.repro.length ? filters.repro : undefined,
  };

  const { data, isPending } = useQuery({
    enabled: filtersReady,
    queryKey: ["animals", { q: searchTerm, limit: pageSize, offset: page * pageSize, sortBy, sortDir, filters }],
    queryFn: () => listAnimals({
      ...filterParams,
      limit: pageSize,
      offset: page * pageSize,
    }),
  });


  // All filtering happens server-side, so the rows, total and summary
  // returned by the API already reflect the active filters.
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const summary = data?.summary ?? { production: 0, withdrawn: 0, other: 0, total: 0 };

  const onSort = (key: string) => {
    setPage(0);
    setSortBy((prev) => {
      if (prev === key) {
        // toggle direction
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        return prev;
      }
      // change key, keep asc by default
      setSortDir('asc');
      return key;
    });
  };

  const renderHeader = (label: string, key: string) => {
    const isActive = sortBy === key;
    const icon = !isActive ? (
      <ArrowUpDown className="ml-1 h-3.5 w-3.5 opacity-50" />
    ) : sortDir === 'asc' ? (
      <ChevronUp className="ml-1 h-3.5 w-3.5" />
    ) : (
      <ChevronDown className="ml-1 h-3.5 w-3.5" />
    );
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={`-ml-3 gap-0 ${isActive ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
        onClick={() => onSort(key)}
        title={`${t('animals.sortBy')} ${label}`}
      >
        <span>{label}</span>
        {icon}
      </Button>
    );
  };

  const renderPhoto = (animal: any) => {
    const url = getAnimalImageUrl(animal) ?? "/logo.png";
    return (
      <div className="h-12 w-12 rounded-md bg-muted overflow-hidden border border-border">
        <AnimalPhotoLightbox
          animalId={animal.id}
          primaryUrl={animal.primary_photo_url || animal.photo_url}
          primarySignedUrl={animal.primary_photo_signed_url}
          fallbackUrl={url}
          alt={animal.name || animal.tag || "Animal"}
          className="h-full w-full"
          thumbClassName="h-full w-full"
        />
      </div>
    );
  };

  const getStatusBadge = (statusOrCode: string, label?: string, desc?: string) => {
    const statusKey = getStatusKeyFromCode(statusOrCode) || statusOrCode.toLowerCase();
    const variants = {
      active: 'success',
      sold: 'muted',
      dead: 'destructive',
      culled: 'muted'
    } as const;

    const labels = {
      active: t('animals.active'),
      sold: t('animals.sold'),
      dead: t('animals.dead'),
      culled: t('animals.culled')
    };

    const text = label ?? labels[statusKey as keyof typeof labels] ?? statusKey;
    return (
      <Badge variant={variants[statusKey as keyof typeof variants] ?? 'outline'} title={desc ?? ''}>
        {text}
      </Badge>
    );
  };

  // --- Summary cards double as status filters -------------------------------
  const activeCodes = activeStatusCodes(statuses);
  const inactiveCodes = inactiveStatusCodes(statuses);
  const sameSet = (a: string[], b: string[]) =>
    a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

  /** Applies a card's status set; clicking the active card goes back to the default. */
  const applyStatusFilter = (codes: string[]) => {
    setPage(0);
    setFilters((prev) => ({
      ...prev,
      status: sameSet(prev.status, codes) ? activeCodes : codes,
    }));
  };

  const summaryCards = [
    {
      key: 'production',
      value: summary.production,
      label: t('animals.inProductionStats'),
      icon: <Milk className="h-5 w-5 text-primary" />,
      codes: ['LACTATING'],
    },
    {
      key: 'withdrawn',
      value: summary.withdrawn,
      label: t('animals.withdrawnStats'),
      codes: inactiveCodes,
    },
    {
      key: 'other',
      value: summary.other,
      label: t('animals.otherStats'),
      codes: activeCodes.filter((c) => c !== 'LACTATING'),
    },
    {
      key: 'total',
      value: summary.total,
      label: t('animals.totalStats'),
      codes: [] as string[],
    },
  ];

  const calculateAge = (birthDate?: string | null) => {
    if (!birthDate) return '-';
    const birth = new Date(birthDate);
    if (isNaN(birth.getTime())) return '-';
    const now = new Date();
    const ageInMonths = (now.getFullYear() - birth.getFullYear()) * 12 +
                       (now.getMonth() - birth.getMonth());

    if (ageInMonths < 12) {
      return `${ageInMonths} ${t('animals.months')}`;
    } else {
      const years = Math.floor(ageInMonths / 12);
      const remainingMonths = ageInMonths % 12;
      return `${years}a ${remainingMonths}m`;
    }
  };

  return (
    <Page width="wide">
      <PageHeader
        title={t('animals.title')}
        description={t('animals.subtitle')}
        actions={
          <>
            <ExportExcelButton
              size="default"
              disabled={!filtersReady}
              onExport={() => exportAnimalsXlsx(filterParams)}
            />
            {perms.editAnimal && (
              <Button asChild>
                <Link to="/animals/new">
                  <Plus />
                  {t('animals.newAnimal')}
                </Link>
              </Button>
            )}
          </>
        }
      />

      {/* Summary Cards: each one filters the list by its statuses */}
      {/* Phones: one compact strip that scrolls sideways instead of four
          stacked cards pushing the list below the fold */}
      <div className="flex gap-2 overflow-x-auto -mx-2 px-2 sm:-mx-4 sm:px-4 pb-1 md:mx-0 md:px-0 md:pb-0 md:grid md:gap-4 md:grid-cols-4 md:overflow-visible">
        {summaryCards.map((card) => {
          // Until the catalog loads, the status sets are empty and would make
          // several cards look active at once
          const isActive = statuses.length > 0 && sameSet(filters.status, card.codes);
          return (
            <Card
              key={card.key}
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              title={t('animals.filterByCard')}
              onClick={() => applyStatusFilter(card.codes)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  applyStatusFilter(card.codes);
                }
              }}
              className={`shrink-0 min-w-[8.5rem] md:min-w-0 cursor-pointer transition-colors hover:border-primary/60 hover:bg-muted/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                isActive ? 'border-primary bg-muted/30' : ''
              }`}
            >
              <CardContent className="p-2.5 md:p-4">
                <div className="flex items-center gap-2">
                  {card.icon}
                  <div>
                    <p className="text-lg md:text-2xl font-bold leading-tight">{card.value}</p>
                    <p className="text-xs md:text-sm text-muted-foreground whitespace-nowrap">{card.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Search, sort and filters */}
      <div className="space-y-3">
        <FilterBar>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              size="sm"
              placeholder={t('animals.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }}
              className="pl-8"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm text-muted-foreground">{t('animals.sortBy')}</span>
            <Select value={sortBy} onValueChange={(v) => { setSortBy(v); setPage(0); }}>
              <SelectTrigger size="sm" className="sm:w-44">
                <SelectValue />
              </SelectTrigger>
            <SelectContent>
              <SelectItem value="tag">{t('animals.sortTag')}</SelectItem>
              <SelectItem value="name">{t('animals.sortName')}</SelectItem>
              <SelectItem value="breed">{t('animals.sortBreed')}</SelectItem>
              <SelectItem value="age">{t('animals.sortAge')}</SelectItem>
              <SelectItem value="lot">{t('animals.sortLot')}</SelectItem>
              <SelectItem value="classification">{t('animals.sortClassification')}</SelectItem>
              <SelectItem value="days_in_milk">{t('animals.sortDim')}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="w-9 shrink-0 px-0"
              onClick={() => { setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); setPage(0); }}
              title={t('animals.sortToggleDirection')}
              aria-label={sortDir === 'asc' ? t('animals.sortAscending') : t('animals.sortDescending')}
            >
              {sortDir === 'asc' ? <ArrowUp /> : <ArrowDown />}
            </Button>
          </div>
        </FilterBar>
        <AnimalsFilters
          filters={filters}
          onChange={(next) => { setFilters(next); setPage(0); }}
        />
        <p className="text-sm text-muted-foreground md:hidden">
          <span className="font-medium text-foreground">{total}</span> {t('animals.animalsFound')}
        </p>
      </div>

      {/* Animals Table - Desktop */}
      <Card className="hidden md:block">
        <CardHeader>
          <CardTitle>{t('animals.animalsList')}</CardTitle>
          <CardDescription>
            {total} {t('animals.animalsFound')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Pagination Controls */}
          <div className="flex items-center justify-between border-b pb-4 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">{t('animals.showing')} {items.length === 0 ? 0 : (page * pageSize) + 1} - {Math.min((page + 1) * pageSize, total)} {t('animals.of')} {total}</span>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t('animals.perPage')}</span>
                <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(parseInt(v, 10)); setPage(0); }}>
                  <SelectTrigger size="sm" className="w-24">
                    <SelectValue placeholder="10" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="30">30</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => ((p + 1) * pageSize < total ? p + 1 : p))} disabled={(page + 1) * pageSize >= total}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">{t('common.photo') ?? 'Foto'}</TableHead>
                    <TableHead>{renderHeader(t('animals.sortTag'), 'tag')}</TableHead>
                    <TableHead>{renderHeader(t('common.name'), 'name')}</TableHead>
                    <TableHead>{renderHeader(t('animals.breed'), 'breed')}</TableHead>
                    <TableHead>{renderHeader(t('animals.age'), 'age')}</TableHead>
                    <TableHead>{renderHeader(t('animals.lot'), 'lot')}</TableHead>
                  <TableHead>{renderHeader(t('animals.status'), 'classification')}</TableHead>
                  <TableHead className="whitespace-nowrap">{t('animals.filterRepro')}</TableHead>
                  <TableHead className="text-right" title={t('animals.dimLong')}>{renderHeader(t('animals.dim'), 'days_in_milk')}</TableHead>
                  <TableHead>{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((animal) => (
                  <TableRow
                    key={animal.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/animals/${animal.id}`)}
                  >
                    <TableCell>{renderPhoto(animal)}</TableCell>
                    <TableCell className="font-medium">{animal.tag}</TableCell>
                    <TableCell>{animal.name}</TableCell>
                    <TableCell>{animal.breed}</TableCell>
                    <TableCell>{calculateAge((animal as any).birth_date)}</TableCell>
                    <TableCell>{animal.lot}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        {getStatusBadge(((animal as any).status_code ?? (animal as any).status) || "", (animal as any).status, (animal as any).status_desc)}
                        <WithdrawalBadge inWithdrawal={animal.in_milk_withdrawal} until={animal.withdrawal_until} />
                      </div>
                    </TableCell>
                    <TableCell>
                      {animal.repro_status ? <ReproStatusBadge status={animal.repro_status} /> : <span className="text-muted-foreground">-</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {animal.days_in_milk != null ? animal.days_in_milk : <span className="text-muted-foreground">-</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {perms.editAnimal && (
                          <Button
                            variant="ghost"
                            size="sm"
                            asChild
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Link to={`/animals/${animal.id}/edit`}>
                              <Edit className="h-4 w-4" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {items.length === 0 && !isPending && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={10}>
                      <EmptyState size="sm" icon={Beef} title={t('animals.noAnimalsFound')} />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Animals Cards - Mobile */}
      <div className="md:hidden space-y-4">
        {/* Pagination Controls - Mobile */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t('animals.showing')} {items.length === 0 ? 0 : (page * pageSize) + 1} - {Math.min((page + 1) * pageSize, total)} {t('animals.of')} {total}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{t('animals.perPage')}</span>
                  <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(parseInt(v, 10)); setPage(0); }}>
                    <SelectTrigger size="sm" className="w-24">
                      <SelectValue placeholder="10" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="30">30</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => ((p + 1) * pageSize < total ? p + 1 : p))} disabled={(page + 1) * pageSize >= total}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        {items.map((animal) => (
          <Card key={animal.id}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start mb-2 gap-3">
                <Link to={`/animals/${animal.id}`} className="flex-1 cursor-pointer">
                  <div className="flex gap-3">
                    {renderPhoto(animal)}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{animal.tag}</span>
                        {getStatusBadge(((animal as any).status_code ?? (animal as any).status) || "", (animal as any).status, (animal as any).status_desc)}
                        <WithdrawalBadge inWithdrawal={animal.in_milk_withdrawal} until={animal.withdrawal_until} />
                      </div>
                      <h3 className="font-medium">{animal.name}</h3>
                      {(animal.repro_status || animal.days_in_milk != null) && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <ReproStatusBadge status={animal.repro_status} />
                          {animal.days_in_milk != null && (
                            <span className="text-xs font-medium text-muted-foreground" title={t('animals.dimLong')}>
                              {t('animals.dimValue', { days: animal.days_in_milk })}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
                {perms.editAnimal && (
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild>
                    <Link to={`/animals/${animal.id}/edit`}>
                      <Edit className="h-4 w-4" />
                    </Link>
                  </Button>
                )}
              </div>
              <Link to={`/animals/${animal.id}`} className="block cursor-pointer">
                <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
                  <div>{t('animals.breed')}: {animal.breed}</div>
                  <div>{t('animals.lot')}: {animal.lot}</div>
                  <div className="col-span-2">{t('animals.age')}: {calculateAge(animal.birth_date)}</div>
                </div>
              </Link>
            </CardContent>
          </Card>
        ))}

        {items.length === 0 && !isPending && (
          <Card>
            <EmptyState size="sm" icon={Beef} title={t('animals.noAnimalsFound')} />
          </Card>
        )}
      </div>

      {/* Mobile FAB */}
      {perms.editAnimal && (
        <FloatingActionButton to="/animals/new" ariaLabel={t('animals.newAnimal')} />
      )}
    </Page>
  );
}
