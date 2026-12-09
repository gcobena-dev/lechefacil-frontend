import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { getBreeds, createBreed, updateBreed } from "@/services/breeds";
import { invalidateAnimalQueries } from "@/lib/queryInvalidation";
import { getLots, createLot, updateLot, deleteLot } from "@/services/lots";
import { Dna, Layers3, Pencil, Trash2 } from "lucide-react";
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

  // The farm's own breeds first; the system ones (fixed) after, collapsed
  const BREED_ROWS = 6;
  const [allBreeds, setAllBreeds] = useState(false);
  const sortedBreeds = [...(breeds as any[])].sort(
    (a, b) => Number(a.is_system_default) - Number(b.is_system_default),
  );
  const visibleBreeds = allBreeds ? sortedBreeds : sortedBreeds.slice(0, BREED_ROWS);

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
    <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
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
            className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end"
          >
            <Field label={t("animals.lotName")} htmlFor="lot-name">
              <Input id="lot-name" placeholder={t("animals.newLot")} value={lotName} onChange={(e) => setLotName(e.target.value)} />
            </Field>
            <Field label={t("animals.lotNotes")} htmlFor="lot-notes">
              <Input id="lot-notes" placeholder={t("animals.optional")} value={lotNotes} onChange={(e) => setLotNotes(e.target.value)} />
            </Field>
            <Button type="submit" className="w-full" disabled={createLotMut.isPending || !lotName.trim()}>{t("animals.addLot")}</Button>
          </form>
          <div className="divide-y rounded-lg border">
            {(lots as any[]).map((l) => (
              <div key={l.id} className="flex items-center gap-2 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className={`font-medium truncate ${l.active ? "" : "text-muted-foreground line-through"}`}>{l.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {[l.active ? null : t("common.inactive"), l.notes].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  title={t("animals.rename")}
                  aria-label={t("animals.rename")}
                  onClick={() => openRename('lot', l.id, l.name)}
                  className="shrink-0"
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  title={t("animals.deleteLot")}
                  aria-label={t("animals.deleteLot")}
                  onClick={() => setLotToDelete({ id: l.id, name: l.name })}
                  className="shrink-0 text-destructive hover:text-destructive"
                >
                  <Trash2 />
                </Button>
                <Switch
                  checked={l.active}
                  onCheckedChange={(v) => updateLotMut.mutate({ id: l.id, body: { active: v } })}
                  title={l.active ? t("animals.deactivate") : t("animals.activate")}
                  aria-label={l.active ? t("animals.deactivate") : t("animals.activate")}
                  size="sm"
                  className="shrink-0"
                />
              </div>
            ))}
            {(!lots || (lots as any[]).length === 0) && (
              <EmptyState size="sm" icon={Layers3} title={t("animals.noLots")} />
            )}
          </div>
        </CardContent>
      </Card>
      {/* Breeds */}
      <Card>
        <CardHeader>
          <CardTitle>{t("animals.breeds")}</CardTitle>
          <CardDescription>{t("settings.catalogs.breedsHint")}</CardDescription>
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
            <Input placeholder={t("animals.newBreed")} aria-label={t("animals.newBreed")} value={breedName} onChange={(e) => setBreedName(e.target.value)} />
            <Button type="submit" disabled={createBreedMut.isPending || !breedName.trim()}>{t("animals.addBreed")}</Button>
          </form>
          {/* Rows instead of a table: the five columns did not fit a phone */}
          <div className="divide-y rounded-lg border">
            {visibleBreeds.map((b) => (
              <div key={b.id} className="flex items-center gap-3 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className={`font-medium truncate ${b.active ? "" : "text-muted-foreground line-through"}`}>{b.name}</p>
                  {!b.active && <p className="text-xs text-muted-foreground">{t("common.inactive")}</p>}
                </div>
                {b.is_system_default ? (
                  <span className="shrink-0 text-xs text-muted-foreground">{t("animals.systemDefault")}</span>
                ) : (
                <>
                <Button
                  size="icon"
                  variant="ghost"
                  title={t("animals.rename")}
                  aria-label={t("animals.rename")}
                  disabled={b.is_system_default}
                  onClick={() => openRename('breed', b.id, b.name)}
                  className="shrink-0"
                >
                  <Pencil />
                </Button>
                <Switch
                  checked={b.active}
                  onCheckedChange={(v) => updateBreedMut.mutate({ id: b.id, body: { active: v } })}
                  disabled={b.is_system_default}
                  title={b.active ? t("animals.deactivate") : t("animals.activate")}
                  aria-label={b.active ? t("animals.deactivate") : t("animals.activate")}
                  size="sm"
                  className="shrink-0"
                />
                </>
                )}
              </div>
            ))}
            {(!breeds || (breeds as any[]).length === 0) && (
              <EmptyState size="sm" icon={Dna} title={t("animals.noBreeds")} />
            )}
          </div>
          {sortedBreeds.length > BREED_ROWS && (
            <Button variant="ghost" size="sm" className="w-full" onClick={() => setAllBreeds((v) => !v)}>
              {allBreeds ? t("settings.catalogs.showLess") : t("settings.catalogs.showAllBreeds", { count: sortedBreeds.length })}
            </Button>
          )}
        </CardContent>
      </Card>

    </div>

    <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {renameTarget?.type === 'breed' ? t("animals.renameBreed") : t("animals.renameLot")}
          </DialogTitle>
        </DialogHeader>
        <Field label={t("animals.newName")} htmlFor="rename-value">
          <Input id="rename-value" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
        </Field>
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
