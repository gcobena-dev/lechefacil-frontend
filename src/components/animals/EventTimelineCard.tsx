import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Milk,
  Heart,
  DollarSign,
  Skull,
  AlertTriangle,
  Users,
  Baby,
  XCircle,
  ArrowRightLeft,
  Droplets,
  Ban,
} from "lucide-react";
import { formatDate } from "@/utils/format";
import {
  type AnimalEvent,
  getEventTypeLabel,
  getEventTypeColor,
} from "@/services/animalEvents";
import { useTranslation } from "@/hooks/useTranslation";

interface EventTimelineCardProps {
  event: AnimalEvent;
  /** Shows "Anular": only for the last non-voided event and roles allowed to. */
  onVoid?: (event: AnimalEvent) => void;
}

const getEventIcon = (type: string) => {
  const iconMap: Record<string, React.ReactNode> = {
    CALVING: <Milk className="h-5 w-5" />,
    DRY_OFF: <Droplets className="h-5 w-5" />,
    SALE: <DollarSign className="h-5 w-5" />,
    DEATH: <Skull className="h-5 w-5" />,
    CULL: <AlertTriangle className="h-5 w-5" />,
    SERVICE: <Heart className="h-5 w-5" />,
    EMBRYO_TRANSFER: <Users className="h-5 w-5" />,
    BIRTH: <Baby className="h-5 w-5" />,
    ABORTION: <XCircle className="h-5 w-5" />,
    TRANSFER: <ArrowRightLeft className="h-5 w-5" />,
  };
  return iconMap[type] || <AlertTriangle className="h-5 w-5" />;
};

/**
 * Sire display: "Name (CODE)" when both are known, otherwise whichever exists.
 * `sire_code` comes from the sire catalog; `external_sire_code` is what older
 * events stored as free text.
 */
const getSireLabel = (data?: Record<string, any>): string | null => {
  const name = data?.sire_name?.trim();
  const code = (data?.sire_code ?? data?.external_sire_code)?.trim();
  if (name && code) return `${name} (${code})`;
  return name || code || null;
};

const EventDetails = ({ event }: { event: AnimalEvent }) => {
  const { t } = useTranslation();
  if (!event.data) return null;

  const sireLabel = getSireLabel(event.data);
  const sireCatalogId = event.data?.sire_catalog_id as string | undefined;

  const renderBirthData = () => (
    <div className="text-sm space-y-1">
      <p><strong>{t('animals.calf')}:</strong> {event.data?.calf_tag}</p>
      <p><strong>{t('animals.gender')}:</strong> {event.data?.calf_sex === 'MALE' ? t('animals.male') : t('animals.female')}</p>
      {event.data?.calf_name && <p><strong>{t('animals.name')}:</strong> {event.data.calf_name}</p>}
      {event.data?.birth_weight && <p><strong>{t('animals.weight')}:</strong> {event.data.birth_weight} kg</p>}
    </div>
  );

  // A calving may carry the calf registered with it (CALVING.data.calf)
  const renderCalvingData = () => {
    const calf = event.data?.calf;
    if (!calf) return null;
    return (
      <div className="text-sm space-y-1">
        <p><strong>{t('animals.calf')}:</strong> {calf.tag}{calf.name ? ` · ${calf.name}` : ''}</p>
        <p><strong>{t('animals.gender')}:</strong> {calf.sex === 'MALE' ? t('animals.male') : t('animals.female')}</p>
        {calf.birth_weight && <p><strong>{t('animals.weight')}:</strong> {calf.birth_weight} kg</p>}
      </div>
    );
  };

  const renderServiceData = () => (
    <div className="text-sm space-y-1">
      {sireLabel && (
        <p>
          <strong>{t('animals.sire')}:</strong>{' '}
          {sireCatalogId ? (
            // Always underlined: on touch there is no hover to reveal it
            <Link
              to={`/reproduction/sires/${sireCatalogId}`}
              className="text-primary underline underline-offset-4 hover:decoration-2"
            >
              {sireLabel}
            </Link>
          ) : (
            sireLabel
          )}
        </p>
      )}
      {event.data?.method && (
        <p><strong>{t('animals.method')}:</strong> {event.data.method}</p>
      )}
      {event.data?.technician && (
        <p><strong>{t('animals.technician')}:</strong> {event.data.technician}</p>
      )}
    </div>
  );

  const renderDispositionData = () => (
    <div className="text-sm space-y-1">
      {event.data?.reason && <p><strong>{t('animals.reason')}:</strong> {event.data.reason}</p>}
      {event.data?.buyer && <p><strong>{t('animals.buyer')}:</strong> {event.data.buyer}</p>}
      {event.data?.price && <p><strong>{t('animals.price')}:</strong> ${event.data.price}</p>}
      {event.data?.cause && <p><strong>{t('animals.cause')}:</strong> {event.data.cause}</p>}
    </div>
  );

  switch (event.type) {
    case 'BIRTH':
      return renderBirthData();
    case 'CALVING':
      return renderCalvingData();
    case 'SERVICE':
    case 'EMBRYO_TRANSFER':
      return renderServiceData();
    case 'SALE':
    case 'DEATH':
    case 'CULL':
      return renderDispositionData();
    default:
      return null;
  }
};

export default function EventTimelineCard({ event, onVoid }: EventTimelineCardProps) {
  const { t } = useTranslation();
  const formattedDate = formatDate(event.occurred_at);
  const voided = !!event.voided_at;

  return (
    <Card
      className={cn(
        "hover:shadow-md transition-shadow",
        voided && "border-dashed bg-muted/40"
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className={cn("p-2 rounded-full bg-primary/10 shrink-0", voided && "opacity-50")}>
              {getEventIcon(event.type)}
            </div>
            <div className="min-w-0">
              <CardTitle
                className={cn("text-lg", voided && "line-through text-muted-foreground")}
              >
                {t(getEventTypeLabel(event.type))}
              </CardTitle>
              <p className={cn("text-sm text-muted-foreground", voided && "line-through")}>
                {formattedDate}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {voided ? (
              <Badge variant="destructive">{t("animals.voidEvent.voided")}</Badge>
            ) : (
              <Badge className={getEventTypeColor(event.type)} variant="secondary">
                {t(getEventTypeLabel(event.type))}
              </Badge>
            )}
            {!voided && onVoid && (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => onVoid(event)}
              >
                <Ban className="h-4 w-4 mr-1" />
                {t("animals.voidEvent.action")}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {(event.data || voided) && (
        <CardContent className="pt-0">
          <div className={cn(voided && "line-through text-muted-foreground")}>
            <EventDetails event={event} />
            {event.data?.notes && (
              <div className="mt-2 pt-2 border-t">
                <p className="text-sm text-muted-foreground">{event.data.notes}</p>
              </div>
            )}
          </div>
          {voided && (
            <div className="mt-2 pt-2 border-t text-sm space-y-0.5">
              <p className="font-medium text-destructive">
                {t("animals.voidEvent.voidedOn", { date: formatDate(event.voided_at) })}
              </p>
              {event.void_reason && (
                <p className="text-muted-foreground">
                  {t("animals.voidEvent.voidReason", { reason: event.void_reason })}
                </p>
              )}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
