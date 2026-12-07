const API_BASE_URL = "https://restcountries.com/v3.1/alpha/";
const COUNTRY_FIELDS = "name,flags,capital,region,languages,population";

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

function normalizeCountryName(name) {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function createCountryCodeNames() {
  const countryCodes = new Map();

  if (typeof Intl.DisplayNames !== "function") {
    return countryCodes;
  }

  const displayNames = new Intl.DisplayNames(["en"], { type: "region" });

  for (let first = 65; first <= 90; first += 1) {
    for (let second = 65; second <= 90; second += 1) {
      const code = String.fromCharCode(first, second);
      const name = displayNames.of(code);

      if (name && name.toUpperCase() !== code) {
        countryCodes.set(normalizeCountryName(name), code);
      }
    }
  }

  return countryCodes;
}

const countryCodesByName = createCountryCodeNames();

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

export function getCountryFlagImageUrl(code) {
  if (typeof code !== "string" || !/^[a-z]{2}$/i.test(code)) {
    return null;
  }

  return `https://flagcdn.com/w80/${code.toLowerCase()}.png`;
}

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

export async function fetchCountry(code) {
  if (typeof code !== "string" || !code.trim()) {
    throw new TypeError("Country code must be a non-empty string.");
  }

  const url = new URL(encodeURIComponent(code.trim()), API_BASE_URL);
  url.searchParams.set("fields", COUNTRY_FIELDS);

  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`REST Countries network request failed: ${message}`);
  }

  if (response.status === 404) {
    throw new Error(`Country not found for code "${code}".`);
  }

  if (!response.ok) {
    throw new Error(`REST Countries request failed with HTTP ${response.status}.`);
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`REST Countries returned invalid JSON: ${message}`);
  }

  if (!Array.isArray(data)) {
    const apiError = data?.errors
      ?.map(({ message }) => message)
      .filter(Boolean)
      .join("; ");
    throw new Error(apiError || "REST Countries returned an unexpected response.");
  }

  if (data.length === 0) {
    throw new Error(`Country not found for code "${code}".`);
  }

  return data[0];
}
