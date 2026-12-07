import {
  getCountryCodeByName,
  getCountryFlagEmoji,
  getCountryFlagImageUrl,
} from "./countries.js";
import { getCountryCodeForCuisine } from "./cuisineMap.js";
import { fetchCuisines } from "./mealdb.js";

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export function mountHomePage(root) {
  const searchInput = root.querySelector("#cuisine-search");
  const cuisineStatus = root.querySelector("#cuisine-status");
  const countryGrid = root.querySelector("#country-grid");

  if (!searchInput || !cuisineStatus || !countryGrid) {
    throw new Error("Home cuisine grid elements are missing.");
  }

  let cuisines = [];
  let isMounted = true;

  function handleFlagError(event) {
    const image = event.target;
    if (!image?.classList?.contains("country-card-flag")) {
      return;
    }

    const fallback = document.createElement("span");
    fallback.className = "country-card-flag country-card-flag-fallback";
    fallback.setAttribute("role", "img");
    fallback.setAttribute("aria-label", image.alt);
    fallback.textContent = getCountryFlagEmoji(image.dataset.countryCode);
    image.replaceWith(fallback);
  }

  function renderCountries() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const filteredCuisines = cuisines.filter((cuisine) => {
      const countryName = cuisine.strCountry || "";
      return `${cuisine.strArea} ${countryName}`
        .toLocaleLowerCase()
        .includes(query);
    });

    cuisineStatus.textContent = query
      ? `Showing ${filteredCuisines.length} of ${cuisines.length} cuisines.`
      : `${cuisines.length} cuisines available.`;

    if (filteredCuisines.length === 0) {
      countryGrid.innerHTML = "<p>No cuisines match that name.</p>";
      return;
    }

    countryGrid.innerHTML = filteredCuisines
      .map((cuisine) => {
        const area = cuisine.strArea.trim();
        const countryName = cuisine.strCountry || "Unknown";
        const codeFromCountryName = getCountryCodeByName(countryName);
        const countryCode =
          codeFromCountryName !== "Unknown"
            ? codeFromCountryName
            : getCountryCodeForCuisine(area);
        const flagImageUrl = getCountryFlagImageUrl(countryCode);
        const flagLabel =
          countryCode === "Unknown" ? "Flag unavailable" : `Flag of ${countryName}`;
        const countryQuery =
          countryName === "Unknown"
            ? ""
            : `?country=${encodeURIComponent(countryName)}`;

        return `
          <a class="country-card" href="#/cuisine/${encodeURIComponent(area)}${countryQuery}">
            ${
              flagImageUrl
                ? `<img class="country-card-flag" src="${flagImageUrl}" alt="${escapeHTML(flagLabel)}" data-country-code="${countryCode}" loading="lazy" decoding="async" />`
                : `<span class="country-card-flag country-card-flag-fallback" role="img" aria-label="${escapeHTML(flagLabel)}">${getCountryFlagEmoji(countryCode)}</span>`
            }
            <span class="country-card-names">
              <span class="country-card-cuisine">${escapeHTML(area)}</span>
              <span class="country-card-country">${escapeHTML(countryName)}</span>
            </span>
            <span class="country-card-arrow" aria-hidden="true">&rarr;</span>
          </a>
        `;
      })
      .join("");
  }

  async function loadCuisines() {
    cuisineStatus.textContent = "Loading cuisines...";
    countryGrid.replaceChildren();

    try {
      const result = await fetchCuisines();

      if (!Array.isArray(result)) {
        throw new Error("The MealDB cuisine list was empty or invalid.");
      }

      if (!isMounted) {
        return;
      }

      cuisines = result.filter(
        (cuisine) =>
          cuisine && typeof cuisine.strArea === "string" && cuisine.strArea.trim(),
      );
      renderCountries();
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      cuisineStatus.textContent = `Could not load cuisines: ${message}`;
    }
  }

  searchInput.addEventListener("input", renderCountries);
  countryGrid.addEventListener("error", handleFlagError, true);
  loadCuisines();

  return () => {
    isMounted = false;
    searchInput.removeEventListener("input", renderCountries);
    countryGrid.removeEventListener("error", handleFlagError, true);
  };
}
