import { Link, useParams, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency as formatMoney } from "@/utils/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  ArrowLeft,
  Edit,
  Pencil,
  Milk,
  Heart,
  TrendingUp,
  Calendar,
  MapPin,
  BarChart3,
  Clock,
  Info,
  Check,
  X,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Plus,
  FileText,
  AlertCircle,
  Baby,
  Activity,
  Stethoscope,
  GitBranch,
  Droplets
} from "lucide-react";
import { formatDateOnly } from "@/utils/format";
import CowSummaryCard from "@/components/animals/CowSummaryCard";
import WeightsTab from "@/components/animals/WeightsTab";
import { Scale } from "lucide-react";
import UdderTab from "@/components/health/UdderTab";
import SireInfoCard from "@/components/animals/SireInfoCard";
import { useAnimalDetail } from "@/hooks/useAnimalDetail";
import { useTranslation } from "@/hooks/useTranslation";
import { useTenantSettings } from "@/hooks/useTenantSettings";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invalidateMilkQueries } from "@/lib/queryInvalidation";
import { listAnimalPhotos } from "@/services/animals";
import { useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { listMilkProductionsPaginated, exportMilkProductionsXlsx, type MilkProductionListResponse, type MilkProductionItem } from "@/services/milkProductions";
import { usePermissions } from "@/hooks/usePermissions";
import EditProductionDialog from "@/components/milk/EditProductionDialog";
import ShiftBadge from "@/components/milk/ShiftBadge";
import { useAnimalEvents } from "@/hooks/useAnimalEvents";
import { useAnimalLactations } from "@/hooks/useAnimalLactations";
import EventTimelineCard from "@/components/animals/EventTimelineCard";
import VoidEventDialog from "@/components/animals/VoidEventDialog";
import WithdrawalBadge from "@/components/animals/WithdrawalBadge";
import type { AnimalEvent } from "@/services/animalEvents";
import LactationCard from "@/components/animals/LactationCard";
import CertificateFiles from "@/components/animals/CertificateFiles";
import ProductionLineChart from "@/components/charts/ProductionLineChart";
import { getAnimalCertificate } from "@/services/animalCertificates";
import RegisterEventDialog from "@/components/animals/RegisterEventDialog";
import HealthSummaryCards from "@/components/health/HealthSummaryCards";
import WithdrawalAlert from "@/components/health/WithdrawalAlert";
import HealthEventsList from "@/components/health/HealthEventsList";
import { getLocalDateString } from "@/utils/dateUtils";

// "#012 · Vaca Bety", falling back to whichever of the two is known.
// Returns null when the parent's identity could not be resolved.
function parentLabel(tag?: string | null, name?: string | null): string | null {
  const parts = [tag ? `#${tag}` : null, name || null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export default function AnimalDetail() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const { data: tenantSettings } = useTenantSettings();
  const { data: animalData, isLoading, error } = useAnimalDetail(id as string);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [fullscreenIndex, setFullscreenIndex] = useState(0);
  // Photos whose file no longer loads (expired URL, deleted object): hidden
  // instead of showing a broken icon inside an empty square.
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Set<string>>(new Set());
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(0);
  const [registerEventOpen, setRegisterEventOpen] = useState(false);
  // Tab picked by the user (or by "Ver ubre"); until then the URL/default one
  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const [editingProduction, setEditingProduction] = useState<MilkProductionItem | null>(null);
  const permissions = usePermissions();
  const canEditMilk = permissions.editMilk;
  const [voidingEvent, setVoidingEvent] = useState<AnimalEvent | null>(null);
  const queryClient = useQueryClient();
  // Events pagination
  const [eventsPageSize, setEventsPageSize] = useState<number>(10);
  const [eventsPage, setEventsPage] = useState<number>(1);

  // Fetch events and lactations
  const { data: eventsResp } = useAnimalEvents(id, eventsPage, eventsPageSize);
  const { data: lactations = [] } = useAnimalLactations(id);
  // Only the most recent event that is still in force can be voided (the
  // backend orders by occurred_at, then created_at). It is always on page 1.
  const lastActiveEventId = useMemo(() => {
    if (eventsPage !== 1 || !eventsResp) return null;
    const active = eventsResp.items.filter((e) => !e.voided_at);
    if (active.length === 0) return null;
    return active.reduce((a, b) =>
      b.occurred_at > a.occurred_at ||
      (b.occurred_at === a.occurred_at && b.created_at > a.created_at)
        ? b
        : a
    ).id;
  }, [eventsResp, eventsPage]);

  const { data: photos = [] } = useQuery({
    queryKey: ["animal-photos", id],
    queryFn: () => listAnimalPhotos(id as string),
    enabled: !!id,
  });

  // Fetch certificate
  const { data: certificate } = useQuery({
    queryKey: ["animal-certificate", id],
    queryFn: () => getAnimalCertificate(id as string),
    enabled: !!id,
  });

  // Compute last 90 days range like hook (use -89 for inclusive 90-day range)
  const today = useMemo(() => new Date(), []);
  const ninetyDaysAgo = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 89); return d; }, []);
  const formatDateISO = getLocalDateString;

  // Paginated productions for the table
  const { data: pagedProductions } = useQuery<MilkProductionListResponse>({
    queryKey: ["animal-production-paged", id, pageSize, page, formatDateISO(ninetyDaysAgo), formatDateISO(today)],
    queryFn: () => listMilkProductionsPaginated({
      animal_id: id as string,
      date_from: formatDateISO(ninetyDaysAgo),
      date_to: formatDateISO(today),
      limit: pageSize,
      offset: page * pageSize,
    }),
    enabled: !!id,
  });

  if (isLoading) {
    return <div className="text-center py-8">{t('animals.loading')}</div>;
  }

  if (error || !animalData) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">{t('animals.animalNotFound')}</p>
      </div>
    );
  }

  const { animal, productionData, productionSummary } = animalData;
  const total = pagedProductions?.total ?? 0;
  const items = pagedProductions?.items ?? [];
  const start = total === 0 ? 0 : (page * pageSize) + 1;
  const end = Math.min((page + 1) * pageSize, total);

  // What makes sense for this animal: milk and lactations only for cows that
  // have calved, reproduction for breeding females, catalog for bulls.
  const statusCode = animal.status_code ?? "";
  const isFemale = animal.sex === "FEMALE";
  const isCalf = statusCode === "CALF";
  // Sold/dead/culled: by the disposition event, or by a status set by hand
  const isDisposed = !!animal.disposition_at || ["SOLD", "DEAD", "CULLED"].includes(statusCode);
  const hasMilkRecords = productionSummary.recordsCount > 0 || total > 0;
  const showProduction = isFemale && !isCalf && (statusCode === "LACTATING" || hasMilkRecords);
  const showLactations =
    isFemale && !isCalf && (lactations.length > 0 || ["LACTATING", "DRY", "PREGNANT_DRY"].includes(statusCode));
  const showReproduction = isFemale && !isCalf && !isDisposed;
  const showSireInfo = animal.sex === "MALE" && !isCalf && !isDisposed;
  const showUdder = isFemale && !isCalf;
  const visibleTabs = [
    showProduction && "production",
    showLactations && "lactations",
    "events",
    "health",
    showUdder && "udder",
    "weights",
    "genealogy",
    "certificate",
  ].filter(Boolean) as string[];
  const requestedTab = searchParams.get("tab");
  const initialTab = requestedTab && visibleTabs.includes(requestedTab) ? requestedTab : visibleTabs[0];
  const currentTab = selectedTab && visibleTabs.includes(selectedTab) ? selectedTab : initialTab;
  const openUdderTab = () => {
    setSelectedTab("udder");
    document.getElementById("animal-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const sortedPhotos = [...photos]
    .filter((p) => !brokenPhotoIds.has(p.id))
    .sort((a, b) => {
      if (a.is_primary) return -1;
      if (b.is_primary) return 1;
      return a.position - b.position;
    });
  const markPhotoBroken = (photoId: string) =>
    setBrokenPhotoIds((prev) => new Set(prev).add(photoId));

  const openFullscreen = (index: number) => {
    setFullscreenIndex(index);
    setFullscreenOpen(true);
  };

  const closeFullscreen = () => {
    setFullscreenOpen(false);
  };

  const nextPhoto = () => {
    setFullscreenIndex((prev) => (prev + 1) % sortedPhotos.length);
  };

  const prevPhoto = () => {
    setFullscreenIndex((prev) => (prev - 1 + sortedPhotos.length) % sortedPhotos.length);
  };

  const formatCurrency = (amount: number): string =>
    formatMoney(amount, tenantSettings?.default_currency || 'USD');

  const calculateAge = (birthDate?: string | null) => {
    if (!birthDate) return "-";
    const birth = new Date(birthDate);
    const now = new Date();
    const ageInMonths = (now.getFullYear() - birth.getFullYear()) * 12 + 
                       (now.getMonth() - birth.getMonth());
    
    if (ageInMonths < 12) {
      return `${ageInMonths} ${t('animals.months')}`;
    } else {
      const years = Math.floor(ageInMonths / 12);
      const remainingMonths = ageInMonths % 12;
      const yearsLabel = years === 1 ? t('animals.year') : t('animals.years');
      return remainingMonths > 0
        ? `${years} ${yearsLabel} ${remainingMonths} ${t('animals.months')}`
        : `${years} ${yearsLabel}`;
    }
  };

  const getStatusBadge = (status?: string | null) => {
    const s = (status ?? "").toLowerCase();
    // No classification (e.g. after voiding the only calving): no empty pill
    if (!s) return <span className="text-muted-foreground">-</span>;
    const variants = {
      active: 'default',
      sold: 'secondary',
      dead: 'destructive',
      culled: 'outline'
    } as const;

    const labels = {
      active: t('animals.active'),
      sold: t('animals.sold'),
      dead: t('animals.dead'),
      culled: t('animals.culled')
    };

    return (
      <Badge variant={variants[s as keyof typeof variants] ?? 'outline'}>
        {labels[s as keyof typeof labels] ?? s}
      </Badge>
    );
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" aria-label={t("common.back")} onClick={() => window.history.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1
              className="text-2xl sm:text-3xl font-bold text-foreground whitespace-normal wrap-break-word"
              style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
            >
              {animal.name ?? '-'}
            </h1>
            <p className="text-muted-foreground whitespace-normal wrap-break-word">{t('animals.tagLabel', { tag: animal.tag })} • {animal.breed ?? '-'}</p>
          </div>
        </div>
        <div className="sm:ml-auto">
          <Button className="flex items-center gap-2 w-full sm:w-auto justify-center" asChild>
            <Link to={`/animals/${(animal as any).id}/edit`}>
              <Edit className="h-4 w-4" />
              <span>{t('animals.edit')}</span>
            </Link>
          </Button>
        </div>
      </div>

      {isDisposed && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>
            {(animal as any).status ?? '-'}{animal.disposition_at ? ` · ${formatDateOnly(animal.disposition_at)}` : ''}
          </AlertTitle>
          {animal.disposition_reason && <AlertDescription>{animal.disposition_reason}</AlertDescription>}
        </Alert>
      )}

      {/* Cow card: reproductive status, DEL, next dates and alerts */}
      {isFemale && (
        <CowSummaryCard
          animalId={id as string}
          canBreed={showReproduction}
          onOpenUdder={showUdder ? openUdderTab : undefined}
        />
      )}

      {/* Photo Carousel */}
      {sortedPhotos.length > 0 && (
        <Card>
          <CardContent className="p-6">
            <Carousel className="w-full max-w-lg mx-auto">
              <CarouselContent>
                {sortedPhotos.map((photo, index) => (
                  <CarouselItem key={photo.id}>
                    <div className="aspect-square relative rounded-lg overflow-hidden group cursor-pointer" onClick={() => openFullscreen(index)}>
                      <img
                        src={photo.url}
                        alt={photo.title || t('animals.animalPhoto')}
                        className="w-full h-full object-cover"
                        onError={() => markPhotoBroken(photo.id)}
                      />
                      {photo.is_primary && (
                        <div className="absolute top-2 left-2 bg-white text-black rounded-full p-1.5 shadow-lg">
                          <Check className="h-4 w-4" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Maximize2 className="h-8 w-8 text-white" />
                      </div>
                    </div>
                    {photo.title && (
                      <p className="text-center text-sm text-muted-foreground mt-2">
                        {photo.title}
                      </p>
                    )}
                  </CarouselItem>
                ))}
              </CarouselContent>
              {sortedPhotos.length > 1 && (
                <>
                  <CarouselPrevious className="left-2" />
                  <CarouselNext className="right-2" />
                </>
              )}
            </Carousel>
          </CardContent>
        </Card>
      )}

      {/* Fullscreen Photo Viewer */}
      {fullscreenOpen && sortedPhotos[fullscreenIndex] && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center" onClick={closeFullscreen}>
          <button
            onClick={closeFullscreen}
            className="absolute top-4 right-4 text-white hover:text-white/70 z-50 p-2 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="h-8 w-8" />
          </button>

          {sortedPhotos.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  prevPhoto();
                }}
                className="absolute left-4 text-white hover:text-white/70 z-50 p-3 rounded-full hover:bg-white/10 transition-colors"
              >
                <ChevronLeft className="h-10 w-10" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  nextPhoto();
                }}
                className="absolute right-4 text-white hover:text-white/70 z-50 p-3 rounded-full hover:bg-white/10 transition-colors"
              >
                <ChevronRight className="h-10 w-10" />
              </button>
            </>
          )}

          <div className="relative w-full h-full flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
            <img
              src={sortedPhotos[fullscreenIndex].url}
              alt={sortedPhotos[fullscreenIndex].title || t('animals.animalPhoto')}
              className="max-w-full max-h-full object-contain"
            />
            {sortedPhotos[fullscreenIndex].is_primary && (
              <div className="absolute top-4 left-4 bg-white text-black rounded-full p-2 shadow-lg">
                <Check className="h-5 w-5" />
              </div>
            )}
            {sortedPhotos[fullscreenIndex].title && (
              <div className="absolute bottom-4 left-0 right-0 text-center">
                <p className="text-white text-lg bg-black/50 inline-block px-4 py-2 rounded">
                  {sortedPhotos[fullscreenIndex].title}
                </p>
              </div>
            )}
            <div className="absolute bottom-4 right-4 text-white text-sm bg-black/50 px-3 py-1 rounded">
              {fullscreenIndex + 1} / {sortedPhotos.length}
            </div>
          </div>
        </div>
      )}

      {/* Animal Info Card */}
      <Card>
        <CardHeader>
          <CardTitle>{t('animals.generalInformation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 grid-cols-2 lg:grid-cols-5">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{t('animals.status')}</p>
              <div className="flex flex-wrap items-center gap-1">
                {getStatusBadge((animal as any).status)}
                <WithdrawalBadge inWithdrawal={animal.in_milk_withdrawal} until={animal.withdrawal_until} />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{t('animals.gender')}</p>
              <span>{isFemale ? t('animals.female') : animal.sex === 'MALE' ? t('animals.male') : '-'}</span>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{t('animals.age')}</p>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>{calculateAge((animal as any).birth_date)}</span>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{t('animals.lot')}</p>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span>{(animal as any).lot ?? '-'}</span>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{t('animals.birthDateDetail')}</p>
              <span>{formatDateOnly(animal.birth_date)}</span>
            </div>
          </div>

          {/* Labels Section */}
          {animal.labels && animal.labels.length > 0 && (
            <div className="mt-6 pt-6 border-t">
              <p className="text-sm font-medium text-muted-foreground mb-3">{t('animals.labels')}</p>
              <div className="flex flex-wrap gap-2">
                {animal.labels.map((label, index) => (
                  <Badge key={index} variant="secondary" className="px-3 py-1">
                    {label}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {showSireInfo && <SireInfoCard animalId={id as string} />}

      {showProduction && (
      <>
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Milk className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{productionSummary.totalLiters.toFixed(1)}L</p>
                <p className="text-sm text-muted-foreground">{t('animals.total90Days')}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-success/10 rounded-lg">
                <TrendingUp className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold">{productionSummary.avgDaily.toFixed(1)}L</p>
                <p className="text-sm text-muted-foreground">{t('animals.dailyAverage')}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-info/10 rounded-lg">
                <Heart className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-2xl font-bold">{formatCurrency(productionSummary.totalEarnings)}</p>
                <p className="text-sm text-muted-foreground">{t('animals.earnings90Days')}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-chart-7/10 rounded-lg">
                <BarChart3 className="h-5 w-5 text-chart-7" />
              </div>
              <div>
                <p className="text-2xl font-bold">{total || productionSummary.recordsCount}</p>
                <p className="text-sm text-muted-foreground">{t('animals.recordsIn90Days')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Last 90 Days Production Summary + Chart */}
      <Card>
        <CardHeader className="px-2 sm:px-6">
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            {t('animals.last90DaysProduction')}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {t('animals.daysWithRecords').replace('{days}', String(productionSummary.daysWithRecords))}
            </p>
            {hasMilkRecords && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-muted-foreground">{t('animals.productionTrend')}</p>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="h-4 w-4 text-muted-foreground hover:text-foreground cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="max-w-xs text-sm">
                        <p className="mb-1">{t('animals.trendHint')}</p>
                        <p className="text-success">{t('animals.trendGreen')}</p>
                        <p className="text-destructive">{t('animals.trendRed')}</p>
                        <p className="text-muted-foreground">{t('animals.trendGray')}</p>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div className="flex items-center gap-2">
                {(() => {
                  // Compare last 30 days avg vs full 90 days avg for trend
                  const thirtyDaysAgo = new Date();
                  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                  const last30 = productionData.filter(
                    (p) => new Date(p.date_time) >= thirtyDaysAgo
                  );
                  const last30Days = new Set(
                    last30.map((p) => new Date(p.date_time).toDateString())
                  ).size;
                  const last30Liters = last30.reduce(
                    (sum, p) => sum + parseFloat(p.volume_l),
                    0
                  );
                  const last30Avg = last30Days > 0 ? last30Liters / last30Days : 0;

                  if (last30Avg > productionSummary.avgDaily) {
                    return (
                      <Badge variant="default" className="bg-success/10 text-success border-success/20">
                        <TrendingUp className="h-3 w-3 mr-1" />
                        {t('animals.highPerformer')}
                      </Badge>
                    );
                  } else if (last30Avg < productionSummary.avgDaily * 0.8) {
                    return (
                      <Badge variant="destructive">
                        {t('animals.lowPerformer')}
                      </Badge>
                    );
                  } else {
                    return (
                      <Badge variant="secondary">
                        {t('animals.averagePerformer')}
                      </Badge>
                    );
                  }
                })()}
              </div>
            </div>
            )}
          </div>

          {/* Production Chart */}
          {productionData.length > 0 && (
            <div className="mt-6 md:col-span-2 min-w-0 overflow-hidden">
              <ProductionLineChart
                data={(() => {
                  // Group by date and sum AM+PM
                  const byDate: Record<string, number> = {};
                  productionData.forEach((p) => {
                    const date = p.date_time.split("T")[0];
                    byDate[date] = (byDate[date] || 0) + parseFloat(p.volume_l);
                  });
                  return Object.entries(byDate)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([date, vol]) => ({
                      date,
                      [animal.name || animal.tag]: Number(vol.toFixed(1)),
                    }));
                })()}
                animals={[
                  {
                    key: animal.name || animal.tag,
                    label: animal.name || animal.tag,
                  },
                ]}
                days={90}
              />
            </div>
          )}
        </CardContent>
      </Card>
      </>
      )}

      {/* Tabs */}
      <Card id="animal-tabs" className="scroll-mt-20">
        <Tabs value={currentTab} onValueChange={setSelectedTab} className="w-full">
          <CardHeader>
            <TabsList className="w-full flex-nowrap justify-start overflow-x-auto whitespace-nowrap h-auto">
              {showProduction && (
                <TabsTrigger value="production" className="flex shrink-0 items-center gap-1.5">
                  <Milk className="h-4 w-4" />
                  <span>{t('animals.production')}</span>
                </TabsTrigger>
              )}
              {showLactations && (
                <TabsTrigger value="lactations" className="flex shrink-0 items-center gap-1.5">
                  <Baby className="h-4 w-4" />
                  <span>{t('animals.lactations')}</span>
                </TabsTrigger>
              )}
              <TabsTrigger value="events" className="flex shrink-0 items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                <span>{t('animals.events')}</span>
              </TabsTrigger>
              <TabsTrigger value="health" className="flex shrink-0 items-center gap-1.5">
                <Stethoscope className="h-4 w-4" />
                <span>{t('animals.health')}</span>
              </TabsTrigger>
              {showUdder && (
                <TabsTrigger value="udder" className="flex shrink-0 items-center gap-1.5">
                  <Droplets className="h-4 w-4" />
                  <span>{t('udder.tab')}</span>
                </TabsTrigger>
              )}
              <TabsTrigger value="weights" className="flex shrink-0 items-center gap-1.5">
                <Scale className="h-4 w-4" />
                <span>{t('animals.weights.tab')}</span>
              </TabsTrigger>
              <TabsTrigger value="genealogy" className="flex shrink-0 items-center gap-1.5">
                <GitBranch className="h-4 w-4" />
                <span>{t('animals.genealogy')}</span>
              </TabsTrigger>
              <TabsTrigger value="certificate" className="flex shrink-0 items-center gap-1.5">
                <FileText className="h-4 w-4" />
                <span>{t('animals.certificate')}</span>
              </TabsTrigger>
            </TabsList>
          </CardHeader>
          
          <CardContent>
            <TabsContent value="production" className="space-y-4">
              <div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">{t('animals.milkingRecords')}</h3>
                  {total > 0 && (
                    <ExportExcelButton
                      compact
                      onExport={() => exportMilkProductionsXlsx({ animal_id: id as string })}
                    />
                  )}
                </div>
                {total > 0 ? (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-sm text-muted-foreground">
                        {t('common.showingRange', { from: start, to: end, total })}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 justify-end">
                        <span className="text-sm">{t('common.perPage')}</span>
                        <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(parseInt(v, 10)); setPage(0); }}>
                          <SelectTrigger className="w-24">
                            <SelectValue placeholder="10" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="10">10</SelectItem>
                            <SelectItem value="20">20</SelectItem>
                            <SelectItem value="30">30</SelectItem>
                            <SelectItem value="50">50</SelectItem>
                          </SelectContent>
                        </Select>
                        <div className="flex items-center gap-2 ml-0 sm:ml-2">
                          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => setPage((p) => ((p + 1) * pageSize < total ? p + 1 : p))} disabled={(page + 1) * pageSize >= total}>
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                    {/* Desktop Table */}
                    <div className="hidden md:block">
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t('animals.dateHeader')}</TableHead>
                              <TableHead>{t('animals.shiftHeader')}</TableHead>
                              <TableHead>{t('animals.originalValueHeader')}</TableHead>
                              <TableHead>{t('animals.litersHeader')}</TableHead>
                              <TableHead>{t('animals.pricePerLiterHeader')}</TableHead>
                              <TableHead>{t('animals.amountHeader')}</TableHead>
                              {canEditMilk && <TableHead className="w-10"></TableHead>}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {items
                              .sort((a, b) => new Date(b.date_time).getTime() - new Date(a.date_time).getTime())
                              .map((record) => {
                                const shift = record.shift || 'AM';
                                const price = record.price_snapshot ? parseFloat(record.price_snapshot) : (tenantSettings?.default_price_per_l || 0);
                                const amount = parseFloat(record.volume_l) * price;

                                return (
                                  <TableRow key={record.id}>
                                    <TableCell>{formatDateOnly(record.date_time)}</TableCell>
                                    <TableCell>
                                      <ShiftBadge shift={shift} />
                                    </TableCell>
                                    <TableCell>{record.input_quantity} {record.input_unit.toUpperCase()}</TableCell>
                                    <TableCell className="font-medium">{parseFloat(record.volume_l).toFixed(1)}L</TableCell>
                                    <TableCell>{formatCurrency(price)}</TableCell>
                                    <TableCell className="font-medium">{formatCurrency(amount)}</TableCell>
                                    {canEditMilk && (
                                      <TableCell>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          aria-label={t("common.edit")}
                                          className="h-8 w-8"
                                          onClick={() => setEditingProduction(record)}
                                        >
                                          <Pencil className="h-4 w-4" />
                                        </Button>
                                      </TableCell>
                                    )}
                                  </TableRow>
                                );
                              })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden space-y-3">
                      {items
                        .sort((a, b) => new Date(b.date_time).getTime() - new Date(a.date_time).getTime())
                        .map((record) => {
                          const shift = record.shift || 'AM';
                          const price = record.price_snapshot ? parseFloat(record.price_snapshot) : (tenantSettings?.default_price_per_l || 0);
                          const amount = parseFloat(record.volume_l) * price;

                          return (
                            <div key={record.id} className="border border-border rounded-lg p-4 bg-card">
                              <div className="flex justify-between items-start mb-3">
                                <div>
                                  <div className="font-medium">{formatDateOnly(record.date_time)}</div>
                                  <ShiftBadge shift={shift} className="mt-1" />
                                </div>
                                <div className="flex items-start gap-2">
                                  {canEditMilk && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                          aria-label={t("common.edit")}
                                      className="h-8 w-8"
                                      onClick={() => setEditingProduction(record)}
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                  )}
                                  <div className="text-right">
                                    <div className="font-medium text-lg">{parseFloat(record.volume_l).toFixed(1)}L</div>
                                    <div className="text-sm text-muted-foreground">{formatCurrency(amount)}</div>
                                  </div>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3 text-sm">
                                <div>
                                  <span className="text-muted-foreground text-xs">{t('animals.originalValueHeader')}: </span>
                                  <span className="font-medium">{record.input_quantity} {record.input_unit.toUpperCase()}</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground text-xs">{t('animals.pricePerLiterHeader')}: </span>
                                  <span className="font-medium">{formatCurrency(price)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-8">
                    {t('animals.noProductionRecords')}
                  </p>
                )}
              </div>
            </TabsContent>

            {/* Lactations Tab */}
            <TabsContent value="lactations" className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">{t('animals.lactations')}</h3>
                  <Badge variant="secondary">
                    {t('animals.lactationsCount', { count: lactations.length })}
                  </Badge>
                </div>

                {lactations.length > 0 ? (
                  <div className="space-y-4">
                    {lactations.map((lactation) => (
                      <LactationCard key={lactation.id} lactation={lactation} />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Milk className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground mb-2">{t('animals.noLactations')}</p>
                    <p className="text-sm text-muted-foreground">{t('animals.noLactationsHint')}</p>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Events Tab */}
            <TabsContent value="events" className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">{t('animals.events')}</h3>
                  {permissions.registerEvent && (
                    <Button onClick={() => setRegisterEventOpen(true)} size="sm">
                      <Plus className="h-4 w-4 mr-2" />
                      {t('animals.registerEvent')}
                    </Button>
                  )}
                </div>

                {animal.disposition_at && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Animal dado de baja</AlertTitle>
                    <AlertDescription>
                      Fecha: {formatDateOnly(animal.disposition_at)}
                      {animal.disposition_reason && (
                        <><br />Razón: {animal.disposition_reason}</>
                      )}
                    </AlertDescription>
                  </Alert>
                )}

                {eventsResp && eventsResp.total > 0 ? (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-sm text-muted-foreground">
                        {t('common.showingRange', {
                          from: Math.min((eventsPage - 1) * eventsPageSize + 1, eventsResp.total),
                          to: Math.min(eventsPage * eventsPageSize, eventsResp.total),
                          total: eventsResp.total,
                        })}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 justify-end">
                        <span className="text-sm">{t('common.perPage')}</span>
                        <Select value={String(eventsPageSize)} onValueChange={(v) => { setEventsPageSize(parseInt(v, 10)); setEventsPage(1); }}>
                          <SelectTrigger className="w-24">
                            <SelectValue placeholder="10" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="10">10</SelectItem>
                            <SelectItem value="20">20</SelectItem>
                            <SelectItem value="30">30</SelectItem>
                            <SelectItem value="50">50</SelectItem>
                          </SelectContent>
                        </Select>
                        <div className="flex items-center gap-2 ml-0 sm:ml-2">
                          <Button variant="outline" size="sm" onClick={() => setEventsPage((p) => Math.max(1, p - 1))} disabled={eventsPage === 1}>
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => setEventsPage((p) => (p * eventsPageSize < (eventsResp?.total || 0) ? p + 1 : p))} disabled={eventsPage * eventsPageSize >= (eventsResp?.total || 0)}>
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                    {eventsResp.items.map((event) => (
                      <EventTimelineCard
                        key={event.id}
                        event={event}
                        onVoid={
                          permissions.voidEvent && event.id === lastActiveEventId
                            ? setVoidingEvent
                            : undefined
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground mb-2">
                      {t('animals.noEventsRegistered')}
                    </p>
                    <p className="text-sm text-muted-foreground mb-4">
                      {t('animals.startRegisteringEvents')}
                    </p>
                    {permissions.registerEvent && (
                      <Button onClick={() => setRegisterEventOpen(true)} variant="outline">
                        <Plus className="h-4 w-4 mr-2" />
                        {t('animals.registerFirstEvent')}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="health" className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">{t('animals.healthEvents')}</h3>
                  {permissions.writeHealth && (
                    <Button asChild size="sm">
                      <Link to={`/animals/${id}/health/new`}>
                        <Plus className="h-4 w-4 mr-2" />
                        {t('health.newEvent')}
                      </Link>
                    </Button>
                  )}
                </div>

                {/* Withdrawal Alert */}
                {animal.in_milk_withdrawal && animal.withdrawal_until && (
                  <WithdrawalAlert withdrawalUntil={animal.withdrawal_until} />
                )}

                {/* Health Summary Cards */}
                <HealthSummaryCards
                  inWithdrawal={animal.in_milk_withdrawal || false}
                  withdrawalUntil={animal.withdrawal_until}
                />

                {/* Health Events List */}
                <HealthEventsList animalId={id!} />
              </div>
            </TabsContent>
            
            {showUdder && (
              <TabsContent value="udder" className="space-y-4">
                <UdderTab animalId={id!} startWithForm={searchParams.get("new") === "1"} />
              </TabsContent>
            )}

            <TabsContent value="weights" className="space-y-4">
              <WeightsTab animalId={id as string} />
            </TabsContent>

            <TabsContent value="genealogy" className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold mb-4">{t('animals.genealogyInfo')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-muted-foreground">{t('animals.gender')}</p>
                    <p className="font-medium">
                      {animal.sex === 'FEMALE' ? t('animals.female') : animal.sex === 'MALE' ? t('animals.male') : '-'}
                    </p>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-muted-foreground">{t('animals.dam')}</p>
                    <p className="font-medium">
                      {animal.dam_id ? (
                        <Link to={`/animals/${animal.dam_id}`} className="text-primary hover:underline">
                          {parentLabel(animal.dam_tag, animal.dam_name) ?? t('animals.viewDam')}
                        </Link>
                      ) : '-'}
                    </p>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-sm text-muted-foreground">{t('animals.sire')}</p>
                    {/* A sire can be a herd bull, a catalog bull, or both */}
                    <div className="font-medium flex flex-col gap-0.5">
                      {animal.sire_id && (
                        <Link to={`/animals/${animal.sire_id}`} className="text-primary hover:underline">
                          {parentLabel(animal.sire_tag, animal.sire_name) ?? t('animals.viewSire')}
                        </Link>
                      )}
                      {animal.sire_catalog_id && (
                        animal.sire_id ? (
                          <Link
                            to={`/reproduction/sires/${animal.sire_catalog_id}`}
                            className="text-sm font-normal text-primary hover:underline"
                          >
                            {t('animals.viewSireInReproduction')}
                          </Link>
                        ) : (
                          <Link to={`/reproduction/sires/${animal.sire_catalog_id}`} className="text-primary hover:underline">
                            {animal.sire_catalog_name ?? animal.external_sire_code ?? t('animals.viewSire')}
                          </Link>
                        )
                      )}
                      {!animal.sire_id && !animal.sire_catalog_id && (
                        animal.external_sire_code ? (
                          <span>{animal.external_sire_code} {animal.external_sire_registry ? `(${animal.external_sire_registry})` : ''}</span>
                        ) : '-'
                      )}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-4">
                  {t('animals.editGenealogyHint')}
                </p>
              </div>
            </TabsContent>

            <TabsContent value="certificate" className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold mb-4">{t('animals.certificate')}</h3>
                {certificate ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.registryNumber')}</p>
                      <p className="font-medium">{certificate.registry_number || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.bolusId')}</p>
                      <p className="font-medium">{certificate.bolus_id || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.tattooLeft')}</p>
                      <p className="font-medium">{certificate.tattoo_left || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.tattooRight')}</p>
                      <p className="font-medium">{certificate.tattoo_right || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.issueDate')}</p>
                      <p className="font-medium">{certificate.issue_date ? formatDateOnly(certificate.issue_date) : '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.breeder')}</p>
                      <p className="font-medium">{certificate.breeder || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.owner')}</p>
                      <p className="font-medium">{certificate.owner || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.farm')}</p>
                      <p className="font-medium">{certificate.farm || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.certificateName')}</p>
                      <p className="font-medium">{certificate.certificate_name || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <p className="text-sm text-muted-foreground">{t('animals.associationCode')}</p>
                      <p className="font-medium">{certificate.association_code || '-'}</p>
                    </div>
                    <div className="p-3 border rounded-lg md:col-span-2">
                      <p className="text-sm text-muted-foreground">{t('animals.certificateNotes')}</p>
                      <p className="font-medium">{certificate.notes || '-'}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>{t('animals.noCertificateInfo')}</p>
                  </div>
                )}
                <p className="text-sm text-muted-foreground mt-4">
                  {t('animals.editCertificateHint')}
                </p>

                {/* The scan of the paper itself. Shown whether or not the
                    fields above have been filled in: photographing the
                    certificate is usually the first thing that happens. */}
                <div className="mt-6 pt-6 border-t">
                  <CertificateFiles animalId={id!} />
                </div>
              </div>
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      {/* Edit Production Dialog */}
      <EditProductionDialog
        open={!!editingProduction}
        onOpenChange={(open) => { if (!open) setEditingProduction(null); }}
        production={editingProduction}
        onSuccess={() => {
          void invalidateMilkQueries(queryClient);
        }}
      />

      {/* Register Event Dialog */}
      <RegisterEventDialog
        animalId={id!}
        isOpen={registerEventOpen}
        onClose={() => setRegisterEventOpen(false)}
        animalSex={animal.sex}
        animalStatusCode={animal.status_code}
        animalBreed={animal.breed}
        animalBreedId={(animal as any).breed_id}
        animalBreedVariant={(animal as any).breed_variant}
        animalLotId={animal.lot_id}
      />

      <VoidEventDialog
        key={voidingEvent?.id ?? "none"}
        animalId={id!}
        event={voidingEvent}
        onOpenChange={(open) => !open && setVoidingEvent(null)}
      />
    </div>
  );
}
