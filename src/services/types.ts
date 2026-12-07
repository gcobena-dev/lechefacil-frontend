// Types aligned with backend responses (subset)

export type UUID = string;

export interface Membership {
  tenant_id: UUID;
  role: string;
  tenant_name: string;
  tenant_location?: string | null;
  animals_count: number;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user_id: UUID;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  must_change_password: boolean;
  memberships: Membership[];
  refresh_token?: string | null;
}

export interface MeResponse {
  user_id: UUID;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  active_tenant: UUID;
  active_role: "ADMIN" | "WORKER" | "VET" | "MANAGER" | "VETERINARIAN";
  memberships: Membership[];
  claims: Record<string, unknown>;
  is_super_admin?: boolean;
}

export interface UserProfileResponse {
  user_id: UUID;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  is_super_admin: boolean;
}

export type AccessRequestStatus = "pending" | "approved" | "rejected";

export interface AccessRequestDetail {
  id: UUID;
  full_name: string;
  email: string;
  phone_number: string | null;
  farm_name: string;
  farm_location: string | null;
  requested_role: string;
  message: string | null;
  status: AccessRequestStatus;
  requester_user_id: UUID | null;
  decided_by_user_id: UUID | null;
  decided_at: string | null;
  decision_notes: string | null;
  created_tenant_id: UUID | null;
  created_at: string;
  updated_at: string;
}

export interface AccessRequestList {
  items: AccessRequestDetail[];
  total: number;
}

export interface AnimalResponse {
  id: UUID;
  tenant_id: UUID;
  tag: string;
  name: string | null;
  breed: string | null;
  breed_variant?: string | null;
  breed_id?: UUID | null;
  birth_date: string | null; // date
  lot: string | null;
  lot_id?: UUID | null;
  status_id?: UUID | null;
  status_code?: string | null;
  status?: string | null; // localized name
  status_desc?: string | null; // localized description
  photo_url: string | null;
  labels: string[];
  // Genealogy fields
  sex?: string | null;
  dam_id?: UUID | null;
  sire_id?: UUID | null;
  /** Bull of the reproduction catalog */
  sire_catalog_id?: UUID | null;
  external_sire_code?: string | null;
  external_sire_registry?: string | null;
  // Resolved parent identity (detail endpoint only)
  dam_tag?: string | null;
  dam_name?: string | null;
  sire_tag?: string | null;
  sire_name?: string | null;
  sire_catalog_name?: string | null;
  // Disposition fields
  disposition_at?: string | null;
  disposition_reason?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  primary_photo_url?: string | null;
  primary_photo_signed_url?: string | null;
  photos_count?: number | null;
  /** Milk withdrawal computed live by the API from the health records. */
  in_milk_withdrawal?: boolean;
  withdrawal_until?: string | null;
  /** Reproductive status computed live (null for males). */
  repro_status?: ReproStatus | null;
  /** Days in milk of the open lactation (null when dry, heifer or male). */
  days_in_milk?: number | null;
  lactation_number?: number | null;
}

export type ReproStatus =
  | "NOVILLA"
  | "VACIA"
  | "SERVIDA"
  | "PRENADA"
  | "SECA"
  | "FRESCA"
  | "DESCARTE";

export type UdderClassification = "SANA" | "INFECTADA" | "CRONICA" | "CURADA";

/** GET /animals/{id}/summary: the cow card, computed live. */
export interface AnimalSummary {
  animal_id: UUID;
  date: string;
  repro_status: ReproStatus | null;
  days_in_milk: number | null;
  lactation_number: number | null;
  lactation_id: UUID | null;
  last_calving_date: string | null;
  last_service_id: UUID | null;
  last_service_date: string | null;
  last_service_status: "PENDING" | "CONFIRMED" | "OPEN" | "LOST" | null;
  days_since_service: number | null;
  pregnant: boolean;
  expected_calving_date: string | null;
  dry_off_date: string | null;
  next_heat_date: string | null;
  in_milk_withdrawal: boolean;
  withdrawal_until: string | null;
  udder_status: UdderClassification | null;
  last_udder_test_on: string | null;
  last_weight: number | string | null;
  last_weight_date?: string | null;
  /** kg/day between the last two weighings. */
  adg_last_kg_day?: number | null;
}

export interface AnimalsListResponse {
  items: AnimalResponse[];
  next_cursor?: string | null;
  total?: number | null;
  summary?: AnimalsSummary | null;
}

export interface AnimalsSummary {
  production: number;
  withdrawn: number;
  other: number;
  total: number;
}

export interface AnimalStatusResponse {
  id: UUID;
  code: string;
  name: string;
  description: string;
  is_system_default: boolean;
  /** false for SOLD / DEAD / CULLED: animals out of the herd */
  is_active: boolean;
}

export interface BuyerResponse {
  id: UUID;
  name: string;
  code?: string | null;
  contact?: string | null;
  is_active: boolean;
  /** How this buyer pays for quality (null: plain price per litre). */
  quality_rules?: QualityRules | null;
  created_at: string;
  updated_at: string;
}

/** One step of an SCC or UFC table: values up to `max` (thousands/mL) get the adjustment. */
export interface QualityTier {
  /** Inclusive upper limit; null = no limit (everything above the other tiers). */
  max: number | null;
  /** $/L, negative for a penalty. */
  adjustment_per_liter: number;
}

export interface QualityRules {
  fat_base_pct?: number | null;
  fat_bonus_per_tenth?: number | null;
  protein_base_pct?: number | null;
  protein_bonus_per_tenth?: number | null;
  scc_tiers: QualityTier[];
  ufc_tiers: QualityTier[];
}

export interface MilkPriceResponse {
  id: UUID;
  date: string; // date
  price_per_l: string; // decimal as string
  currency: string;
  buyer_id?: UUID | null;
  created_at: string;
  updated_at: string;
}

export interface MilkDeliveryResponse {
  id: UUID;
  date_time: string; // ISO datetime
  date?: string;
  volume_l: number;
  buyer_id: UUID;
  buyer_name?: string;
  price_snapshot?: string;
  currency?: string;
  amount?: string;
  notes?: string | null;
  /** Lab results (all optional); scc and bacteria_ufc in thousands/mL. */
  fat_pct?: string | number | null;
  protein_pct?: string | number | null;
  scc?: number | null;
  bacteria_ufc?: number | null;
  /** Computed live from the buyer's quality rules ($ as decimal strings). */
  quality_adjustment_per_liter?: string | number;
  quality_adjustment_total?: string | number;
  amount_with_quality?: string | number | null;
  quality_adjustment_detail?: { fat: string | number; protein: string | number; scc: string | number; ufc: string | number } | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface AnimalPhotoUploadResponse {
  upload_url: string;
  storage_key: string;
  fields: {
    "Content-Type": string;
    key: string;
    AWSAccessKeyId: string;
    policy: string;
    signature: string;
  };
}

export interface AnimalPhotoResponse {
  id: UUID;
  animal_id: UUID;
  storage_key: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  title?: string | null;
  description?: string | null;
  is_primary: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}
