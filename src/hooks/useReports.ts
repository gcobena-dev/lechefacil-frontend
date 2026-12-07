import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/useTranslation";
import { getApiErrorMessage } from "@/utils/errors";
import {
  getReportDefinitions,
  generateProductionReport,
  generateFinancialReport,
  generateAnimalsReport,
  generateHealthReport,
  exportAllReports,
  downloadPDFReport,
  downloadMultipleReports,
  type ReportDefinitionsResponse,
  type ReportResponse,
  type ReportRequest,
} from "@/services/reports";

export function useReportDefinitions() {
  return useQuery<ReportDefinitionsResponse>({
    queryKey: ["reports", "definitions"],
    queryFn: getReportDefinitions,
    staleTime: 30 * 60 * 1000, // 30 minutes - definitions don't change often
  });
}

export function useGenerateReport() {
  const { t } = useTranslation();

  const productionMutation = useMutation({
    mutationFn: generateProductionReport,
    onSuccess: (report: ReportResponse) => {
      toast.success(t("reports.productionReportSuccess"));
      downloadPDFReport(report);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, t("reports.productionReportError")));
    },
  });

  const financialMutation = useMutation({
    mutationFn: generateFinancialReport,
    onSuccess: (report: ReportResponse) => {
      toast.success(t("reports.financialReportSuccess"));
      downloadPDFReport(report);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, t("reports.financialReportError")));
    },
  });

  const animalsMutation = useMutation({
    mutationFn: generateAnimalsReport,
    onSuccess: (report: ReportResponse) => {
      toast.success(t("reports.animalsReportSuccess"));
      downloadPDFReport(report);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, t("reports.animalsReportError")));
    },
  });

  const healthMutation = useMutation({
    mutationFn: generateHealthReport,
    onSuccess: (report: ReportResponse) => {
      toast.success(t("reports.healthReportSuccess"));
      downloadPDFReport(report);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, t("reports.healthReportError")));
    },
  });

  const exportAllMutation = useMutation({
    mutationFn: exportAllReports,
    onSuccess: (reports: ReportResponse[]) => {
      toast.success(t("reports.reportsGenerated", { count: reports.length }));
      downloadMultipleReports(reports);
    },
    onError: (error: any) => {
      toast.error(getApiErrorMessage(error, t("reports.exportAllError")));
    },
  });

  return {
    generateProductionReport: productionMutation.mutate,
    generateFinancialReport: financialMutation.mutate,
    generateAnimalsReport: animalsMutation.mutate,
    generateHealthReport: healthMutation.mutate,
    exportAllReports: exportAllMutation.mutate,

    isGenerating: {
      production: productionMutation.isPending,
      financial: financialMutation.isPending,
      animals: animalsMutation.isPending,
      health: healthMutation.isPending,
      all: exportAllMutation.isPending,
    },

    errors: {
      production: productionMutation.error,
      financial: financialMutation.error,
      animals: animalsMutation.error,
      health: healthMutation.error,
      all: exportAllMutation.error,
    },
  };
}

// Helper hook for generating reports with parameters dialog
export function useReportGenerator() {
  const {
    generateProductionReport,
    generateFinancialReport,
    generateAnimalsReport,
    generateHealthReport,
    isGenerating,
  } = useGenerateReport();

  const generateReport = (
    type: "production" | "financial" | "animals" | "health",
    params: ReportRequest
  ) => {
    // Set format to PDF by default
    const reportParams = { ...params, format: "pdf" as const };

    console.log("Generating report:", type, reportParams);

    switch (type) {
      case "production":
        generateProductionReport(reportParams);
        break;
      case "financial":
        generateFinancialReport(reportParams);
        break;
      case "animals":
        generateAnimalsReport(reportParams);
        break;
      case "health":
        generateHealthReport(reportParams);
        break;
    }
  };

  return {
    generateReport,
    isGenerating:
      isGenerating.production ||
      isGenerating.financial ||
      isGenerating.animals ||
      isGenerating.health,
  };
}
