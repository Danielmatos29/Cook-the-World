/** Cuisine-page dish loading, filtering, search, favorites, and navigation. */
import {
  fetchCategories,
  fetchDishesByArea,
  fetchDishesByCategory,
  searchDishes,
} from "./mealdb.js";
import { getFavorites, toggleFavorite } from "./favoritesStore.js";
import { syncFavoriteButton } from "./favorites.js";
import { mountCountryProfile } from "./countryProfile.js";
import { recordCountryCooked } from "./passportStore.js";
import {
  renderSkeletonCards,
  setStatus,
  showRetryableError,
} from "./uiStates.js";

/** Escape API values before interpolating them into dish-card markup. */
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

function getImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

const SEARCH_DEBOUNCE_MS = 300;

/** Mount a cuisine view and clean up its requests, timers, and listeners. */
export function mountCuisinePage(root, area, countryFallback = "") {
  const status = root.querySelector("#cuisine-status");
  const dishGrid = root.querySelector("#cuisine-content");
  const categoryFilters = root.querySelector("#cuisine-category-filters");
  const searchInput = root.querySelector("#cuisine-dish-search");
  const surpriseButton = root.querySelector("#surprise-cuisine");
  const favoriteStatus = root.querySelector("#cuisine-favorite-status");

  if (
    !status ||
    !dishGrid ||
    !categoryFilters ||
    !searchInput ||
    !surpriseButton ||
    !favoriteStatus
  ) {
    throw new Error("Cuisine view elements are missing.");
  }

  let isMounted = true;
  let areaDishes = [];
  let selectedCategory = "";
  let activeSearchTerm = "";
  let sourceArea = area;
  let renderedDishes = [];
  let favoritesAvailable = true;
  let resultsRequestId = 0;
  let searchTimeoutId = null;
  let isDataLoaded = false;
  const categoryResults = new Map();
  const cleanupCountryProfile = mountCountryProfile(
    root,
    area,
    countryFallback,
  );

  function renderDishes(dishes, category = "", searchTerm = "") {
    renderedDishes = dishes;
    dishGrid.setAttribute("aria-busy", "false");
    if (dishes.length === 0) {
      setStatus(
        status,
        searchTerm
        ? `No dishes matched "${searchTerm}" in ${sourceArea}. Try another search or clear the filter.`
        : category
          ? `No ${category} dishes found for ${sourceArea}.`
          : countryFallback
            ? `No dishes found for ${area} or ${countryFallback}.`
            : `No dishes found for ${area}.`,
      );
      dishGrid.replaceChildren();
      return;
    }

    let favorites = [];
    try {
      favorites = getFavorites();
      favoritesAvailable = true;
      favoriteStatus.textContent = "";
    } catch (error) {
      favoritesAvailable = false;
      const message = error instanceof Error ? error.message : String(error);
      favoriteStatus.textContent = `Could not load favorites: ${message}`;
    }
    const favoriteIds = new Set(favorites.map((favorite) => favorite.idMeal));

    setStatus(
      status,
      searchTerm
      ? `${dishes.length} dishes matching "${searchTerm}" in ${sourceArea}.`
      : category
        ? `${dishes.length} ${category} dishes from ${sourceArea}.`
        : sourceArea === area
          ? `${dishes.length} dishes from ${area}.`
          : `${dishes.length} dishes found using ${sourceArea}.`,
    );
    dishGrid.innerHTML = dishes
      .map((dish) => {
        const imageUrl = getImageUrl(dish.strMealThumb);
        const image = imageUrl
          ? `<img src="${escapeHTML(imageUrl)}" alt="Photo of ${escapeHTML(dish.strMeal)}" loading="lazy" />`
          : '<span class="dish-card-placeholder" aria-hidden="true">🍽️</span>';

        const isSaved = favoriteIds.has(dish.idMeal);
        const recipeCountryQuery = countryFallback
          ? `?country=${encodeURIComponent(countryFallback)}`
          : "";

        return `
          <div class="dish-card">
            <a class="dish-card-link" href="#/recipe/${encodeURIComponent(dish.idMeal)}${recipeCountryQuery}">
              ${image}
              <span class="dish-card-name">${escapeHTML(dish.strMeal)}</span>
            </a>
            <button
              class="favorite-toggle"
              type="button"
              data-favorite-id="${escapeHTML(dish.idMeal)}"
              aria-label="${escapeHTML(`${isSaved ? "Remove" : "Add"} ${dish.strMeal} ${isSaved ? "from" : "to"} favorites`)}"
              aria-pressed="${isSaved}"
              ${favoritesAvailable ? "" : "disabled"}
            >
              <span class="favorite-toggle-heart" aria-hidden="true">${isSaved ? "♥" : "♡"}</span>
            </button>
          </div>
        `;
      })
      .join("");
  }

  function handleFavoriteClick(event) {
    const button = event.target?.closest?.(".favorite-toggle");
    if (!button || !dishGrid.contains(button)) {
      return;
    }

    const dish = renderedDishes.find(
      (item) => item.idMeal === button.dataset.favoriteId,
    );
    if (!dish) {
      favoriteStatus.textContent = "Could not find this dish to save.";
      return;
    }

    try {
      const isSaved = toggleFavorite(dish, sourceArea, countryFallback);
      syncFavoriteButton(button, isSaved, dish.strMeal, isSaved);
      let countryRecorded = false;
      if (isSaved) {
        try {
          countryRecorded = recordCountryCooked(
            typeof dish.strArea === "string" ? dish.strArea : sourceArea,
            countryFallback,
          );
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          favoriteStatus.textContent = `Favorite saved, but passport progress could not be updated: ${message}`;
          return;
        }
      }

      favoriteStatus.textContent = isSaved
        ? `${dish.strMeal} added to favorites${
            countryRecorded
              ? " and passport."
              : ", but its country could not be identified."
          }`
        : `${dish.strMeal} removed from favorites.`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      favoriteStatus.textContent = `Could not update favorites: ${message}`;
    }
  }

  function updateSelectedChip() {
    for (const chip of categoryFilters.querySelectorAll(
      ".category-filter-chip",
    )) {
      chip.setAttribute(
        "aria-pressed",
        String(chip.dataset.category === selectedCategory),
      );
    }
  }

  function renderCategoryFilters(categories) {
    const allCategories = ["", ...categories];
    categoryFilters.replaceChildren(
      ...allCategories.map((category) => {
        const chip = document.createElement("button");
        chip.className = "category-filter-chip";
        chip.type = "button";
        chip.dataset.category = category;
        chip.textContent = category || "All";
        chip.setAttribute("aria-pressed", String(category === selectedCategory));
        return chip;
      }),
    );
  }

  async function getCategoryDishes(category) {
    if (!categoryResults.has(category)) {
      const result = await fetchDishesByCategory(category);
      if (result !== null && !Array.isArray(result)) {
        throw new Error("The MealDB category dish list was invalid.");
      }

      categoryResults.set(
        category,
        (result || []).filter(
          (dish) => dish && typeof dish.idMeal === "string",
        ),
      );
    }

    return categoryResults.get(category);
  }

  async function applyCategory(category, requestId) {
    setStatus(status, `Loading ${category} dishes...`);
    renderSkeletonCards(dishGrid);

    try {
      const categoryDishes = await getCategoryDishes(category);
      if (!isMounted || requestId !== resultsRequestId) {
        return;
      }

      const categoryMealIds = new Set(
        categoryDishes.map((dish) => dish.idMeal),
      );
      renderDishes(
        areaDishes.filter((dish) => categoryMealIds.has(dish.idMeal)),
        category,
      );
    } catch (error) {
      if (!isMounted || requestId !== resultsRequestId) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      dishGrid.setAttribute("aria-busy", "false");
      dishGrid.replaceChildren();
      showRetryableError(
        status,
        `Could not filter ${area} dishes by ${category}: ${message}`,
        () => applyCategory(category, ++resultsRequestId),
        `Retry filtering ${category} dishes`,
      );
    }
  }

  async function applySearch(searchTerm, requestId) {
    setStatus(status, `Searching for "${searchTerm}"...`);
    renderSkeletonCards(dishGrid);

    try {
      const result = await searchDishes(searchTerm);
      if (result !== null && !Array.isArray(result)) {
        throw new Error("The MealDB search results were invalid.");
      }

      if (!isMounted || requestId !== resultsRequestId) {
        return;
      }

      const areaMealIds = new Set(areaDishes.map((dish) => dish.idMeal));
      let matchingDishes = (result || []).filter(
        (dish) =>
          dish &&
          typeof dish.idMeal === "string" &&
          typeof dish.strMeal === "string" &&
          areaMealIds.has(dish.idMeal),
      );

      if (selectedCategory) {
        const categoryDishes = await getCategoryDishes(selectedCategory);
        if (!isMounted || requestId !== resultsRequestId) {
          return;
        }

        const categoryMealIds = new Set(
          categoryDishes.map((dish) => dish.idMeal),
        );
        matchingDishes = matchingDishes.filter((dish) =>
          categoryMealIds.has(dish.idMeal),
        );
      }

      renderDishes(matchingDishes, "", searchTerm);
    } catch (error) {
      if (!isMounted || requestId !== resultsRequestId) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      dishGrid.setAttribute("aria-busy", "false");
      dishGrid.replaceChildren();
      showRetryableError(
        status,
        `Could not search dishes: ${message}`,
        () => applySearch(searchTerm, ++resultsRequestId),
        "Retry dish search",
      );
    }
  }

  function handleCategoryClick(event) {
    const chip = event.target?.closest?.(".category-filter-chip");
    if (!chip || !categoryFilters.contains(chip)) {
      return;
    }

    selectedCategory = chip.dataset.category || "";
    updateSelectedChip();
    const requestId = ++resultsRequestId;

    if (activeSearchTerm) {
      if (searchTimeoutId !== null) {
        window.clearTimeout(searchTimeoutId);
        searchTimeoutId = null;
      }
      applySearch(activeSearchTerm, requestId);
    } else if (selectedCategory) {
      applyCategory(selectedCategory, requestId);
    } else {
      renderDishes(areaDishes);
    }
  }

  function handleSearchInput() {
    activeSearchTerm = searchInput.value.trim();
    const requestId = ++resultsRequestId;
    if (searchTimeoutId !== null) {
      window.clearTimeout(searchTimeoutId);
      searchTimeoutId = null;
    }

    if (!activeSearchTerm) {
      if (!isDataLoaded) {
        return;
      }

      if (selectedCategory) {
        applyCategory(selectedCategory, requestId);
      } else {
        renderDishes(areaDishes);
      }
      return;
    }

    if (!isDataLoaded) {
      return;
    }

    setStatus(status, `Waiting to search for "${activeSearchTerm}"...`);
    searchTimeoutId = window.setTimeout(() => {
      searchTimeoutId = null;
      if (!isMounted || requestId !== resultsRequestId) {
        return;
      }

      if (isDataLoaded) {
        applySearch(activeSearchTerm, requestId);
      }
    }, SEARCH_DEBOUNCE_MS);
  }

  function handleSurpriseClick() {
    if (areaDishes.length === 0) {
      status.textContent = `No dishes are available for ${sourceArea}.`;
      return;
    }

    const dish = areaDishes[Math.floor(Math.random() * areaDishes.length)];
    if (!dish?.idMeal) {
      status.textContent = `Could not choose a random dish from ${sourceArea}.`;
      return;
    }

    const countryQuery = countryFallback
      ? `?country=${encodeURIComponent(countryFallback)}`
      : "";
    window.location.hash = `#/recipe/${encodeURIComponent(dish.idMeal)}${countryQuery}`;
  }

  async function loadDishes() {
    setStatus(status, `Loading ${area} dishes...`);
    renderSkeletonCards(dishGrid);

    try {
      const [result, categoryResult] = await Promise.all([
        fetchDishesByArea(area),
        fetchCategories(),
      ]);
      let dishes = result ?? [];

      if (!Array.isArray(dishes)) {
        throw new Error("The MealDB dish list was invalid.");
      }

      if (categoryResult !== null && !Array.isArray(categoryResult)) {
        throw new Error("The MealDB category list was invalid.");
      }

      if (!isMounted) {
        return;
      }

      let usedCountryFallback = false;
      if (
        dishes.length === 0 &&
        countryFallback &&
        countryFallback.toLocaleLowerCase() !== area.toLocaleLowerCase()
      ) {
        const countryResult = await fetchDishesByArea(countryFallback);
        dishes = countryResult ?? [];

        if (!Array.isArray(dishes)) {
          throw new Error("The MealDB fallback dish list was invalid.");
        }

        usedCountryFallback = dishes.length > 0;
      }

      if (!isMounted) {
        return;
      }

      areaDishes = dishes.filter(
        (dish) =>
          dish &&
          typeof dish.idMeal === "string" &&
          typeof dish.strMeal === "string",
      );
      sourceArea = usedCountryFallback ? countryFallback : area;
      surpriseButton.disabled = areaDishes.length === 0;

      const categories = (categoryResult || [])
        .filter(
          (category) =>
            category &&
            typeof category.strCategory === "string" &&
            category.strCategory.trim(),
        )
        .map((category) => category.strCategory.trim());
      renderCategoryFilters([...new Set(categories)]);
      isDataLoaded = true;
      if (activeSearchTerm) {
        if (searchTimeoutId === null) {
          applySearch(activeSearchTerm, resultsRequestId);
        }
      } else {
        renderDishes(areaDishes);
      }
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      dishGrid.setAttribute("aria-busy", "false");
      dishGrid.replaceChildren();
      showRetryableError(
        status,
        `Could not load ${area} dishes: ${message}`,
        loadDishes,
        `Retry loading ${area} dishes`,
      );
    }
  }

  categoryFilters.addEventListener("click", handleCategoryClick);
  searchInput.addEventListener("input", handleSearchInput);
  surpriseButton.addEventListener("click", handleSurpriseClick);
  dishGrid.addEventListener("click", handleFavoriteClick);
  loadDishes();

  return () => {
    isMounted = false;
    if (searchTimeoutId !== null) {
      window.clearTimeout(searchTimeoutId);
    }
    searchInput.removeEventListener("input", handleSearchInput);
    categoryFilters.removeEventListener("click", handleCategoryClick);
    surpriseButton.removeEventListener("click", handleSurpriseClick);
    dishGrid.removeEventListener("click", handleFavoriteClick);
    cleanupCountryProfile();
  };
}
