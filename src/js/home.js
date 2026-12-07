import {
  getCountryCodeByName,
  getCountryFlagEmoji,
  getCountryFlagImageUrl,
} from "./countries.js";
import { getCountryCodeForCuisine } from "./cuisineMap.js";
import { fetchCuisines, fetchRandom } from "./mealdb.js";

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

function getHomePageUrl(page, searchTerm) {
  const query = new URLSearchParams({ page: String(page) });
  if (searchTerm) {
    query.set("search", searchTerm);
  }

  return `#/home?${query.toString()}`;
}

async function fetchPaginationPerPage() {
  let response;
  try {
    response = await fetch("/json/pagination.json");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Pagination config network request failed: ${message}`);
  }

  if (!response.ok) {
    throw new Error(
      `Pagination config request failed with HTTP ${response.status}.`,
    );
  }

  let config;
  try {
    config = await response.json();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Pagination config returned invalid JSON: ${message}`);
  }

  if (!Number.isInteger(config?.PerPage) || config.PerPage < 1) {
    throw new Error(
      "Pagination config must define PerPage as a positive integer.",
    );
  }

  return config.PerPage;
}

export function mountHomePage(root, initialPage = 1, initialSearch = "") {
  const searchInput = root.querySelector("#cuisine-search");
  const cuisineStatus = root.querySelector("#cuisine-status");
  const countryGrid = root.querySelector("#country-grid");
  const pagination = root.querySelector("#cuisine-pagination");
  const pageStatus = root.querySelector("#cuisine-page-status");
  const previousLink = root.querySelector("#cuisine-previous-page");
  const nextLink = root.querySelector("#cuisine-next-page");
  const lastLink = root.querySelector("#cuisine-last-page");
  const surpriseButton = root.querySelector("#surprise-anywhere");
  const surpriseStatus = root.querySelector("#surprise-anywhere-status");

  if (
    !searchInput ||
    !cuisineStatus ||
    !countryGrid ||
    !pagination ||
    !pageStatus ||
    !previousLink ||
    !nextLink ||
    !lastLink ||
    !surpriseButton ||
    !surpriseStatus
  ) {
    throw new Error("Home cuisine grid elements are missing.");
  }

  let pageSize;
  let cuisines = [];
  const parsedPage = Number(initialPage);
  let currentPage =
    Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  let isMounted = true;
  searchInput.value = initialSearch;

  function setPageLink(link, url) {
    link.href = url || "#/home";
    link.setAttribute("aria-disabled", String(!url));
    link.tabIndex = url ? 0 : -1;
    link.classList.toggle("is-disabled", !url);
  }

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
    const searchTerm = searchInput.value.trim();
    const query = searchTerm.toLocaleLowerCase();
    const filteredCuisines = cuisines.filter((cuisine) => {
      const countryName = cuisine.strCountry || "";
      return `${cuisine.strArea} ${countryName}`
        .toLocaleLowerCase()
        .includes(query);
    });
    const pageCount = Math.ceil(filteredCuisines.length / pageSize);

    if (filteredCuisines.length === 0) {
      cuisineStatus.textContent = query
        ? `No matches. ${cuisines.length} cuisines available.`
        : "No cuisines available.";
      countryGrid.innerHTML = query
        ? "<p>No cuisines match that name.</p>"
        : "<p>No cuisines available.</p>";
      pagination.hidden = true;
      return;
    }

    currentPage = Math.max(1, Math.min(currentPage, pageCount));
    const pageData = {
      Count: filteredCuisines.length,
      Page: currentPage,
      PerPage: pageSize,
      NextPageUrl:
        currentPage < pageCount
          ? getHomePageUrl(currentPage + 1, searchTerm)
          : null,
      LastPageUrl:
        pageCount > 1 ? getHomePageUrl(pageCount, searchTerm) : null,
      Result: filteredCuisines.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      ),
    };
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageData.Result.length;
    const countLabel = query
      ? `${pageData.Count} matching cuisines`
      : `${pageData.Count} cuisines`;

    cuisineStatus.textContent = `Showing ${startIndex + 1}-${endIndex} of ${countLabel}.`;
    pagination.hidden = pageCount <= 1;
    pageStatus.textContent = `Page ${pageData.Page} of ${pageCount}`;
    setPageLink(
      previousLink,
      pageData.Page > 1
        ? getHomePageUrl(pageData.Page - 1, searchTerm)
        : null,
    );
    setPageLink(nextLink, pageData.NextPageUrl);
    lastLink.hidden =
      !pageData.LastPageUrl || pageData.Page === pageCount;
    setPageLink(lastLink, pageData.LastPageUrl);

    countryGrid.innerHTML = pageData.Result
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

  function handleSearchInput() {
    currentPage = 1;
    window.history.replaceState(
      null,
      "",
      getHomePageUrl(currentPage, searchInput.value.trim()),
    );
    renderCountries();
  }

  async function handleSurpriseClick() {
    surpriseButton.disabled = true;
    surpriseStatus.textContent = "Finding a random dish...";

    try {
      const meal = await fetchRandom();
      if (!isMounted) {
        return;
      }

      if (!meal || typeof meal.idMeal !== "string" || !meal.idMeal) {
        throw new Error("The MealDB random dish was empty or invalid.");
      }

      window.location.hash = `#/recipe/${encodeURIComponent(meal.idMeal)}`;
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      surpriseStatus.textContent = `Could not find a random dish: ${message}`;
      surpriseButton.disabled = false;
    }
  }

  async function loadCuisines() {
    cuisineStatus.textContent = "Loading cuisines...";
    countryGrid.replaceChildren();

    try {
      const [configuredPageSize, result] = await Promise.all([
        fetchPaginationPerPage(),
        fetchCuisines(),
      ]);

      if (!Array.isArray(result)) {
        throw new Error("The MealDB cuisine list was empty or invalid.");
      }

      if (!isMounted) {
        return;
      }

      pageSize = configuredPageSize;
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
      cuisineStatus.textContent = `Could not load Home data: ${message}`;
    }
  }

  searchInput.addEventListener("input", handleSearchInput);
  countryGrid.addEventListener("error", handleFlagError, true);
  surpriseButton.addEventListener("click", handleSurpriseClick);
  loadCuisines();

  return () => {
    isMounted = false;
    searchInput.removeEventListener("input", handleSearchInput);
    countryGrid.removeEventListener("error", handleFlagError, true);
    surpriseButton.removeEventListener("click", handleSurpriseClick);
  };
}
