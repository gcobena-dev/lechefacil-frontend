import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useSires, useDeleteSire } from "@/hooks/useReproduction";
import { useToast } from "@/hooks/use-toast";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { getApiErrorMessage } from "@/utils/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Search, Heart, Download, Scale } from "lucide-react";
import ImportHerdSiresDialog from "@/components/reproduction/ImportHerdSiresDialog";
import { Page, PageHeader, FilterBar } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import TablePagination from "@/components/ui/table-pagination";

export default function SireCatalog() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const perms = usePermissions();
  const { toast } = useToast();
  const deleteMutation = useDeleteSire();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [importOpen, setImportOpen] = useState(false);

  const { data, isLoading } = useSires({
    active_only: false,
    search: search || undefined,
    limit: pageSize,
    offset: page * pageSize,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const handleDelete = (id: string) => setPendingDeleteId(id);
  const confirmDelete = async () => {
    try {
      await deleteMutation.mutateAsync(pendingDeleteId!);
      toast({ title: t("reproduction.sireDeleted") });
    } catch (err) {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
      throw err;
    }
  };

  return (
    <Page>
      <PageHeader
        title={t("reproduction.sireCatalog")}
        back="/reproduction"
        backLabel={t("common.back")}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/reproduction/sires/compare")}>
              <Scale />
              {t("reproduction.sireCompare.open")}
            </Button>
            {perms.manageSires && (
              <>
                <Button variant="outline" onClick={() => setImportOpen(true)}>
                  <Download />
                  {t("reproduction.importFromHerd")}
                </Button>
                <Button onClick={() => navigate("/reproduction/sires/new")}>
                  <Plus />
                  {t("reproduction.newSire")}
                </Button>
              </>
            )}
          </>
        }
      />

      <ImportHerdSiresDialog open={importOpen} onOpenChange={setImportOpen} />

      {/* Search */}
      <FilterBar>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            size="sm"
            placeholder={t("reproduction.search")}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            className="pl-8"
          />
        </div>
      </FilterBar>

      {isLoading ? (
        <Card>
          <div className="space-y-2 p-[var(--card-p)]">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            size="sm"
            icon={Heart}
            title={t("reproduction.noSires")}
            description={t("reproduction.addFirstSire")}
            action={
              perms.manageSires ? (
                <Button size="sm" onClick={() => navigate("/reproduction/sires/new")}>
                  <Plus />
                  {t("reproduction.newSire")}
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reproduction.sireName")}</TableHead>
                  <TableHead>{t("reproduction.shortCode")}</TableHead>
                  <TableHead>{t("reproduction.registryCode")}</TableHead>
                  <TableHead>{t("reproduction.registryName")}</TableHead>
                  <TableHead>{t("reproduction.pregnancyStatus")}</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((sire) => (
                  <TableRow
                    key={sire.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/reproduction/sires/${sire.id}`)}
                  >
                    <TableCell className="font-medium">
                      {sire.name}
                      {sire.animal_id && (
                        <Badge
                          variant="outline"
                          className="ml-2 cursor-pointer"
                          onClick={(e) => { e.stopPropagation(); navigate(`/animals/${sire.animal_id}`); }}
                        >
                          {t("reproduction.fromHerd")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{sire.short_code || "-"}</TableCell>
                    <TableCell>{sire.registry_code || "-"}</TableCell>
                    <TableCell>{sire.registry_name || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={sire.is_active ? "success" : "muted"}>
                        {sire.is_active ? t("reproduction.active") : t("reproduction.inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        {perms.manageSires && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/reproduction/sires/${sire.id}/edit`)}
                          >
                            {t("reproduction.editSire")}
                          </Button>
                        )}
                        {perms.deleteSires && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDelete(sire.id)}
                          >
                            {t("reproduction.delete")}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
            />
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((sire) => (
              <Card
                key={sire.id}
                className="cursor-pointer transition-colors hover:border-primary/50"
                onClick={() => navigate(`/reproduction/sires/${sire.id}`)}
              >
                <CardContent className="pt-[var(--card-p)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="font-semibold">
                        {sire.name}
                        {sire.animal_id && (
                        <Badge
                          variant="outline"
                          className="ml-2 cursor-pointer"
                          onClick={(e) => { e.stopPropagation(); navigate(`/animals/${sire.animal_id}`); }}
                        >
                          {t("reproduction.fromHerd")}
                        </Badge>
                      )}
                      </div>
                      {sire.short_code && (
                        <p className="text-sm text-muted-foreground">{sire.short_code}</p>
                      )}
                      {sire.registry_code && (
                        <p className="text-xs text-muted-foreground">
                          {sire.registry_code}
                          {sire.registry_name ? ` (${sire.registry_name})` : ""}
                        </p>
                      )}
                    </div>
                    <Badge variant={sire.is_active ? "success" : "muted"}>
                      {sire.is_active ? t("reproduction.active") : t("reproduction.inactive")}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
            <Card>
              <TablePagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
            />
            </Card>
          </div>
        </>
      )}
      <ConfirmDialog
        open={!!pendingDeleteId}
        onOpenChange={(o) => !o && setPendingDeleteId(null)}
        title={t("reproduction.deleteSireTitle")}
        description={t("reproduction.confirmDeleteSire")}
        onConfirm={confirmDelete}
      />
    </Page>
  );
}
