import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getBreeds, createBreed, updateBreed } from "@/services/breeds";
import { invalidateAnimalQueries } from "@/lib/queryInvalidation";
import { getLots, createLot, updateLot, deleteLot } from "@/services/lots";
import { Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/utils/errors";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";

export default function Catalogs() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [breedName, setBreedName] = useState("");
  const [lotName, setLotName] = useState("");
  const [lotNotes, setLotNotes] = useState("");
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{ type: 'breed' | 'lot'; id: string; name: string } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [lotToDelete, setLotToDelete] = useState<{ id: string; name: string } | null>(null);
  const { toast } = useToast();

  const handleDeleteLot = async () => {
    try {
      await deleteLot(lotToDelete!.id);
      toast({ title: t("animals.lotDeleted") });
      qc.invalidateQueries({ queryKey: ["lots"] });
    } catch (err) {
      const status = (err as { status?: number })?.status;
      toast({
        title: t("animals.couldNotDeleteLot"),
        // 409: the lot still has animals; the API says so in English
        description: status === 409 ? t("animals.lotHasAnimals") : getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
      throw err;
    }
  };

  const { data: breeds = [], isLoading: loadingBreeds } = useQuery({
    queryKey: ["breeds", { active: undefined }],
    queryFn: () => getBreeds(),
  });
  const { data: lots = [], isLoading: loadingLots } = useQuery({
    queryKey: ["lots", { active: undefined }],
    queryFn: () => getLots(),
  });

  const createBreedMut = useMutation({
    mutationFn: () => createBreed({ name: breedName }),
    onSuccess: () => {
      setBreedName("");
      qc.invalidateQueries({ queryKey: ["breeds"] });
    },
  });
  const updateBreedMut = useMutation({
    mutationFn: (args: { id: string; body: any }) => updateBreed(args.id, args.body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["breeds"] });
      // The animal rows carry the breed name, not just its id.
      void invalidateAnimalQueries(qc);
    },
  });

  const createLotMut = useMutation({
    mutationFn: () => createLot({ name: lotName, notes: lotNotes || undefined }),
    onSuccess: () => {
      setLotName("");
      setLotNotes("");
      qc.invalidateQueries({ queryKey: ["lots"] });
    },
  });
  const updateLotMut = useMutation({
    mutationFn: (args: { id: string; body: any }) => updateLot(args.id, args.body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lots"] });
      void invalidateAnimalQueries(qc);
    },
  });

  const openRename = (type: 'breed' | 'lot', id: string, name: string) => {
    setRenameTarget({ type, id, name });
    setRenameValue(name);
    setRenameOpen(true);
  };

  const submitRename = async () => {
    if (!renameTarget) return;
    const newName = renameValue.trim();
    if (!newName || newName === renameTarget.name) {
      setRenameOpen(false);
      return;
    }
    if (renameTarget.type === 'breed') {
      await updateBreedMut.mutateAsync({ id: renameTarget.id, body: { name: newName } });
    } else {
      await updateLotMut.mutateAsync({ id: renameTarget.id, body: { name: newName } });
    }
    setRenameOpen(false);
  };

  return (
    <>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Breeds */}
      <Card>
        <CardHeader>
          <CardTitle>{t("animals.breeds")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!breedName.trim()) return;
              createBreedMut.mutate();
            }}
            className="flex gap-2"
          >
            <Input placeholder={t("animals.newBreed")} value={breedName} onChange={(e) => setBreedName(e.target.value)} />
            <Button type="submit" disabled={createBreedMut.isPending || !breedName.trim()}>{t("animals.addBreed")}</Button>
          </form>
          {/* Rows instead of a table: the five columns did not fit a phone */}
          <div className="divide-y divide-border rounded-md border border-border">
            {(breeds as any[]).map((b) => (
              <div key={b.id} className="flex items-center gap-3 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className={`font-medium truncate ${b.active ? "" : "text-muted-foreground line-through"}`}>{b.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {[b.code, b.is_system_default ? t("animals.systemDefault") : null, b.active ? t("common.active") : t("common.inactive")]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  title={t("animals.rename")}
                  aria-label={t("animals.rename")}
                  disabled={b.is_system_default}
                  onClick={() => openRename('breed', b.id, b.name)}
                  className="h-10 w-10 shrink-0"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Switch
                  checked={b.active}
                  onCheckedChange={(v) => updateBreedMut.mutate({ id: b.id, body: { active: v } })}
                  disabled={b.is_system_default}
                  title={b.active ? t("animals.deactivate") : t("animals.activate")}
                  aria-label={b.active ? t("animals.deactivate") : t("animals.activate")}
                  size="sm"
                  className="data-[state=checked]:bg-success shrink-0"
                />
              </div>
            ))}
            {(!breeds || (breeds as any[]).length === 0) && (
              <p className="text-center text-muted-foreground py-4">{t("animals.noBreeds")}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Lots */}
      <Card>
        <CardHeader>
          <CardTitle>{t("animals.lots")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!lotName.trim()) return;
              createLotMut.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <div className="sm:col-span-1">
              <Label>{t("animals.lotName")}</Label>
              <Input placeholder={t("animals.newLot")} value={lotName} onChange={(e) => setLotName(e.target.value)} />
            </div>
            <div className="sm:col-span-1">
              <Label>{t("animals.lotNotes")}</Label>
              <Input placeholder={t("animals.optional")} value={lotNotes} onChange={(e) => setLotNotes(e.target.value)} />
            </div>
            <div className="sm:col-span-1 flex items-end">
              <Button type="submit" className="w-full" disabled={createLotMut.isPending || !lotName.trim()}>{t("animals.addLot")}</Button>
            </div>
          </form>
          <div className="divide-y divide-border rounded-md border border-border">
            {(lots as any[]).map((l) => (
              <div key={l.id} className="flex items-center gap-2 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className={`font-medium truncate ${l.active ? "" : "text-muted-foreground line-through"}`}>{l.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {[l.active ? t("common.active") : t("common.inactive"), l.notes].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  title={t("animals.rename")}
                  aria-label={t("animals.rename")}
                  onClick={() => openRename('lot', l.id, l.name)}
                  className="h-10 w-10 shrink-0"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  title={t("animals.deleteLot")}
                  aria-label={t("animals.deleteLot")}
                  onClick={() => setLotToDelete({ id: l.id, name: l.name })}
                  className="h-10 w-10 shrink-0 text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Switch
                  checked={l.active}
                  onCheckedChange={(v) => updateLotMut.mutate({ id: l.id, body: { active: v } })}
                  title={l.active ? t("animals.deactivate") : t("animals.activate")}
                  aria-label={l.active ? t("animals.deactivate") : t("animals.activate")}
                  size="sm"
                  className="data-[state=checked]:bg-success shrink-0"
                />
              </div>
            ))}
            {(!lots || (lots as any[]).length === 0) && (
              <p className="text-center text-muted-foreground py-4">{t("animals.noLots")}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>

    <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {renameTarget?.type === 'breed' ? t("animals.renameBreed") : t("animals.renameLot")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Label>{t("animals.newName")}</Label>
          <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRenameOpen(false)}>{t("common.cancel")}</Button>
          <Button onClick={submitRename} disabled={!renameValue.trim() || renameValue.trim() === renameTarget?.name}>{t("animals.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <ConfirmDialog
      open={!!lotToDelete}
      onOpenChange={(o) => !o && setLotToDelete(null)}
      title={t("animals.deleteLotTitle")}
      description={lotToDelete ? t("animals.deleteLotDescription", { name: lotToDelete.name }) : undefined}
      onConfirm={handleDeleteLot}
    />
    </>
  );
}
