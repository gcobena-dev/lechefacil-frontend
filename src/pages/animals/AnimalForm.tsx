import { getApiErrorMessage } from "@/utils/errors";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { X, Sparkles, Check, Info, FileText, GitBranch } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createAnimal, getAnimal, updateAnimal, getAnimalStatuses, uploadMultiplePhotos, listAnimalPhotos, deleteAnimalPhoto, updateAnimalPhoto, getNextTag, listAnimals, getLabelSuggestions } from "@/services/animals";
import { getAnimalCertificate, createCertificate, updateCertificate } from "@/services/animalCertificates";
import { getBreeds } from "@/services/breeds";
import { getLots } from "@/services/lots";
import { listSires } from "@/services/sireCatalog";
import { useTranslation } from "@/hooks/useTranslation";
import { AnimalPhotoUpload, PhotoFile } from "@/components/animals/AnimalPhotoUpload";
import { TagInput } from "@/components/ui/tag-input";
import { invalidateAnimalQueries } from "@/lib/queryInvalidation";
import { floatingItem } from "@/components/ui/control";
import { cn } from "@/lib/utils";

interface AnimalFormData {
  tag: string;
  name: string;
  breed: string;
  breedId: string;
  breedVariant: string;
  birthDate: string;
  lot: string;
  lotId: string;
  statusId: string;
  notes: string;
  labels: string[];
  // Genealogy
  sex: string;
  damId: string;
  // internal: herd bull · catalog: reproduction catalog · external: free text
  sireType: "internal" | "catalog" | "external";
  sireId: string;
  sireCatalogId: string;
  externalSireCode: string;
  externalSireRegistry: string;
  // Certificate
  registryNumber: string;
  bolusId: string;
  tattooLeft: string;
  tattooRight: string;
  issueDate: string;
  breeder: string;
  owner: string;
  farm: string;
  certificateName: string;
  associationCode: string;
  certNotes: string;
}

