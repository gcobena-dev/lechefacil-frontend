export type MilkUnit = "L" | "KG" | "LB";

/** Convert a weighed or measured amount of milk to liters. */
export const convertToLiters = (
  value: number,
  unit: MilkUnit,
  density: number = 1.03
): number => {
  switch (unit) {
    case "L":
      return value;
    case "KG":
      return value / density;
    case "LB":
      return (value * 0.45359237) / density;
    default:
      return value;
  }
};
