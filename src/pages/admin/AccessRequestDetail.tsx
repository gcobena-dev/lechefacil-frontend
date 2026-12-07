import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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

const statusVariant: Record<AccessRequestStatus, "default" | "secondary" | "destructive"> = {
  pending: "default",
  approved: "secondary",
  rejected: "destructive",
};

export default function AccessRequestDetail() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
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
    return <div className="p-6 text-sm text-muted-foreground">{t("common.loading")}</div>;
  }
  if (!req) {
    return <div className="p-6 text-sm text-muted-foreground">{t("accessRequests.notFound")}</div>;
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate("/admin/requests")}>
        <ArrowLeft className="h-4 w-4 mr-1" /> {t("common.back")}
      </Button>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-xl">{req.full_name}</CardTitle>
              <p className="text-sm text-muted-foreground">{req.email}</p>
            </div>
            <Badge variant={statusVariant[req.status]}>{t(`accessRequests.status_${req.status}`)}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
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
                <div className="text-sm whitespace-pre-wrap bg-muted p-2 rounded">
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
            <div className="flex gap-2 pt-3 border-t">
              <Button
                onClick={() => doApprove()}
                disabled={isApproving || isRejecting}
                className="flex-1"
              >
                <Check className="h-4 w-4 mr-1" />
                {isApproving ? t("accessRequests.approving") : t("accessRequests.approve")}
              </Button>
              <Button
                variant="destructive"
                onClick={() => setRejectOpen(true)}
                disabled={isApproving || isRejecting}
                className="flex-1"
              >
                <X className="h-4 w-4 mr-1" />
                {t("accessRequests.reject")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("accessRequests.rejectTitle")}</DialogTitle>
            <DialogDescription>{t("accessRequests.rejectDescription")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rejectNotes">{t("accessRequests.rejectNotes")}</Label>
            <Textarea
              id="rejectNotes"
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              rows={4}
              placeholder={t("accessRequests.rejectNotesPlaceholder")}
            />
          </div>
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
    </div>
  );
}
