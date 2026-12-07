const API_BASE_URL = "https://www.themealdb.com/api/json/v1/1/";

async function fetchMeals(endpoint, params) {
  const url = new URL(endpoint, API_BASE_URL);
  url.search = new URLSearchParams(params).toString();

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!data || !("meals" in data)) {
      throw new Error("Unexpected response format");
    }

    if (data.meals !== null && !Array.isArray(data.meals)) {
      throw new Error("Expected meals to be an array or null");
    }

    return data.meals;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`MealDB ${endpoint} request failed: ${message}`);
  }
}

export async function fetchCuisines() {
  return fetchMeals("list.php", { a: "list" });
}

export async function fetchDishesByArea(area) {
  return fetchMeals("filter.php", { a: area });
}

export async function fetchDishesByCategory(category) {
  return fetchMeals("filter.php", { c: category });
}

export async function fetchRecipe(id) {
  const meals = await fetchMeals("lookup.php", { i: id });
  return meals?.[0] ?? null;
}

export async function searchDishes(name) {
  return fetchMeals("search.php", { s: name });
}

export async function fetchRandom() {
  const meals = await fetchMeals("random.php", {});
  return meals?.[0] ?? null;
}
