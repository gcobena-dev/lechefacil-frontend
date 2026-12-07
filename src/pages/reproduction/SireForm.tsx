import { getApiErrorMessage } from "@/utils/errors";
import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { useSire, useCreateSire, useUpdateSire, useHerdBullCandidates } from "@/hooks/useReproduction";
import { useQuery } from "@tanstack/react-query";
import { getAnimal } from "@/services/animals";
import { getBreeds } from "@/services/breeds";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field, FieldGrid } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";

export default function SireForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const isEditing = !!id;

  const { data: existingSire } = useSire(id);
  const createMutation = useCreateSire();
  const updateMutation = useUpdateSire();

  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [registryCode, setRegistryCode] = useState("");
  const [registryName, setRegistryName] = useState("");
  const [geneticNotes, setGeneticNotes] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [animalId, setAnimalId] = useState("");
  const [breedId, setBreedId] = useState("");
  const { data: breeds = [] } = useQuery({
    queryKey: ["breeds", { active: true }],
    queryFn: () => getBreeds({ active: true }),
    staleTime: 5 * 60 * 1000,
  });

  // Herd males not in the catalog yet, plus the one this sire already points at
  const { data: candidates = [] } = useHerdBullCandidates();
  const { data: linkedAnimal } = useQuery({
    queryKey: ["animal", existingSire?.animal_id],
    queryFn: () => getAnimal(existingSire!.animal_id as string),
    enabled: !!existingSire?.animal_id,
  });
  const herdOptions = [
    ...(linkedAnimal ? [{ id: linkedAnimal.id, tag: linkedAnimal.tag, name: linkedAnimal.name }] : []),
    ...candidates,
  ];

  const handleAnimalChange = (value: string) => {
    const id = value === "none" ? "" : value;
    setAnimalId(id);
    // A new sire picked from the herd takes the animal's name and tag
    const animal = herdOptions.find((a) => a.id === id);
    if (animal && !isEditing) {
      if (!name.trim()) setName(animal.name || animal.tag);
      if (!shortCode.trim()) setShortCode(animal.tag);
    }
    // ...and its breed, when the sire has none yet
    const animalBreed = (animal as { breed?: string | null } | undefined)?.breed;
    const match = animalBreed && breeds.find((b) => b.name.toLowerCase() === animalBreed.toLowerCase());
    if (match && !breedId) setBreedId(match.id);
  };

  useEffect(() => {
    if (existingSire) {
      setName(existingSire.name);
      setShortCode(existingSire.short_code || "");
      setRegistryCode(existingSire.registry_code || "");
      setRegistryName(existingSire.registry_name || "");
      setGeneticNotes(existingSire.genetic_notes || "");
      setIsActive(existingSire.is_active);
      setAnimalId(existingSire.animal_id || "");
      setBreedId(existingSire.breed_id || "");
    }
  }, [existingSire]);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    try {
      if (isEditing && id) {
        await updateMutation.mutateAsync({
          id,
          payload: {
            name: name.trim(),
            short_code: shortCode.trim() || null,
            registry_code: registryCode.trim() || null,
            registry_name: registryName.trim() || null,
            genetic_notes: geneticNotes.trim() || null,
            is_active: isActive,
            animal_id: animalId || null,
            breed_id: breedId || null,
          },
        });
        toast({ title: t("reproduction.sireUpdated") });
      } else {
        await createMutation.mutateAsync({
          name: name.trim(),
          short_code: shortCode.trim() || null,
          registry_code: registryCode.trim() || null,
          registry_name: registryName.trim() || null,
          genetic_notes: geneticNotes.trim() || null,
          animal_id: animalId || null,
          breed_id: breedId || null,
        });
        toast({ title: t("reproduction.sireCreated") });
      }
      navigate("/reproduction/sires");
    } catch (e) {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(e, t("common.errorOccurred")),
        variant: "destructive",
      });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Page width="narrow">
      <PageHeader
        title={isEditing ? t("reproduction.editSire") : t("reproduction.newSire")}
        back
        backLabel={t("common.back")}
      />

      <Card>
        <CardContent className="space-y-4 pt-[var(--card-p)]">
          <Field label={t("reproduction.herdAnimal")} htmlFor="sire-herd-animal" hint={t("reproduction.herdAnimalHint")}>
            <Select value={animalId || "none"} onValueChange={handleAnimalChange}>
              <SelectTrigger id="sire-herd-animal">
                <SelectValue placeholder={t("reproduction.noHerdAnimal")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("reproduction.noHerdAnimal")}</SelectItem>
                {herdOptions.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    #{a.tag}{a.name ? ` · ${a.name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <FieldGrid>
            <Field label={t("reproduction.sireName")} htmlFor="sire-name" required>
              <Input
                id="sire-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("reproduction.sireNamePlaceholder")}
                autoFocus
              />
            </Field>

            <Field label={t("reproduction.sireBreed")} htmlFor="sire-breed">
              <Select value={breedId || "none"} onValueChange={(v) => setBreedId(v === "none" ? "" : v)}>
                <SelectTrigger id="sire-breed" aria-label={t("reproduction.sireBreed")}>
                  <SelectValue placeholder={t("reproduction.noBreed")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("reproduction.noBreed")}</SelectItem>
                  {breeds.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label={t("reproduction.shortCode")} htmlFor="sire-short-code">
              <Input
                id="sire-short-code"
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
                placeholder={t("reproduction.shortCodePlaceholder")}
              />
            </Field>
            <Field label={t("reproduction.registryCode")} htmlFor="sire-registry-code">
              <Input
                id="sire-registry-code"
                value={registryCode}
                onChange={(e) => setRegistryCode(e.target.value)}
                placeholder={t("reproduction.registryCodePlaceholder")}
              />
            </Field>
          </FieldGrid>

          <Field label={t("reproduction.registryName")} htmlFor="sire-registry-name">
            <Input
              id="sire-registry-name"
              value={registryName}
              onChange={(e) => setRegistryName(e.target.value)}
              placeholder={t("reproduction.registryNamePlaceholder")}
            />
          </Field>

          <Field label={t("reproduction.geneticNotes")} htmlFor="sire-genetic-notes">
            <Textarea
              id="sire-genetic-notes"
              value={geneticNotes}
              onChange={(e) => setGeneticNotes(e.target.value)}
              placeholder={t("reproduction.geneticNotesPlaceholder")}
              rows={3}
            />
          </Field>

          {isEditing && (
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="sire-active">{t("reproduction.active")}</Label>
              <Switch id="sire-active" checked={isActive} onCheckedChange={setIsActive} />
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => navigate(-1)}>
              {t("reproduction.cancel")}
            </Button>
            <Button onClick={handleSubmit} disabled={!name.trim() || isPending}>
              {isPending ? t("reproduction.saving") : t("reproduction.save")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </Page>
  );
}
