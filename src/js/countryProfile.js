/** Builds the responsive country profile panel from REST Countries data. */
import {
  fetchCountry,
  getCountryCodeByName,
  getCountryFlagEmoji,
} from "./countries.js";
import { getCountryCodeForCuisine } from "./cuisineMap.js";
import { setStatus, showRetryableError } from "./uiStates.js";

function createField(label, value) {
  const container = document.createElement("div");
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  container.append(term, description);
  return container;
}

function createProfileSkeleton() {
  const skeleton = document.createElement("div");
  const flag = document.createElement("span");
  skeleton.className = "country-profile-skeleton";
  skeleton.setAttribute("aria-hidden", "true");
  flag.className = "country-profile-skeleton-flag skeleton-shimmer";
  skeleton.append(flag);

  for (let index = 0; index < 4; index += 1) {
    const field = document.createElement("div");
    const label = document.createElement("span");
    const value = document.createElement("span");
    field.className = "country-profile-skeleton-field";
    label.className = "skeleton-shimmer";
    value.className = "skeleton-shimmer";
    field.append(label, value);
    skeleton.append(field);
  }

  return skeleton;
}

/** Mount the profile for a cuisine and return a guard for pending requests. */
export function mountCountryProfile(root, cuisine, countryFallback = "") {
  const panel = root.querySelector("[data-country-profile]");
  if (!panel) {
    throw new Error("Country profile panel is missing.");
  }

  const details = document.createElement("details");
  const heading = document.createElement("summary");
  const content = document.createElement("div");
  const status = document.createElement("p");
  const skeleton = createProfileSkeleton();
  const profile = document.createElement("div");
  const flag = document.createElement("span");
  const name = document.createElement("h2");
  const fields = document.createElement("dl");

  details.className = "country-profile-details";
  details.open = true;
  heading.textContent = "Country profile";
  content.className = "country-profile-content";
  status.className = "country-profile-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  profile.className = "country-profile-data";
  profile.hidden = true;
  skeleton.hidden = true;
  flag.className = "country-profile-flag";
  name.className = "country-profile-name";
  fields.className = "country-profile-fields";
  profile.append(flag, name, fields);
  content.append(status, skeleton, profile);
  details.append(heading, content);
  panel.replaceChildren(details);

  let isMounted = true;

  async function loadProfile() {
    let countryCode = getCountryCodeForCuisine(cuisine);
    if (countryCode === "Unknown") {
      countryCode = getCountryCodeByName(countryFallback || cuisine);
    }

    if (countryCode === "Unknown") {
      setStatus(
        status,
        `Country profile is unavailable for ${cuisine || "this cuisine"}.`,
      );
      return;
    }

    setStatus(status, "Loading country profile...");
    skeleton.hidden = false;
    profile.hidden = true;

    try {
      const country = await fetchCountry(countryCode);
      if (!isMounted) {
        return;
      }

      const countryName = country.names?.common || countryFallback || cuisine;
      flag.textContent =
        typeof country.flag?.emoji === "string" && country.flag.emoji.trim()
          ? country.flag.emoji
          : getCountryFlagEmoji(countryCode);
      flag.setAttribute("role", "img");
      flag.setAttribute("aria-label", `Flag of ${countryName}`);

      name.textContent = countryName;
      fields.replaceChildren(
        createField(
          "Capital",
          country.capitals
            ?.map((capital) => capital.name)
            .filter(Boolean)
            .join(", ") || "Not available",
        ),
        createField("Region", country.region || "Not available"),
        createField(
          "Languages",
          country.languages
            ?.map((language) => language.name)
            .filter(Boolean)
            .join(", ") || "Not available",
        ),
        createField(
          "Population",
          Number.isFinite(country.population)
            ? new Intl.NumberFormat().format(country.population)
            : "Not available",
        ),
      );
      skeleton.hidden = true;
      profile.hidden = false;
      setStatus(status, "");
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      skeleton.hidden = true;
      showRetryableError(
        status,
        `Country profile could not be loaded: ${message}`,
        loadProfile,
        "Retry loading country profile",
      );
    }
  }

  loadProfile();

  return () => {
    isMounted = false;
  };
}
