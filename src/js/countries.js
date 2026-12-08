/** Country lookup, ISO-code mapping, and flag display helpers. */
import { getOrFetchCached } from "./storage.js";

const API_BASE_URL = "https://api.restcountries.com/countries/v5/";
const COUNTRY_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const COUNTRY_FIELDS =
  "names.common,codes.alpha_2,flag.emoji,capitals,region,languages,population";
const API_KEY = import.meta.env.VITE_RESTCOUNTRIES_API_KEY?.trim() || "";

const countryNameAliases = Object.freeze({
  benin: "BJ",
  "burkina faso": "BF",
  "dr congo": "CD",
  "hong kong": "HK",
  "ivory coast": "CI",
  myanmar: "MM",
  palestine: "PS",
  "republic of the congo": "CG",
  "saint lucia": "LC",
  turkey: "TR",
});
const nonIsoCountryCodes = new Set([
  "AC",
  "AN",
  "BU",
  "CP",
  "CQ",
  "CS",
  "DD",
  "DG",
  "DY",
  "EA",
  "EU",
  "EZ",
  "FX",
  "HV",
  "IC",
  "NH",
  "QO",
  "RH",
  "SU",
  "TA",
  "TP",
  "UK",
  "UN",
  "VD",
  "XA",
  "XB",
  "XK",
  "YD",
  "YU",
  "ZR",
  "ZZ",
]);

function normalizeCountryName(name) {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Build the supported ISO country names and options from the runtime locale. */
function createCountryCodeNames() {
  const countryCodes = new Map();
  const countryOptions = [];

  if (typeof Intl.DisplayNames !== "function") {
    return { countryCodes, countryOptions };
  }

  const displayNames = new Intl.DisplayNames(["en"], { type: "region" });
  const seenCodes = new Set();

  for (let first = 65; first <= 90; first += 1) {
    for (let second = 65; second <= 90; second += 1) {
      const code = String.fromCharCode(first, second);
      const name = displayNames.of(code);

      if (
        name &&
        name.toUpperCase() !== code &&
        !nonIsoCountryCodes.has(code)
      ) {
        countryCodes.set(normalizeCountryName(name), code);
        if (!seenCodes.has(code)) {
          countryOptions.push({ code, name });
          seenCodes.add(code);
        }
      }
    }
  }

  countryOptions.sort((first, second) => first.name.localeCompare(second.name));
  return { countryCodes, countryOptions };
}

const { countryCodes: countryCodesByName, countryOptions } =
  createCountryCodeNames();

/** Return the ISO-country options used to render the cooking passport. */
export function getCountryOptions() {
  return countryOptions;
}

/** Resolve a country name or supported alias to its ISO alpha-2 code. */
export function getCountryCodeByName(name) {
  if (typeof name !== "string" || !name.trim()) {
    return "Unknown";
  }

  const normalizedName = normalizeCountryName(name);
  return (
    countryNameAliases[normalizedName] ??
    countryCodesByName.get(normalizedName) ??
    "Unknown"
  );
}

/** Build a FlagCDN image URL, or null when the country code is invalid. */
export function getCountryFlagImageUrl(code) {
  if (typeof code !== "string" || !/^[a-z]{2}$/i.test(code)) {
    return null;
  }

  return `https://flagcdn.com/w80/${code.toLowerCase()}.png`;
}

/** Convert an ISO alpha-2 code to its regional-indicator emoji. */
export function getCountryFlagEmoji(code) {
  if (typeof code !== "string" || !/^[a-z]{2}$/i.test(code)) {
    return "🏳️";
  }

  return [...code.toUpperCase()]
    .map((letter) =>
      String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65),
    )
    .join("");
}

/** Fetch and cache a REST Countries profile using its ISO alpha-2 code. */
export async function fetchCountry(code) {
  if (typeof code !== "string" || !code.trim()) {
    throw new TypeError("Country code must be a non-empty string.");
  }

  const countryCode = code.trim().toUpperCase();
  return getOrFetchCached(
    `restcountries:country:${countryCode}`,
    COUNTRY_CACHE_TTL_MS,
    async () => {
      if (!API_KEY) {
        throw new Error(
          "Missing VITE_RESTCOUNTRIES_API_KEY. Add a REST Countries API key to .env.",
        );
      }

      const url = new URL(
        `codes.alpha_2/${encodeURIComponent(countryCode)}`,
        API_BASE_URL,
      );
      url.searchParams.set("response_fields", COUNTRY_FIELDS);

      let response;
      try {
        response = await fetch(url, {
          headers: { Authorization: `Bearer ${API_KEY}` },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`REST Countries network request failed: ${message}`);
      }

      if (response.status === 404) {
        throw new Error(`Country not found for code "${countryCode}".`);
      }

      if (!response.ok) {
        throw new Error(
          `REST Countries request failed with HTTP ${response.status}.`,
        );
      }

      let data;
      try {
        data = await response.json();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`REST Countries returned invalid JSON: ${message}`);
      }

      const countries = data?.data?.objects;
      if (!Array.isArray(countries)) {
        const apiError = data?.errors
          ?.map(({ message }) => message)
          .filter(Boolean)
          .join("; ");
        throw new Error(
          apiError || "REST Countries returned an unexpected response.",
        );
      }

      if (countries.length === 0) {
        throw new Error(`Country not found for code "${countryCode}".`);
      }

      return countries[0];
    },
  );
}
