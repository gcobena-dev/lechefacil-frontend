import { useState } from "react";
import { Search, Trash2, Plus, Pencil, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { addMembership } from "@/services/auth";
import { listTenantUsers, removeUserMembership, updateUserRole, type User } from "@/services/users";
import { getTenantId } from "@/services/config";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "@/hooks/useTranslation";
import { useIsAdmin, useUserId } from "@/hooks/useAuth";
import { RoleDescription, RoleMatrixButton } from "@/components/settings/RoleHelp";
import { cn } from "@/lib/utils";
import { getApiErrorMessage } from "@/utils/errors";
import { formatDate as formatDateTime } from "@/utils/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export default function SettingsUsers() {
  const { toast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const tenantId = getTenantId();
  const isAdmin = useIsAdmin();
  const currentUserId = useUserId();

  const ROLE_OPTIONS = [
    { value: "ADMIN", label: t("common.administrator") },
    { value: "MANAGER", label: t("common.manager") },
    { value: "WORKER", label: t("common.worker") },
    { value: "VETERINARIAN", label: t("common.veterinarian") },
  ];

  const [formData, setFormData] = useState({
    email: "",
    role: "WORKER",
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isEditRoleDialogOpen, setIsEditRoleDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newRole, setNewRole] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);


  // Fetch users for admins
  const { data: usersData, isLoading: loadingUsers, refetch: refetchUsers } = useQuery({
    queryKey: ['users', tenantId, currentPage, pageSize, searchTerm],
    queryFn: () => listTenantUsers(tenantId || "", {
      page: currentPage,
      limit: pageSize,
      search: searchTerm || undefined,
    }),
    enabled: !!tenantId && isAdmin,
    staleTime: 30000, // 30 seconds
  });

  const { mutateAsync: doAdd, isPending } = useMutation({
    mutationFn: () =>
      addMembership({
        tenant_id: tenantId || "",
        role: formData.role,
        email: formData.email,
        create_if_missing: true,
        // initial_password omitted to let backend auto-generate and force change on first login
      }),
    onSuccess: () => {
      refetchUsers();
    },
  });

  const { mutateAsync: doRemoveUser, isPending: removingUser } = useMutation({
    mutationFn: (userId: string) =>
      removeUserMembership(tenantId || "", userId, {
        reason: deleteReason || undefined,
      }),
    onSuccess: () => {
      refetchUsers();
      setIsDeleteDialogOpen(false);
      setSelectedUser(null);
      setDeleteReason("");
    },
  });

  const { mutateAsync: doUpdateRole, isPending: updatingRole } = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      updateUserRole(tenantId || "", userId, { role }),
    onSuccess: () => {
      refetchUsers();
      setIsEditRoleDialogOpen(false);
      setEditingUser(null);
      setNewRole("");
    },
  });

  const openEditRoleDialog = (user: User) => {
    if (user.id === currentUserId) {
      toast({
        title: t("common.error"),
        description: t("common.cannotEditOwnRole"),
        variant: "destructive",
      });
      return;
    }
    setEditingUser(user);
    setNewRole(user.role.toUpperCase());
    setIsEditRoleDialogOpen(true);
  };

  const handleUpdateRole = async () => {
    if (!editingUser) return;
    try {
      await doUpdateRole({ userId: editingUser.id, role: newRole });
      toast({
        title: t("common.roleUpdated"),
        description: t("common.roleUpdatedDescription"),
      });
    } catch (err) {
      console.error(err);
      toast({
        title: t("common.error"),
        description: t("common.couldNotUpdateRole"),
        variant: "destructive",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) {
      toast({ title: t("common.farmNotSelected"), description: t("common.selectFarmFirst"), variant: "destructive" });
      return;
    }
    if (!formData.email) {
      toast({ title: t("common.emailRequired"), description: t("common.enterUserEmail"), variant: "destructive" });
      return;
    }
    try {
      const res = await doAdd();
      // Ya no se devuelve generated_password, en su lugar se envía un email
      const message = res.created_user
        ? t("common.userCreatedEmailSentTo", { email: res.email })
        : t("common.userAddedWithRole", { role: getRoleLabel(res.role), email: res.email });

      toast({
        title: t("common.userAdded"),
        description: message,
        duration: 5000, // Mostrar por más tiempo para que puedan leer
      });
      setFormData({ email: "", role: formData.role });
      setIsAddOpen(false);
    } catch (err) {
      console.error(err);
      toast({ title: t("common.error"), description: getApiErrorMessage(err, t("common.couldNotAddUser")), variant: "destructive" });
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;
    try {
      await doRemoveUser(selectedUser.id);
      toast({
        title: t("common.userRemoved"),
        description: t("common.userRemovedDescription")
      });
    } catch (err) {
      console.error(err);
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(err, t("common.couldNotRemoveUser")),
        variant: "destructive"
      });
    }
  };

  const openDeleteDialog = (user: User) => {
    // Prevent users from deleting themselves
    if (user.id === currentUserId) {
      toast({
        title: t("common.error"),
        description: t("common.cannotDeleteSelf"),
        variant: "destructive"
      });
      return;
    }

    setSelectedUser(user);
    setDeleteReason("");
    setIsDeleteDialogOpen(true);
  };

  const formatDate = (dateString: string | null) => formatDateTime(dateString);

  const getRoleBadgeVariant = (role: string) => {
    switch (role.toUpperCase()) {
      case 'ADMIN': return 'default';
      case 'MANAGER': return 'secondary';
      default: return 'outline';
    }
  };

  const getRoleLabel = (role: string) => {
    const roleOption = ROLE_OPTIONS.find(r => r.value === role.toUpperCase());
    return roleOption?.label || role;
  };


  const displayName = (user: User) =>
    user.first_name || user.last_name
      ? `${user.first_name || ""} ${user.last_name || ""}`.trim()
      : user.email.split("@")[0];
  const lastAccess = (user: User) => (user.last_login ? formatDate(user.last_login) : t("settings.users.never"));

  const rowActions = (user: User, size: "sm" | "icon-sm") => {
    const self = user.id === currentUserId;
    return (
      <div className="flex justify-end gap-1">
        <Button
          variant="outline"
          size={size}
          onClick={() => openEditRoleDialog(user)}
          disabled={self}
          className={size === "sm" ? "w-9 px-0" : undefined}
          title={self ? t("common.cannotEditOwnRole") : t("common.editRole")}
          aria-label={t("common.editRole")}
        >
          <Pencil />
        </Button>
        <Button
          variant="outline"
          size={size}
          onClick={() => openDeleteDialog(user)}
          disabled={self}
          className={cn(size === "sm" && "w-9 px-0", "text-destructive hover:text-destructive")}
          title={self ? t("common.cannotDeleteSelf") : t("common.removeUser")}
          aria-label={t("common.removeUser")}
        >
          <Trash2 />
        </Button>
      </div>
    );
  };

  const nameCell = (user: User) => (
    <div className="min-w-0">
      <p className="flex items-center gap-2 truncate font-medium">
        <span className="truncate">{displayName(user)}</span>
        {user.id === currentUserId && <Badge variant="muted">{t("settings.users.you")}</Badge>}
      </p>
      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t("settings.users.title")}</CardTitle>
              <CardDescription>
                {t("settings.users.description")}
                {" · "}
                <RoleMatrixButton />
              </CardDescription>
            </div>
            <Button className="w-full sm:w-auto" onClick={() => setIsAddOpen(true)}>
              <Plus />
              {t("settings.users.add")}
            </Button>
          </div>
          <FilterBar>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                size="sm"
                placeholder={t("common.searchUsers")}
                aria-label={t("common.searchUsers")}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-8"
              />
            </div>
          </FilterBar>
        </CardHeader>
        <CardContent>
          {loadingUsers ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !usersData?.users?.length ? (
            <EmptyState
              size="sm"
              icon={searchTerm ? Search : Users}
              title={searchTerm ? t("common.noResults") : t("common.noUsersFound")}
            />
          ) : (
            <div className="space-y-4">
              {/* Desktop */}
              <div className="hidden overflow-x-auto rounded-lg border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("common.name")}</TableHead>
                      <TableHead>{t("common.role")}</TableHead>
                      <TableHead title={t("settings.users.lastAccessHint")}>{t("common.lastLogin")}</TableHead>
                      <TableHead className="hidden lg:table-cell">{t("common.createdAt")}</TableHead>
                      <TableHead className="w-24" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersData.users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="max-w-72">{nameCell(user)}</TableCell>
                        <TableCell>
                          <Badge variant={getRoleBadgeVariant(user.role)}>{getRoleLabel(user.role)}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm">{lastAccess(user)}</TableCell>
                        <TableCell className="hidden whitespace-nowrap text-sm text-muted-foreground lg:table-cell">
                          {formatDate(user.created_at)}
                        </TableCell>
                        <TableCell>{rowActions(user, "sm")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile: one row per user, edge to edge */}
              <ul className="-mx-[var(--card-p)] divide-y border-y md:hidden">
                {usersData.users.map((user) => (
                  <li key={user.id} className="flex items-center gap-3 px-[var(--card-p)] py-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      {nameCell(user)}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <Badge variant={getRoleBadgeVariant(user.role)}>{getRoleLabel(user.role)}</Badge>
                        <span>
                          {t("common.lastLogin")}: {lastAccess(user)}
                        </span>
                      </div>
                    </div>
                    {rowActions(user, "icon-sm")}
                  </li>
                ))}
              </ul>

              {usersData.pagination.pages > 1 && (
                <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
                  <p className="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
                    {t("common.page")} {usersData.pagination.page} {t("common.of")} {usersData.pagination.pages}
                    {" · "}
                    {t("settings.users.count", { count: usersData.pagination.total })}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}>
                      {t("common.previous")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(Math.min(usersData.pagination.pages, currentPage + 1))}
                      disabled={currentPage === usersData.pagination.pages}
                    >
                      {t("common.next")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add user */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.users.add")}</DialogTitle>
            <DialogDescription>{t("settings.users.addDescription")}</DialogDescription>
          </DialogHeader>
          <form id="add-user" onSubmit={handleSubmit} className="space-y-4">
            <Field label={t("common.email")} htmlFor="email">
              <Input
                id="email"
                type="email"
                placeholder="usuario@ejemplo.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </Field>
            <Field label={t("common.role")} htmlFor="role">
              <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value })}>
                <SelectTrigger id="role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <RoleDescription role={formData.role} />
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form="add-user" disabled={isPending}>
              <Plus />
              {isPending ? t("common.loading") : t("common.addUser")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete User Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("common.confirmDeleteUser")}</DialogTitle>
            <DialogDescription>
              {t("common.confirmDeleteUserMessage")}
            </DialogDescription>
          </DialogHeader>

          {selectedUser && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted p-3">
                <p className="font-medium">{selectedUser.first_name || selectedUser.last_name ? `${selectedUser.first_name || ''} ${selectedUser.last_name || ''}`.trim() : selectedUser.email.split("@")[0]}</p>
                <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                <Badge variant={getRoleBadgeVariant(selectedUser.role)} className="mt-2">
                  {getRoleLabel(selectedUser.role)}
                </Badge>
              </div>

              <Field label={t("common.reason")} htmlFor="delete-reason">
                <Textarea
                  id="delete-reason"
                  placeholder={t("common.deleteUserReasonPlaceholder")}
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  rows={3}
                />
              </Field>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={removingUser}>
              <Trash2 />
              {removingUser ? t("common.loading") : t("common.removeUser")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Role Dialog */}
      <Dialog open={isEditRoleDialogOpen} onOpenChange={setIsEditRoleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("common.confirmEditRole")}</DialogTitle>
            <DialogDescription>
              {t("common.confirmEditRoleMessage")}
            </DialogDescription>
          </DialogHeader>

          {editingUser && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted p-3">
                <p className="font-medium">{editingUser.first_name || editingUser.last_name ? `${editingUser.first_name || ''} ${editingUser.last_name || ''}`.trim() : editingUser.email.split("@")[0]}</p>
                <p className="text-sm text-muted-foreground">{editingUser.email}</p>
                <Badge variant={getRoleBadgeVariant(editingUser.role)} className="mt-2">
                  {getRoleLabel(editingUser.role)}
                </Badge>
              </div>

              <Field label={t("common.role")} htmlFor="new-role">
                <Select value={newRole} onValueChange={setNewRole}>
                  <SelectTrigger id="new-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <RoleDescription role={newRole} />
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditRoleDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleUpdateRole}
              disabled={updatingRole || newRole === editingUser?.role.toUpperCase()}>
              {updatingRole ? t("common.loading") : t("common.saveChanges")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
