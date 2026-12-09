import { Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTranslation } from "@/hooks/useTranslation";
import type { AppRole } from "@/hooks/usePermissions";

const ROLES: AppRole[] = ["ADMIN", "MANAGER", "WORKER", "VETERINARIAN"];

const ROLE_LABEL_KEY: Record<AppRole, string> = {
  ADMIN: "common.administrator",
  MANAGER: "common.manager",
  WORKER: "common.worker",
  VETERINARIAN: "common.veterinarian",
};

/** What each role may do; mirrors the backend Role (domain/value_objects/role.py). */
const MATRIX: { key: string; roles: AppRole[] }[] = [
  { key: "see", roles: ["ADMIN", "MANAGER", "WORKER", "VETERINARIAN"] },
  { key: "milk", roles: ["ADMIN", "MANAGER", "WORKER"] },
  { key: "weights", roles: ["ADMIN", "MANAGER", "WORKER", "VETERINARIAN"] },
  { key: "health", roles: ["ADMIN", "MANAGER", "VETERINARIAN"] },
  { key: "repro", roles: ["ADMIN", "MANAGER", "VETERINARIAN"] },
  { key: "animals", roles: ["ADMIN", "MANAGER"] },
  { key: "catalogs", roles: ["ADMIN", "MANAGER"] },
  { key: "money", roles: ["ADMIN", "MANAGER"] },
  { key: "admin", roles: ["ADMIN"] },
  { key: "delete", roles: ["ADMIN"] },
];

/** One line under a role picker: what the chosen role will be able to do. */
export function RoleDescription({ role }: { role: string }) {
  const { t } = useTranslation();
  if (!ROLES.includes(role as AppRole)) return null;
  return <p className="text-sm text-muted-foreground">{t(`settings.roles.${role}`)}</p>;
}

/** Link-style button that opens the full table of permissions per role. */
export function RoleMatrixButton() {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="link" size="sm" className="h-auto px-0">
          {t("settings.users.rolesHelp")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("settings.users.rolesHelp")}</DialogTitle>
          <DialogDescription>{t("settings.users.rolesHelpDescription")}</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead />
                {ROLES.map((r) => (
                  <TableHead key={r} className="px-2 text-center text-[11px] sm:min-w-28">
                    {t(ROLE_LABEL_KEY[r])}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {MATRIX.map((row) => (
                <TableRow key={row.key}>
                  <TableCell className="min-w-40 py-2 text-sm">{t(`settings.can.${row.key}`)}</TableCell>
                  {ROLES.map((r) => (
                    <TableCell key={r} className="px-1 py-2 text-center">
                      {row.roles.includes(r) ? (
                        <Check className="mx-auto size-4 text-success-strong" aria-label="Sí" />
                      ) : (
                        <Minus className="mx-auto size-4 text-muted-foreground/50" aria-label="No" />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
