import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell, LabelList } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { useTranslation } from "@/hooks/useTranslation";
import type { ServicesDistribution } from "@/services/reproductionDashboard";

interface Props {
  data: ServicesDistribution;
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-2))",
];

export default function ServicesPerCowChart({ data }: Props) {
  const { t } = useTranslation();

  const chartData = [
    { name: t("reproduction.kpiOneService"), value: data.one_service },
    { name: t("reproduction.kpiTwoServices"), value: data.two_services },
    { name: t("reproduction.kpiThreePlusServices"), value: data.three_plus_services },
  ];

  const total = data.one_service + data.two_services + data.three_plus_services;

  const chartConfig: ChartConfig = {
    value: { label: t("reproduction.kpiCows") },
  };

  if (total === 0) {
    return (
      <EmptyState size="sm" icon={BarChart3} title={t("reproduction.noData")} className="h-[200px] sm:h-[250px]" />
    );
  }

  return (
    <ChartContainer config={chartConfig} className="h-[200px] sm:h-[250px] w-full">
      <BarChart data={chartData} margin={{ top: 20, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={35} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
          {chartData.map((_, idx) => (
            <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
          ))}
          <LabelList dataKey="value" position="top" className="fill-foreground text-xs" />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
