import { useUserRole } from "@/hooks/useAuth";

export type AppRole = "ADMIN" | "MANAGER" | "WORKER" | "VETERINARIAN";

/** Normalize what the API sends; anything unknown gets no write permissions. */
export function normalizeRole(role?: string | null): AppRole | null {
  switch ((role ?? "").toUpperCase()) {
    case "ADMIN":
      return "ADMIN";
    case "MANAGER":
      return "MANAGER";
    case "WORKER":
      return "WORKER";
    case "VET":
    case "VETERINARIAN":
      return "VETERINARIAN";
    default:
      return null;
  }
}

/**
 * What the current role may do. Mirrors the backend's Role permissions
 * (docs/mejoras-2026-12/PLAN.md, "Roles"); the server still enforces them,
 * this only avoids showing buttons that would answer 403.
 */
export function permissionsFor(role: AppRole | null) {
  const is = (...roles: AppRole[]) => role !== null && roles.includes(role);
  return {
    role,
    isLoaded: role !== null,
    recordMilk: is("ADMIN", "MANAGER", "WORKER"),
    editMilk: is("ADMIN", "MANAGER"),
    deleteMilk: is("ADMIN", "MANAGER"),
    writeHealth: is("ADMIN", "MANAGER", "VETERINARIAN"),
    deleteHealth: is("ADMIN"),
    voidEvent: is("ADMIN", "MANAGER"),
    /** Calving, dry-off, sale... (backend: can_update). */
    registerEvent: is("ADMIN", "MANAGER"),
    manageCatalogs: is("ADMIN", "MANAGER"),
    manageUsers: is("ADMIN"),
    manageDevices: is("ADMIN"),
    manageFarm: is("ADMIN"),
    /** Farm costs and the margin report. */
    manageCosts: is("ADMIN", "MANAGER"),
    /** Weights: record (and edit) vs delete. */
    recordWeight: is("ADMIN", "MANAGER", "WORKER", "VETERINARIAN"),
    deleteWeight: is("ADMIN", "MANAGER"),
    /** Income, prices paid, financial report and animal value. */
    seeMoney: is("ADMIN", "MANAGER"),
    /** Services (inseminations) and pregnancy checks. */
    recordReproduction: is("ADMIN", "MANAGER", "VETERINARIAN"),
    editInsemination: is("ADMIN", "MANAGER"),
    /** Sire catalog and semen stock: create/edit vs delete. */
    manageSires: is("ADMIN", "MANAGER"),
    deleteSires: is("ADMIN"),
    /** Create and edit animals, upload certificates (backend: can_update). */
    editAnimal: is("ADMIN", "MANAGER"),
    /** Settings screen: admins see everything, managers prices and catalogs. */
    seeSettings: is("ADMIN", "MANAGER"),
  };
}

export type Permissions = ReturnType<typeof permissionsFor>;

export function usePermissions(): Permissions {
  const role = useUserRole();
  return permissionsFor(normalizeRole(role));
}

export default usePermissions;
