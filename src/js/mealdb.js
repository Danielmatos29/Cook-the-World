import { getOrFetchCached } from "./storage.js";

const API_BASE_URL = "https://www.themealdb.com/api/json/v1/1/";
const CUISINES_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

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
  return getOrFetchCached("mealdb:cuisines", CUISINES_CACHE_TTL_MS, () =>
    fetchMeals("list.php", { a: "list" }),
  );
}

export async function fetchCategories() {
  return fetchMeals("list.php", { c: "list" });
}

export async function fetchDishesByArea(area) {
  return fetchMeals("filter.php", { a: area });
}

export async function fetchDishesByCategory(category) {
  return fetchMeals("filter.php", { c: category });
}

function normalizeRecipe(meal) {
  const ingredients = [];

  for (let index = 1; index <= 20; index += 1) {
    const rawIngredient = meal[`strIngredient${index}`];
    const ingredient =
      typeof rawIngredient === "string" ? rawIngredient.trim() : "";
    if (!ingredient) {
      continue;
    }

    const rawMeasure = meal[`strMeasure${index}`];
    ingredients.push({
      ingredient,
      measure: typeof rawMeasure === "string" ? rawMeasure.trim() : "",
    });
  }

  const rawInstructions =
    typeof meal.strInstructions === "string" ? meal.strInstructions : "";
  const instructions = rawInstructions
    .split(/\r?\n/)
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text, index) => ({ number: index + 1, text }));

  return { ...meal, ingredients, instructions };
}

export async function fetchRecipe(id) {
  const meals = await fetchMeals("lookup.php", { i: id });
  const meal = meals?.[0];
  return meal ? normalizeRecipe(meal) : null;
}

export async function searchDishes(name) {
  return fetchMeals("search.php", { s: name });
}

export async function fetchRandom() {
  const meals = await fetchMeals("random.php", {});
  return meals?.[0] ?? null;
}
