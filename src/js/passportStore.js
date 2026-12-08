/** Persists and validates the ISO country codes visited through recipe use. */
import { getCountryCodeForArea } from "./cuisineMap.js";
import { get as getStoredValue, set as setStoredValue } from "./storage.js";

const VISITED_COUNTRIES_KEY = "cook-the-world:passport:visited-countries";
const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;

/** Return unique, validated country codes saved to the cooking passport. */
export function getVisitedCountryCodes() {
  const saved = getStoredValue(VISITED_COUNTRIES_KEY);
  if (saved === null) {
    return [];
  }

  if (
    !Array.isArray(saved) ||
    !saved.every(
      (code) => typeof code === "string" && COUNTRY_CODE_PATTERN.test(code),
    )
  ) {
    throw new Error("Saved passport country data is invalid.");
  }

  return [...new Set(saved)];
}

/** Record a cuisine's country once; return false when it cannot be identified. */
export function recordCountryCooked(area, countryFallback = "") {
  const countryCode = getCountryCodeForArea(area, countryFallback);
  if (countryCode === "Unknown") {
    return false;
  }

  const visited = getVisitedCountryCodes();
  if (visited.includes(countryCode)) {
    return true;
  }

  setStoredValue(VISITED_COUNTRIES_KEY, [...visited, countryCode]);
  return true;
}