export default function AnimalForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isEditing = Boolean(id);

  const [formData, setFormData] = useState<AnimalFormData>({
    tag: "",
    name: "",
    breed: "",
    breedId: "",
    breedVariant: "",
    birthDate: "",
    lot: "",
    lotId: "",
    statusId: "",
    notes: "",
    labels: [],
    // Genealogy
    sex: "",
    damId: "",
    sireType: "external",
    sireId: "",
    sireCatalogId: "",
    externalSireCode: "",
    externalSireRegistry: "",
    // Certificate
    registryNumber: "",
    bolusId: "",
    tattooLeft: "",
    tattooRight: "",
    issueDate: "",
    breeder: "",
    owner: "",
    farm: "",
    certificateName: "",
    associationCode: "",
    certNotes: "",
  });

  const [photos, setPhotos] = useState<PhotoFile[]>([]);
  // Field errors show next to the field after the first save attempt
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [existingPhotos, setExistingPhotos] = useState<any[]>([]);
  const [photosToDelete, setPhotosToDelete] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [labelSuggestions, setLabelSuggestions] = useState<string[]>([]);

  const { data: existing, isLoading: loadingAnimal } = useQuery({
    queryKey: ["animal", id],
    queryFn: () => getAnimal(id as string),
    enabled: isEditing,
  });

  const { data: animalStatuses = [] } = useQuery({
    queryKey: ["animal-statuses"],
    queryFn: () => getAnimalStatuses('es'),
  });

  const { data: breeds = [] } = useQuery({
    queryKey: ["breeds", { active: true }],
    queryFn: () => getBreeds({ active: true }),
  });
  const { data: lots = [] } = useQuery({
    queryKey: ["lots", { active: true }],
    queryFn: () => getLots({ active: true }),
  });

  const { data: existingPhotosData } = useQuery({
    queryKey: ["animal-photos", id],
    queryFn: () => listAnimalPhotos(id as string),
    enabled: isEditing,
  });

  // Fetch all animals for dam/sire selection (max 100 per backend limit)
  const { data: animalsListData } = useQuery({
    queryKey: ["animals-list"],
    queryFn: () => listAnimals({ limit: 100 }),
  });

  // Fetch existing certificate
  const { data: existingCertificate } = useQuery({
    queryKey: ["animal-certificate", id],
    queryFn: () => getAnimalCertificate(id as string),
    enabled: isEditing,
  });

  const { data: siresData } = useQuery({
    queryKey: ["sires", { active_only: true }],
    queryFn: () => listSires({ active_only: true, limit: 500 }),
  });

  const femaleAnimals = animalsListData?.items?.filter((a: any) => a.sex === 'FEMALE') || [];
  const maleAnimals = animalsListData?.items?.filter((a: any) => a.sex === 'MALE') || [];

  useEffect(() => {
    if (existing) {
      setFormData({
        tag: existing.tag ?? "",
        name: existing.name ?? "",
        breed: existing.breed ?? "",
        breedId: (existing as any).breed_id ?? "",
        breedVariant: (existing as any).breed_variant ?? "",
        birthDate: existing.birth_date ? String(existing.birth_date).slice(0, 10) : "",
        lot: existing.lot ?? "",
        lotId: (existing as any).lot_id ?? "",
        statusId: (existing as any).status_id ?? "",
        notes: "",
        labels: existing.labels ?? [],
        // Genealogy
        sex: (existing as any).sex ?? "",
        damId: (existing as any).dam_id ?? "",
        sireType: existing.sire_catalog_id ? "catalog" : existing.sire_id ? "internal" : "external",
        sireId: existing.sire_id ?? "",
        sireCatalogId: existing.sire_catalog_id ?? "",
        externalSireCode: (existing as any).external_sire_code ?? "",
        externalSireRegistry: (existing as any).external_sire_registry ?? "",
        // Certificate - will be loaded separately
        registryNumber: "",
        bolusId: "",
        tattooLeft: "",
        tattooRight: "",
        issueDate: "",
        breeder: "",
        owner: "",
        farm: "",
        certificateName: "",
        associationCode: "",
        certNotes: "",
      });
    }
  }, [existing]);

  useEffect(() => {
    if (existingCertificate) {
      setFormData(prev => ({
        ...prev,
        registryNumber: existingCertificate.registry_number ?? "",
        bolusId: existingCertificate.bolus_id ?? "",
        tattooLeft: existingCertificate.tattoo_left ?? "",
        tattooRight: existingCertificate.tattoo_right ?? "",
        issueDate: existingCertificate.issue_date ? String(existingCertificate.issue_date).slice(0, 10) : "",
        breeder: existingCertificate.breeder ?? "",
        owner: existingCertificate.owner ?? "",
        farm: existingCertificate.farm ?? "",
        certificateName: existingCertificate.certificate_name ?? "",
        associationCode: existingCertificate.association_code ?? "",
        certNotes: existingCertificate.notes ?? "",
      }));
    }
  }, [existingCertificate]);

  useEffect(() => {
    if (existingPhotosData) {
      setExistingPhotos(existingPhotosData);
    }
  }, [existingPhotosData]);

  // Determine if selected breed is Girolando (by code or name); fallback to legacy name
  const isGirolando = useMemo(() => {
    const b = (breeds as any[]).find((x: any) => x.id === formData.breedId);
    if (!b) return (formData.breed ?? '').toLowerCase() === 'girolando';
    const code = (b?.code ?? '').toString().toUpperCase();
    const name = (b?.name ?? '').toString().toLowerCase();
    return code === 'GIROLANDO' || name === 'girolando';
  }, [breeds, formData.breedId, formData.breed]);

  // Clear variant when not Girolando
  useEffect(() => {
    if (!isGirolando && formData.breedVariant) {
      setFormData(prev => ({ ...prev, breedVariant: '' }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when breed type changes, not on every formData update
  }, [isGirolando]);

  const { mutateAsync: doCreate, isPending: creating } = useMutation({
    mutationFn: (payload: any) => createAnimal(payload),
  });
  const { mutateAsync: doUpdate, isPending: updating } = useMutation({
    mutationFn: (payload: { id: string; body: any }) => updateAnimal(payload.id, payload.body),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTriedSubmit(true);
    // Require status selection for both create and edit
    if (!formData.statusId) {
      document.getElementById("status")?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("status")?.focus();
      return;
    }
    try {
      let animalId = id;

      if (isEditing && existing) {
        const body = {
          version: existing.version,
          name: formData.name || null,
          // send IDs when provided; backend resolves legacy names
          breed_id: formData.breedId || null,
          birth_date: formData.birthDate || null,
          lot_id: formData.lotId || null,
          status_id: formData.statusId || null,
          labels: formData.labels,
          // Genealogy
          sex: formData.sex || null,
          dam_id: formData.damId || null,
          sire_id: formData.sireType === "internal" ? (formData.sireId || null) : null,
          sire_catalog_id: formData.sireType === "catalog" ? (formData.sireCatalogId || null) : null,
          external_sire_code: formData.sireType === "external" ? (formData.externalSireCode || null) : null,
          external_sire_registry: formData.sireType === "external" ? (formData.externalSireRegistry || null) : null,
        };
        const updated = await doUpdate({ id: id as string, body });
        // Seed the detail cache with the version the server just assigned.
        // Without it, re-opening this form inside the 5 minute `staleTime`
        // replays the previous `version` and the API answers 409.
        queryClient.setQueryData(["animal", id], updated);
      } else {
        const body = {
          tag: formData.tag,
          name: formData.name || null,
          breed_id: formData.breedId || null,
          birth_date: formData.birthDate || null,
          lot_id: formData.lotId || null,
          status_id: formData.statusId || undefined,
          labels: formData.labels,
          // Genealogy
          sex: formData.sex || null,
          dam_id: formData.damId || null,
          sire_id: formData.sireType === "internal" ? (formData.sireId || null) : null,
          sire_catalog_id: formData.sireType === "catalog" ? (formData.sireCatalogId || null) : null,
          external_sire_code: formData.sireType === "external" ? (formData.externalSireCode || null) : null,
          external_sire_registry: formData.sireType === "external" ? (formData.externalSireRegistry || null) : null,
        };
        const created = await doCreate(body);
        animalId = created.id;
        queryClient.setQueryData(["animal", created.id], created);
      }

      // Handle certificate (save separately if any field has data)
      if (animalId) {
        const hasCertificateData = formData.registryNumber || formData.bolusId || formData.tattooLeft || formData.tattooRight || formData.breeder || formData.owner || formData.farm || formData.issueDate || formData.certificateName || formData.associationCode || formData.notes;

        if (hasCertificateData) {
          const certificatePayload = {
            registry_number: formData.registryNumber || undefined,
            bolus_id: formData.bolusId || undefined,
            tattoo_left: formData.tattooLeft || undefined,
            tattoo_right: formData.tattooRight || undefined,
            issue_date: formData.issueDate || undefined,
            breeder: formData.breeder || undefined,
            owner: formData.owner || undefined,
            farm: formData.farm || undefined,
            certificate_name: formData.certificateName || undefined,
            association_code: formData.associationCode || undefined,
            // The API field is `notes`; sending `certNotes` meant the note was
            // dropped by the schema and never saved.
            notes: formData.certNotes || undefined,
          };

          try {
            if (existingCertificate) {
              await updateCertificate(animalId, {
                version: existingCertificate.version,
                ...certificatePayload,
              });
            } else {
              await createCertificate(animalId, certificatePayload);
            }
          } catch (certError) {
            console.error("Error saving certificate:", certError);
            // Don't fail the whole operation if certificate save fails
          }
        }
      }

      // Handle photos
      if (animalId) {
        setUploadingPhotos(true);

        // Delete marked photos
        for (const photoId of photosToDelete) {
          await deleteAnimalPhoto(animalId, photoId);
        }

        // Upload new photos
        if (photos.length > 0) {
          const files = photos.map(p => p.file);
          await uploadMultiplePhotos(animalId, files);
        }

        setUploadingPhotos(false);
      }

      // Certificates and photos were written straight through the service
      // layer, so nothing else has dropped their cached copies either.
      void invalidateAnimalQueries(queryClient);

      toast({
        title: isEditing ? t('animals.animalUpdatedMsg') : t('animals.animalCreatedMsg'),
        description: `${formData.tag} ${t('animals.savedSuccessfully')}`,
      });
      navigate("/animals");
    } catch (err: any) {
      console.error(err);
      setUploadingPhotos(false);
      // 409 means our `version` was behind the server's. Refetch so the form
      // rebinds to the current record instead of replaying the stale version
      // on every retry.
      if (err?.status === 409) {
        void invalidateAnimalQueries(queryClient);
        toast({
          title: t('animals.saveConflict'),
          description: t('animals.saveConflictDesc'),
          variant: "destructive",
        });
        return;
      }
      toast({ title: t('common.error'), description: getApiErrorMessage(err, t('animals.couldNotSave')), variant: "destructive" });
    }
  };

  const handleDeleteExistingPhoto = (photoId: string) => {
    setPhotosToDelete(prev => [...prev, photoId]);
    setExistingPhotos(prev => prev.filter(p => p.id !== photoId));
  };

  const handleSetPrimaryPhoto = async (photoId: string) => {
    if (!id) return;

    try {
      // Update the clicked photo to be primary
      await updateAnimalPhoto(id, photoId, { is_primary: true });

      // Update local state
      setExistingPhotos(prev => prev.map(p => ({
        ...p,
        is_primary: p.id === photoId
      })));
      // The thumbnail on the list and detail screens comes from the cached
      // photos, not from this component's state.
      void invalidateAnimalQueries(queryClient);

      toast({
        title: t('animals.primaryPhotoUpdated'),
        description: t('animals.primaryPhotoUpdatedDesc'),
      });
    } catch (err) {
      console.error(err);
      toast({
        title: t('common.error'),
        description: t('animals.couldNotUpdatePrimary'),
        variant: "destructive"
      });
    }
  };

  const handleInputChange = (field: keyof AnimalFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleLabelSearch = async (query: string) => {
    try {
      const suggestions = await getLabelSuggestions(query);
      setLabelSuggestions(suggestions);
    } catch (error) {
      console.error('Error fetching label suggestions:', error);
    }
  };

  const { mutateAsync: generateTag, isPending: generatingTag } = useMutation({
    mutationFn: getNextTag,
    onSuccess: (data) => {
      setFormData(prev => ({ ...prev, tag: data.next_tag }));
      toast({
        title: t('animals.tagGenerated'),
        description: t('animals.tagGeneratedDesc').replace('{tag}', data.next_tag),
      });
    },
    onError: () => {
      toast({
        title: t('common.error'),
        description: t('animals.couldNotGenerateTag'),
        variant: "destructive",
      });
    },
  });

  const handleGenerateTag = async () => {
    await generateTag();
  };

  return (
    <Page width="narrow">
      <PageHeader
        back="/animals"
        backLabel={t('common.back')}
        title={isEditing ? t('animals.editAnimal') : t('animals.newAnimal')}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t('animals.animalInformation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Tabs defaultValue="basic" className="w-full">
              <TabsList>
                <TabsTrigger value="basic">
                  <Info />
                  <span>{t('animals.basicInfo')}</span>
                </TabsTrigger>
                <TabsTrigger value="genealogy">
                  <GitBranch />
                  <span>{t('animals.genealogy')}</span>
                </TabsTrigger>
                <TabsTrigger value="certificate">
                  <FileText />
                  <span>{t('animals.certificate')}</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="basic" className="space-y-4 mt-4">
            <FieldGrid>
              <Field label={t('animals.tagNumber')} htmlFor="tag" required>
                <div className="flex gap-2">
                  <Input
                    id="tag"
                    value={formData.tag}
                    onChange={(e) => handleInputChange("tag", e.target.value)}
                    placeholder={t('animals.tagExample')}
                    required
                    disabled={isEditing}
                  />
                  {!isEditing && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleGenerateTag}
                      disabled={generatingTag}
                      className="shrink-0">
                      <Sparkles />
                      {generatingTag ? t('animals.generatingTag') : t('animals.generateTag')}
                    </Button>
                  )}
                </div>
              </Field>
              
              <Field label={t('common.name')} htmlFor="name">
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  placeholder={t('animals.animalName')}
                />
              </Field>
            </FieldGrid>

            <FieldGrid>
              <Field label={t('animals.breed')} htmlFor="breed">
                <Select
                  value={formData.breedId}
                  onValueChange={(value: any) => setFormData(prev => ({ ...prev, breedId: value === '__none__' ? '' : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={formData.breed || t('animals.breedExample')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t("animals.noBreed")}</SelectItem>
                    {breeds.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t('animals.birthDate')} htmlFor="birthDate">
                <DateInput
                  id="birthDate"
                  value={formData.birthDate}
                  onChange={(e) => handleInputChange("birthDate", e.target.value)}
                  onClick={(e) => {
                    // Show the date picker when clicking anywhere on the input
                    const input = e.currentTarget;
                    if (input && typeof input.showPicker === 'function') {
                      try {
                        input.showPicker();
                      } catch (error) {
                        // Fallback for browsers that don't support showPicker
                        input.focus();
                      }
                    }
                  }}
                />
              </Field>
            </FieldGrid>

            {isGirolando && (
              <Field label={t("animals.breedVariant")} htmlFor="breedVariant">
                <Select
                  value={formData.breedVariant || "__none__"}
                  onValueChange={(value: any) => setFormData(prev => ({ ...prev, breedVariant: value === '__none__' ? '' : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("animals.selectVariant")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t("animals.noVariant")}</SelectItem>
                    {['F1', '3/4', '5/8'].map(v => (
                      <SelectItem key={v} value={v}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            <FieldGrid>
              <Field label={t('animals.lot')} htmlFor="lot">
                <Select
                  value={formData.lotId}
                  onValueChange={(value: any) => setFormData(prev => ({ ...prev, lotId: value === '__none__' ? '' : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={formData.lot || t('animals.lotExample')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t("animals.noLot")}</SelectItem>
                    {lots.map((l: any) => (
                      <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field
                label={t('animals.status')}
                htmlFor="status"
                required
                error={triedSubmit && !formData.statusId ? t('animals.statusRequiredDesc') : undefined}
              >
                <Select value={formData.statusId} onValueChange={(value: any) => handleInputChange("statusId", value)}>
                  <SelectTrigger
                    id="status"
                    aria-invalid={triedSubmit && !formData.statusId}
                  >
                    <SelectValue placeholder={t('animals.status')} />
                  </SelectTrigger>
                  <SelectContent>
                    {animalStatuses.map((status) => (
                      <SelectPrimitive.Item
                        key={status.id}
                        value={status.id}
                        className={cn(floatingItem, "items-start pl-8")}
                      >
                        <span className="absolute left-2 top-2.5 flex h-3.5 w-3.5 items-center justify-center">
                          <SelectPrimitive.ItemIndicator>
                            <Check />
                          </SelectPrimitive.ItemIndicator>
                        </span>
                        <div className="flex flex-col">
                          <SelectPrimitive.ItemText>{status.name}</SelectPrimitive.ItemText>
                          {status.description && (
                            <div className="text-xs text-muted-foreground max-w-[260px]">
                              {status.description}
                            </div>
                          )}
                        </div>
                      </SelectPrimitive.Item>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </FieldGrid>

              <Field label={t('animals.labels')} htmlFor="labels">
                <TagInput
                  value={formData.labels}
                  onChange={(labels) => setFormData(prev => ({ ...prev, labels }))}
                  suggestions={labelSuggestions}
                  onSearch={handleLabelSearch}
                placeholder={t('common.addLabels')}
                />
              </Field>

            <div className="rounded-lg border border-info/20 bg-info/10 p-4">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-info mt-0.5" />
                <div>
                  <p className="text-sm text-foreground font-medium mb-1">{t('animals.catalogsConfig')}</p>
                  <div className="text-xs text-muted-foreground">
                    <p>
                      {t('animals.catalogsConfigDescPrefix')}{' '}
                      <Link
                        to="/settings?tab=catalogs"
                        className="underline hover:text-info font-medium"
                      >
                        {t('animals.catalogsConfigLink')}
                      </Link>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <Field label={t('animals.notes')} htmlFor="notes">
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => handleInputChange("notes", e.target.value)}
                placeholder={t('animals.additionalNotes')}
                rows={3}
              />
            </Field>

            <Field label={t('animals.animalPhotos')}>
              {isEditing && existingPhotos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
                  {existingPhotos.map((photo, index) => (
                    <Card key={photo.id} className="relative group overflow-hidden">
                      <div className="aspect-square relative">
                        <img
                          src={photo.url}
                          alt={photo.title || `Foto ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={() => handleSetPrimaryPhoto(photo.id)}
                          className={`absolute top-2 left-2 rounded-full p-1.5 shadow-lg transition-all ${
                            photo.is_primary
                              ? 'bg-white text-black scale-110'
                              : 'bg-foreground/20 text-foreground/70 hover:bg-foreground/30 hover:scale-105'
                          }`}
                          type="button"
                          title={photo.is_primary ? t('animals.primaryPhoto') : t('animals.setPrimary')}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteExistingPhoto(photo.id)}
                          // Always visible: phones have no hover
                          className="absolute top-2 right-2 bg-destructive text-destructive-foreground rounded-full p-1.5 shadow-lg"
                          type="button"
                          aria-label={t('animals.removePhoto')}
                          title={t('animals.removePhoto')}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
              <AnimalPhotoUpload
                photos={photos}
                onPhotosChange={setPhotos}
                maxPhotos={6 - existingPhotos.length}
              />
            </Field>
              </TabsContent>

              <TabsContent value="genealogy" className="space-y-4 mt-4">
                <div className="space-y-4">
                  <Field label={t('animals.gender')}>
                    <RadioGroup
                      value={formData.sex}
                      onValueChange={(value) => handleInputChange("sex", value)}
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="FEMALE" id="female" />
                        <Label htmlFor="female" className="font-normal cursor-pointer">{t('animals.female')}</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="MALE" id="male" />
                        <Label htmlFor="male" className="font-normal cursor-pointer">{t('animals.male')}</Label>
                      </div>
                    </RadioGroup>
                  </Field>

                  <Field label={t('animals.dam')} htmlFor="dam">
                    <Select value={formData.damId || "none"} onValueChange={(value) => handleInputChange("damId", value === "none" ? "" : value)}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('animals.selectDam')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t('common.none')}</SelectItem>
                        {femaleAnimals.map((animal: any) => (
                          <SelectItem key={animal.id}
                            value={animal.id}>{animal.tag} - {animal.name || t('common.none')}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field label={t('animals.sire')}>
                    <RadioGroup
                      value={formData.sireType}
                      onValueChange={(value: any) => handleInputChange("sireType", value)}
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="internal" id="sire-internal" />
                        <Label htmlFor="sire-internal" className="font-normal cursor-pointer">{t('animals.sireInternal')}</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="catalog" id="sire-catalog" />
                        <Label htmlFor="sire-catalog" className="font-normal cursor-pointer">{t('animals.sireCatalog')}</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="external" id="sire-external" />
                        <Label htmlFor="sire-external" className="font-normal cursor-pointer">{t('animals.sireExternal')}</Label>
                      </div>
                    </RadioGroup>
                  </Field>

                  {formData.sireType === "internal" ? (
                    <Field label={t('animals.selectSire')} htmlFor="sire">
                      <Select value={formData.sireId || "none"} onValueChange={(value) => handleInputChange("sireId", value === "none" ? "" : value)}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('animals.selectSire')} />
                        </SelectTrigger>
                        <SelectContent>
                        <SelectItem value="none">{t('common.none')}</SelectItem>
                          {maleAnimals.map((animal: any) => (
                            <SelectItem key={animal.id}
                              value={animal.id}>{animal.tag} - {animal.name || t('animals.noName')}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  ) : formData.sireType === "catalog" ? (
                    <Field label={t('animals.selectSireFromCatalog')} htmlFor="sireCatalog">
                      <Select
                        value={formData.sireCatalogId || "none"}
                        onValueChange={(value) => handleInputChange("sireCatalogId", value === "none" ? "" : value)}
                      >
                        <SelectTrigger id="sireCatalog">
                          <SelectValue placeholder={t('animals.selectSireFromCatalog')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t('common.none')}</SelectItem>
                          {(siresData?.items ?? []).map((sire) => (
                            <SelectItem key={sire.id} value={sire.id}>
                              {sire.short_code ? `${sire.short_code} · ${sire.name}` : sire.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  ) : (
                    <FieldGrid>
                      <Field label={t('animals.sireCode')} htmlFor="externalSireCode">
                        <Input
                          id="externalSireCode"
                          value={formData.externalSireCode}
                          onChange={(e) => handleInputChange("externalSireCode", e.target.value)}
                          placeholder={t('animals.sireCodeExample')}
                        />
                      </Field>
                      <Field label={t('animals.registry')} htmlFor="externalSireRegistry">
                        <Input
                          id="externalSireRegistry"
                          value={formData.externalSireRegistry}
                          onChange={(e) => handleInputChange("externalSireRegistry", e.target.value)}
                          placeholder={t('animals.registryExample')}
                        />
                      </Field>
                    </FieldGrid>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="certificate" className="space-y-4 mt-4">
                <FieldGrid>
                  <Field label={t('animals.certificateName')} htmlFor="certificateName">
                    <Input
                      id="certificateName"
                      value={formData.certificateName}
                      onChange={(e) => handleInputChange("certificateName", e.target.value)}
                      placeholder={t('animals.certificateNameExample')}
                    />
                  </Field>

                  <Field label={t('animals.associationCode')} htmlFor="associationCode">
                    <Input                      
                      id="associationCode"
                      value={formData.associationCode}
                      onChange={(e) => handleInputChange("associationCode", e.target.value)}
                      placeholder={t('animals.associationCodeExample')}
                    />
                  </Field>

                  <Field label={t('animals.registryNumber')} htmlFor="registryNumber">
                    <Input
                      id="registryNumber"
                      value={formData.registryNumber}
                      onChange={(e) => handleInputChange("registryNumber", e.target.value)}
                      placeholder={t('animals.registryNumberExample')}
                    />
                  </Field>

                  <Field label={t('animals.bolusId')} htmlFor="bolusId">
                    <Input
                      id="bolusId"
                      value={formData.bolusId}
                      onChange={(e) => handleInputChange("bolusId", e.target.value)}
                      placeholder={t('animals.bolusIdExample')}
                    />
                  </Field>

                  <Field label={t('animals.tattooLeft')} htmlFor="tattooLeft">
                    <Input
                      id="tattooLeft"
                      value={formData.tattooLeft}
                      onChange={(e) => handleInputChange("tattooLeft", e.target.value)}
                      placeholder={t('animals.tattooExample')}
                    />
                  </Field>

                  <Field label={t('animals.tattooRight')} htmlFor="tattooRight">
                    <Input
                      id="tattooRight"
                      value={formData.tattooRight}
                      onChange={(e) => handleInputChange("tattooRight", e.target.value)}
                      placeholder={t('animals.tattooExample')}
                    />
                  </Field>

                  <Field label={t('animals.issueDate')} htmlFor="issueDate">
                    <DateInput
                      id="issueDate"
                      value={formData.issueDate}
                      onChange={(e) => handleInputChange("issueDate", e.target.value)}
                    />
                  </Field>

                  <Field label={t('animals.breeder')} htmlFor="breeder">
                    <Input
                      id="breeder"
                      value={formData.breeder}
                      onChange={(e) => handleInputChange("breeder", e.target.value)}
                      placeholder={t('animals.breederNamePlaceholder')}
                    />
                  </Field>

                  <Field label={t('animals.owner')} htmlFor="owner">
                    <Input
                      id="owner"
                      value={formData.owner}
                      onChange={(e) => handleInputChange("owner", e.target.value)}
                      placeholder={t('animals.ownerNamePlaceholder')}
                    />
                  </Field>

                  <Field label={t('animals.farm')} htmlFor="farm">
                    <Input
                      id="farm"
                      value={formData.farm}
                      onChange={(e) => handleInputChange("farm", e.target.value)}
                      placeholder={t('animals.farmNamePlaceholder')}
                    />
                  </Field>

                  <Field label={t('animals.certificateNotes')} htmlFor="certNotes" className="sm:col-span-2">
                    <Textarea
                      id="certNotes"
                      value={formData.certNotes}
                      onChange={(e) => handleInputChange("certNotes", e.target.value)}
                      placeholder={t('animals.certificateNotesPlaceholder')}
                      rows={3}
                    />
                  </Field>
                </FieldGrid>
              </TabsContent>
            </Tabs>

            <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => navigate("/animals")}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={creating || updating || uploadingPhotos || (isEditing && loadingAnimal)}>
                {uploadingPhotos ? t('animals.uploadingPhotos') : isEditing ? (updating ? t('animals.updating') : t('animals.updateAnimal')) : (creating ? t('animals.creating') : t('animals.createAnimal'))}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </Page>
  );
}
