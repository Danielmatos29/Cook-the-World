import { fetchDishesByArea } from "./mealdb.js";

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

export function mountCuisinePage(root, area, countryFallback = "") {
  const status = root.querySelector("#cuisine-status");
  const dishGrid = root.querySelector("#cuisine-content");

  if (!status || !dishGrid) {
    throw new Error("Cuisine view elements are missing.");
  }

  let isMounted = true;

  async function loadDishes() {
    status.textContent = `Loading ${area} dishes...`;
    dishGrid.replaceChildren();

    try {
      const result = await fetchDishesByArea(area);
      let dishes = result ?? [];

      if (!Array.isArray(dishes)) {
        throw new Error("The MealDB dish list was invalid.");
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

      const validDishes = dishes.filter(
        (dish) =>
          dish &&
          typeof dish.idMeal === "string" &&
          typeof dish.strMeal === "string",
      );

      if (validDishes.length === 0) {
        status.textContent = countryFallback
          ? `No dishes found for ${area} or ${countryFallback}.`
          : `No dishes found for ${area}.`;
        return;
      }

      status.textContent = usedCountryFallback
        ? `${validDishes.length} dishes found using ${countryFallback}.`
        : `${validDishes.length} dishes from ${area}.`;
      dishGrid.innerHTML = validDishes
        .map((dish) => {
          const imageUrl = getImageUrl(dish.strMealThumb);
          const image = imageUrl
            ? `<img src="${escapeHTML(imageUrl)}" alt="Photo of ${escapeHTML(dish.strMeal)}" loading="lazy" />`
            : '<span class="dish-card-placeholder" aria-hidden="true">🍽️</span>';

          return `
            <a class="dish-card" href="#/recipe/${encodeURIComponent(dish.idMeal)}">
              ${image}
              <span class="dish-card-name">${escapeHTML(dish.strMeal)}</span>
            </a>
          `;
        })
        .join("");
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      status.textContent = `Could not load ${area} dishes: ${message}`;
    }
  }

  loadDishes();

  return () => {
    isMounted = false;
  };
}
