import {
  fetchCountry,
  getCountryCodeByName,
  getCountryFlagEmoji,
} from "./countries.js";
import { getCountryCodeForCuisine } from "./cuisineMap.js";

function createField(label, value) {
  const container = document.createElement("div");
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  container.append(term, description);
  return container;
}

export function mountCountryProfile(root, cuisine, countryFallback = "") {
  const panel = root.querySelector("[data-country-profile]");
  if (!panel) {
    throw new Error("Country profile panel is missing.");
  }

  const details = document.createElement("details");
  const heading = document.createElement("summary");
  const content = document.createElement("div");
  const status = document.createElement("p");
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
  flag.className = "country-profile-flag";
  name.className = "country-profile-name";
  fields.className = "country-profile-fields";
  profile.append(flag, name, fields);
  content.append(status, profile);
  details.append(heading, content);
  panel.replaceChildren(details);

  let isMounted = true;

  async function loadProfile() {
    let countryCode = getCountryCodeForCuisine(cuisine);
    if (countryCode === "Unknown") {
      countryCode = getCountryCodeByName(countryFallback || cuisine);
    }

    if (countryCode === "Unknown") {
      status.textContent = `Country profile is unavailable for ${cuisine || "this cuisine"}.`;
      return;
    }

    status.textContent = "Loading country profile...";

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
      profile.hidden = false;
      status.textContent = "";
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      status.textContent = `Country profile could not be loaded: ${message}`;
    }
  }

  loadProfile();

  return () => {
    isMounted = false;
  };
}
