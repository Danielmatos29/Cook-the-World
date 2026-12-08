/** Renders country visit states and progress in the cooking passport. */
import {
  getCountryFlagEmoji,
  getCountryFlagImageUrl,
  getCountryOptions,
} from "./countries.js";
import { getVisitedCountryCodes } from "./passportStore.js";

function createCountryItem(country, visited) {
  const item = document.createElement("li");
  const imageUrl = getCountryFlagImageUrl(country.code);

  item.className = "passport-country";
  item.classList.toggle("is-visited", visited);

  const flag = document.createElement("span");
  flag.className = "passport-country-flag";
  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = `Flag of ${country.name}`;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener(
      "error",
      () => {
        flag.classList.add("passport-country-flag-fallback");
        flag.setAttribute("aria-hidden", "true");
        flag.textContent = getCountryFlagEmoji(country.code);
      },
      { once: true },
    );
    flag.append(image);
  } else {
    flag.classList.add("passport-country-flag-fallback");
    flag.setAttribute("aria-hidden", "true");
    flag.textContent = getCountryFlagEmoji(country.code);
  }

  const name = document.createElement("span");
  name.className = "passport-country-name";
  name.textContent = country.name;

  const visitStatus = document.createElement("span");
  visitStatus.className = "passport-country-status";
  visitStatus.textContent = visited ? "Visited" : "Not visited";
  item.append(flag, name, visitStatus);

  return item;
}

/** Mount the passport grid and its accessible visit/progress status. */
export function mountPassportPage(root) {
  const status = root.querySelector("#passport-status");
  const progressText = root.querySelector("#passport-progress-text");
  const progressBar = root.querySelector("#passport-progress-bar");
  const countryGrid = root.querySelector("#passport-grid");

  if (!status || !progressText || !progressBar || !countryGrid) {
    throw new Error("Passport view elements are missing.");
  }

  const countries = getCountryOptions();
  if (countries.length === 0) {
    status.textContent = "Country data is unavailable in this browser.";
    return () => {};
  }

  progressBar.max = countries.length;
  try {
    const visitedCodes = new Set(getVisitedCountryCodes());
    const visitedCountries = countries.filter((country) =>
      visitedCodes.has(country.code),
    );
    countryGrid.replaceChildren(
      ...countries.map((country) =>
        createCountryItem(country, visitedCodes.has(country.code)),
      ),
    );
    progressBar.value = visitedCountries.length;
    progressText.textContent = `${visitedCountries.length} of ${countries.length} countries visited`;
    progressBar.setAttribute(
      "aria-valuetext",
      `${visitedCountries.length} of ${countries.length} countries visited`,
    );
    status.textContent =
      visitedCountries.length === 0
        ? "View or favorite recipes to start your passport."
        : `${visitedCountries.length} ${
            visitedCountries.length === 1 ? "country" : "countries"
          } added to your passport.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = `Could not load passport progress: ${message}`;
    progressBar.value = 0;
    progressText.textContent = `0 of ${countries.length} countries visited`;
    progressBar.setAttribute(
      "aria-valuetext",
      `0 of ${countries.length} countries visited`,
    );
    countryGrid.replaceChildren(
      ...countries.map((country) => createCountryItem(country, false)),
    );
  }

  return () => {};
}
