import { EMPTY_QUALITY, type QualityResultsValue } from "@/components/milk/QualityResultsFields";
import { useState, useEffect } from "react";
import { getPref, setPref } from "@/utils/prefs";
import {
  getTodayLocalDateString,
  getLocalDateTimeInputValue,
} from "@/utils/dateUtils";

export interface MilkCollectionFormData {
  date: string;
  shift: string;
  animalId: string;
  inputValue: string;
  inputUnit: string;
  density: string;
  buyerId: string;
  notes: string;
}

export interface DeliveryFormData {
  dateTime: string;
  volumeL: string;
  buyerId: string;
  notes: string;
  /** Optional lab results of the load. */
  quality: QualityResultsValue;
}

const SHIFT_PREF = "prefs:milk:lastShift";
/** A shift picked by hand is kept this long, enough to finish one milking. */
const SHIFT_MEMORY_MS = 4 * 60 * 60 * 1000;

/**
 * Shift to start with: the one chosen last if it was chosen recently (someone
 * typing the evening milking at 11:50 keeps "Tarde" after a reload), otherwise
 * the one the clock suggests — before noon "Mañana", after it "Tarde".
 */
export function initialShift(now: Date = new Date()): "AM" | "PM" {
  const saved = getPref<{ shift: "AM" | "PM"; at: number } | null>(SHIFT_PREF, null, { session: false });
  if (saved && now.getTime() - saved.at < SHIFT_MEMORY_MS) return saved.shift;
  return now.getHours() < 12 ? "AM" : "PM";
}

export function rememberShift(shift: string) {
  if (shift === "AM" || shift === "PM") {
    setPref(SHIFT_PREF, { shift, at: Date.now() }, { session: false });
  }
}

export function useMilkCollectionForm(
  billing?: any,
  /** From the URL (e.g. "Registrar ordeño de la tarde" on Hoy). */
  preset?: { shift?: string | null; date?: string | null }
) {
  const [formData, setFormData] = useState<MilkCollectionFormData>(() => ({
    date:
      preset?.date && /^\d{4}-\d{2}-\d{2}$/.test(preset.date) && preset.date <= getTodayLocalDateString()
        ? preset.date
        : getTodayLocalDateString(),
    shift: preset?.shift === "AM" || preset?.shift === "PM" ? preset.shift : initialShift(),
    animalId: "",
    inputValue: "",
    inputUnit: "L",
    density: "1.03",
    buyerId: "",
    notes: "",
  }));

  const [deliveryFormData, setDeliveryFormData] = useState<DeliveryFormData>({
    dateTime: getLocalDateTimeInputValue(),
    volumeL: "",
    buyerId: "",
    notes: "",
    quality: EMPTY_QUALITY,
  });

  const [isBulkMode, setIsBulkMode] = useState(true);
  const [selectedAnimals, setSelectedAnimals] = useState<string[]>([]);
  const [animalQuantities, setAnimalQuantities] = useState<
    Record<string, string>
  >({});

  // Set defaults from billing settings
  useEffect(() => {
    if (billing) {
      setFormData((prev) => ({
        ...prev,
        inputUnit:
          billing.default_production_input_unit?.toUpperCase?.() === "KG" ||
          billing.default_production_input_unit?.toUpperCase?.() === "LB"
            ? billing.default_production_input_unit.toUpperCase()
            : "L",
        density: billing.default_density
          ? String(billing.default_density)
          : prev.density,
        buyerId: billing.default_buyer_id ?? "",
      }));

      setDeliveryFormData((prev) => ({
        ...prev,
        buyerId: billing.default_buyer_id ?? "",
      }));
    }
  }, [billing]);

  const toggleAnimalSelection = (animalId: string) => {
    setSelectedAnimals((prev) => {
      const newSelection = prev.includes(animalId)
        ? prev.filter((id) => id !== animalId)
        : [...prev, animalId];

      if (prev.includes(animalId)) {
        setAnimalQuantities((prevQuantities) => {
          const newQuantities = { ...prevQuantities };
          delete newQuantities[animalId];
          return newQuantities;
        });
      }

      return newSelection;
    });
  };

  const updateAnimalQuantity = (animalId: string, quantity: string) => {
    setAnimalQuantities((prev) => ({
      ...prev,
      [animalId]: quantity,
    }));
  };

  const resetDeliveryForm = () => {
    setDeliveryFormData({
      dateTime: getLocalDateTimeInputValue(),
      volumeL: "",
      buyerId: billing?.default_buyer_id ?? "",
      notes: "",
      quality: EMPTY_QUALITY,
    });
  };

  const resetProductionForm = () => {
    setFormData((prev) => ({
      ...prev,
      animalId: "",
      inputValue: "",
      notes: "",
    }));
    setAnimalQuantities({});
  };

  return {
    formData,
    setFormData,
    deliveryFormData,
    setDeliveryFormData,
    isBulkMode,
    setIsBulkMode,
    selectedAnimals,
    setSelectedAnimals,
    animalQuantities,
    setAnimalQuantities,
    toggleAnimalSelection,
    updateAnimalQuantity,
    resetDeliveryForm,
    resetProductionForm,
  };
}
