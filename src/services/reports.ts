import { apiFetch } from "./client";
import { downloadXlsx, saveBase64File } from "./download";

// Types for Reports API responses
export interface ReportParameter {
  name: string;
  type: "date" | "select" | "text" | "number";
  required: boolean;
  options?: string[];
  default_value?: string;
}

export interface ReportDefinition {
  id: string;
  title: string;
  description: string;
  parameters: ReportParameter[];
  formats: string[];
}

export interface ReportDefinitionsResponse {
  reports: ReportDefinition[];
}

export interface ReportResponse {
  report_id: string;
  title: string;
  generated_at: string;
  format: string;
  content?: string; // base64 content for PDF
  data?: any; // JSON data for JSON format
  file_name: string;
}

export interface ReportRequest {
  date_from: string;
  date_to: string;
  period?: "daily" | "weekly" | "monthly";
  format?: "pdf" | "json" | "xlsx";
  filters?: {
    animal_ids?: string[];
    buyer_ids?: string[];
    labels?: string[];
    breed_ids?: string[];
    lot_ids?: string[];
    status_ids?: string[];
    include_inactive?: boolean;
    [key: string]: any;
  };
  [key: string]: any; // Additional parameters based on report type
}

export interface ProductionReportData {
  summary: {
    total_liters_produced: number;
    total_liters_delivered: number;
    retention_difference: number;
    retention_percentage: number;
    total_records: number;
    avg_per_record: number;
    /** What buyers paid for the deliveries of the range (same as the financial report). */
    delivery_revenue?: number;
    cow_days?: number;
    avg_milking_cows?: number;
    avg_per_cow_day?: number;
    period_from: string;
    period_to: string;
    period_days?: number;
  };
  period_production_data: Record<string, number>;
  period_delivery_data: Record<string, number>;
  period_delivery_revenue?: Record<string, number>;
  top_producers: Array<{
    animal_name: string;
    animal_tag: string;
    total_liters: number;
    avg_per_day: number;
    primary_photo_url?: string | null;
    primary_photo_signed_url?: string | null;
    photos?: Array<{
      url?: string | null;
      signed_url?: string | null;
      is_primary?: boolean;
    }> | null;
  }>;
  daily_by_animal?: Record<
    string,
    Record<string, { weight_lb: number; total_liters: number }>
  >;
  animals?: Array<{
    id: string;
    tag: string;
    name: string | null;
    primary_photo_url?: string | null;
    primary_photo_signed_url?: string | null;
    photos?: Array<{
      url?: string | null;
      signed_url?: string | null;
      is_primary?: boolean;
    }> | null;
  }>;
}

export interface AnimalsReportData {
  summary: {
    total_animals: number;
    active_animals: number;
    inactive_animals: number;
    /** Animals with milk recorded in the range. */
    milking_animals?: number;
    avg_per_cow_day?: number;
    period_from: string;
    period_to: string;
  };
  animals: Array<{
    name: string;
    tag: string;
    status: string;
    status_code?: string | null;
    total_liters: number;
    records_count: number;
    avg_per_record: number;
    milking_days?: number;
    avg_per_day?: number;
  }>;
}

export interface FinancialReportData {
  summary: {
    total_revenue: number;
    production_revenue: number;
    delivery_revenue: number;
    total_liters_produced: number;
    total_liters_delivered: number;
    avg_price_per_liter: number;
    period_from: string;
    period_to: string;
  };
  period_revenue: Record<string, number>;
  buyer_breakdown: Array<{
    buyer_name: string;
    total_revenue: number;
    percentage: number;
  }>;
}

// Reports API service functions
export async function getReportDefinitions(): Promise<ReportDefinitionsResponse> {
  return apiFetch<ReportDefinitionsResponse>(`/api/v1/reports/definitions`, {
    method: "GET",
    withAuth: true,
    withTenant: true,
  });
}

export async function generateProductionReport(
  params: ReportRequest
): Promise<ReportResponse> {
  return apiFetch<ReportResponse>(`/api/v1/reports/production`, {
    method: "POST",
    body: params,
    withAuth: true,
    withTenant: true,
  });
}

export async function generateFinancialReport(
  params: ReportRequest
): Promise<ReportResponse> {
  return apiFetch<ReportResponse>(`/api/v1/reports/financial`, {
    method: "POST",
    body: params,
    withAuth: true,
    withTenant: true,
  });
}

export async function generateAnimalsReport(
  params: ReportRequest
): Promise<ReportResponse> {
  return apiFetch<ReportResponse>(`/api/v1/reports/animals`, {
    method: "POST",
    body: params,
    withAuth: true,
    withTenant: true,
  });
}

export async function generateHealthReport(
  params: ReportRequest
): Promise<ReportResponse> {
  return apiFetch<ReportResponse>(`/api/v1/reports/health`, {
    method: "POST",
    body: params,
    withAuth: true,
    withTenant: true,
  });
}

export async function exportAllReports(params: {
  date_from: string;
  date_to: string;
  format?: string;
}): Promise<ReportResponse[]> {
  return apiFetch<ReportResponse[]>(`/api/v1/reports/export-all`, {
    method: "POST",
    query: params,
    withAuth: true,
    withTenant: true,
  });
}

// Helper function to download PDF content (browser download, or open/share
// the file on the phone).
export function downloadPDFReport(report: ReportResponse): void {
  if (!report.content) {
    throw new Error("No content available for download");
  }
  const fileName = report.file_name?.endsWith(".pdf")
    ? report.file_name
    : `${report.file_name || "reporte"}.pdf`;
  saveBase64File(report.content, fileName, "application/pdf").catch((err) =>
    console.error("Failed to save/open PDF:", err)
  );
}

export type XlsxReport = "production" | "financial" | "health" | "animals";

/** POST /reports/{production|financial|health|animals} with format xlsx, saved as a file. */
export function downloadReportXlsx(report: XlsxReport, params: ReportRequest) {
  return downloadXlsx(`/api/v1/reports/${report}`, {
    method: "POST",
    body: { ...params, format: "xlsx" },
    fallbackName: `${report}.xlsx`,
  });
}

// Helper function to download multiple reports as ZIP (if needed in the future)
export function downloadMultipleReports(reports: ReportResponse[]): void {
  reports.forEach((report) => {
    if (report.content) {
      downloadPDFReport(report);
    }
  });
}
