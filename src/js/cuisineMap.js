/** Maps TheMealDB cuisine names to ISO country codes, with name-based fallback. */
import { getCountryCodeByName } from "./countries.js";

export const cuisineMap = Object.freeze({
  American: "US",
  Argentine: "AR",
  Australian: "AU",
  British: "GB",
  Canadian: "CA",
  Chinese: "CN",
  Croatian: "HR",
  Dutch: "NL",
  Egyptian: "EG",
  Filipino: "PH",
  French: "FR",
  Greek: "GR",
  Indian: "IN",
  Irish: "IE",
  Italian: "IT",
  Jamaican: "JM",
  Japanese: "JP",
  Kenyan: "KE",
  Malaysian: "MY",
  Mexican: "MX",
  Moroccan: "MA",
  Polish: "PL",
  Portuguese: "PT",
  Russian: "RU",
  Spanish: "ES",
  Thai: "TH",
  Tunisian: "TN",
  Turkish: "TR",
  Ukrainian: "UA",
  Vietnamese: "VN",
});

/** Resolve a known TheMealDB cuisine area to its mapped country code. */
export function getCountryCodeForCuisine(area) {
  if (typeof area !== "string") {
    return "Unknown";
  }

  const normalizedArea = Object.keys(cuisineMap).find(
    (cuisine) => cuisine.toLowerCase() === area.trim().toLowerCase(),
  );

  return normalizedArea ? cuisineMap[normalizedArea] : "Unknown";
}

/** Resolve an area or country fallback to an ISO code when possible. */
export function getCountryCodeForArea(area, countryFallback = "") {
  const cuisineCode = getCountryCodeForCuisine(area);
  if (cuisineCode !== "Unknown") {
    return cuisineCode;
  }

  const countryCode = getCountryCodeByName(area);
  return countryCode === "Unknown"
    ? getCountryCodeByName(countryFallback)
    : countryCode;
}
