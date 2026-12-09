import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/useTranslation";
import { getProgenyMetrics, type GenealogyParent } from "@/services/genealogy";
import ProgenyMetrics from "./ProgenyMetrics";

interface Props {
  parent: GenealogyParent;
  /** "card" stands on its own on a page; "box" sits inside another section. */
  variant?: "card" | "box";
}

/** A bull's services: conception and how his pregnancies ended, against the other bulls. */
export default function SireServicesCard({ parent, variant = "box" }: Props) {
  const { t } = useTranslation();
  const { data } = useQuery({
    queryKey: ["genealogy", "metrics", parent.kind, parent.id],
    queryFn: () => getProgenyMetrics(parent),
    staleTime: 5 * 60 * 1000,
  });
  const services = (data?.metrics ?? []).filter((m) => m.group === "services");
  if (!services.length) return null;
  const list = (
    <ProgenyMetrics
      bare={variant === "card"}
      title={t("animals.family.services")}
      hint={t("animals.family.servicesHint")}
      metrics={services}
    />
  );
  if (variant === "box") return list;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("animals.family.services")}</CardTitle>
      </CardHeader>
      <CardContent>{list}</CardContent>
    </Card>
  );
}
