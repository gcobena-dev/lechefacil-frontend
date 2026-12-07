import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Inbox, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  approveAccessRequest,
  getAccessRequest,
  rejectAccessRequest,
} from "@/services/accessRequests";
import type { AccessRequestStatus } from "@/services/types";
import { useTranslation } from "@/hooks/useTranslation";
import { formatDate } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";

const statusVariant: Record<AccessRequestStatus, "warning" | "success" | "destructive"> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
};

export default function AccessRequestDetail() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNotes, setRejectNotes] = useState("");

  const { data: req, isLoading } = useQuery({
    queryKey: ["access-request", id],
    queryFn: () => getAccessRequest(id!),
    enabled: !!id,
  });

  const { mutateAsync: doApprove, isPending: isApproving } = useMutation({
    mutationFn: () => approveAccessRequest(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-request", id] });
      queryClient.invalidateQueries({ queryKey: ["access-requests"] });
      toast({
        title: t("accessRequests.approvedTitle"),
        description: t("accessRequests.approvedDescription"),
      });
    },
    onError: (error) => {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(error, t("accessRequests.approveError")),
        variant: "destructive",
      });
    },
  });

  const { mutateAsync: doReject, isPending: isRejecting } = useMutation({
    mutationFn: (notes?: string) => rejectAccessRequest(id!, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-request", id] });
      queryClient.invalidateQueries({ queryKey: ["access-requests"] });
      setRejectOpen(false);
      setRejectNotes("");
      toast({
        title: t("accessRequests.rejectedTitle"),
        description: t("accessRequests.rejectedDescription"),
      });
    },
    onError: (error) => {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(error, t("accessRequests.rejectError")),
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <Page width="narrow">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </Page>
    );
  }
  if (!req) {
    return (
      <Page width="narrow">
        <PageHeader title={t("accessRequests.title")} back="/admin/requests" backLabel={t("common.back")} />
        <Card>
          <EmptyState size="sm" icon={Inbox} title={t("accessRequests.notFound")} />
        </Card>
      </Page>
    );
  }

  return (
    <Page width="narrow">
      <PageHeader
        title={req.full_name}
        description={req.email}
        back="/admin/requests"
        backLabel={t("common.back")}
        meta={<Badge variant={statusVariant[req.status]}>{t(`accessRequests.status_${req.status}`)}</Badge>}
      />

      <Card>
        <CardContent className="space-y-3 pt-[var(--card-p)] text-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="text-muted-foreground text-xs">{t("accessRequests.phone")}</div>
              <div>{req.phone_number || "—"}</div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">{t("accessRequests.requestedRole")}</div>
              <div>{t(`accessRequests.role_${req.requested_role}`, { defaultValue: req.requested_role })}</div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">{t("accessRequests.farmName")}</div>
              <div>{req.farm_name}</div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">{t("accessRequests.location")}</div>
              <div>{req.farm_location || "—"}</div>
            </div>
          </div>
          {req.message && (
            <div>
              <div className="text-muted-foreground text-xs">{t("accessRequests.message")}</div>
              <div className="whitespace-pre-wrap">{req.message}</div>
            </div>
          )}

          <div className="text-xs text-muted-foreground">
            {t("accessRequests.receivedAt", { date: formatDate(req.created_at) })}
          </div>

          {req.status !== "pending" && (
            <div className="border-t pt-3 space-y-1">
              <div className="text-xs text-muted-foreground">
                {req.decided_at && t("accessRequests.decidedAt", { date: formatDate(req.decided_at) })}
              </div>
              {req.decision_notes && (
                <div className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">
                  {req.decision_notes}
                </div>
              )}
              {req.created_tenant_id && (
                <div className="text-xs text-muted-foreground">
                  {t("accessRequests.createdFarm")} <code>{req.created_tenant_id}</code>
                </div>
              )}
            </div>
          )}

          {req.status === "pending" && (
            <div className="flex flex-col-reverse gap-2 border-t pt-3 sm:flex-row sm:justify-end">
              <Button
                onClick={() => doApprove()}
                disabled={isApproving || isRejecting}
              >
                <Check />
                {isApproving ? t("accessRequests.approving") : t("accessRequests.approve")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => setRejectOpen(true)}
                disabled={isApproving || isRejecting}
              >
                <X />
                {t("accessRequests.reject")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("accessRequests.rejectTitle")}</DialogTitle>
            <DialogDescription>{t("accessRequests.rejectDescription")}</DialogDescription>
          </DialogHeader>
          <Field label={t("accessRequests.rejectNotes")} htmlFor="rejectNotes">
            <Textarea
              id="rejectNotes"
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              rows={4}
              placeholder={t("accessRequests.rejectNotesPlaceholder")}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={isRejecting}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => doReject(rejectNotes.trim() || undefined)}
              disabled={isRejecting}
            >
              {isRejecting ? t("accessRequests.rejecting") : t("accessRequests.confirmReject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
