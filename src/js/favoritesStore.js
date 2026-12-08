/** Validates and persists the user's saved recipe records. */
import { getCountryCodeForArea } from "./cuisineMap.js";
import { get as getStoredValue, set as setStoredValue } from "./storage.js";

const FAVORITES_KEY = "cook-the-world:favorites";

function isFavoriteRecord(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.idMeal === "string" &&
    typeof value.strMeal === "string" &&
    typeof value.strMealThumb === "string" &&
    typeof value.strArea === "string" &&
    typeof value.countryCode === "string" &&
    (value.strCountry === undefined || typeof value.strCountry === "string")
  );
}

/** Return validated favorites, or throw when saved data is malformed. */
export function getFavorites() {
  const saved = getStoredValue(FAVORITES_KEY);
  if (saved === null) {
    return [];
  }

  if (!Array.isArray(saved) || !saved.every(isFavoriteRecord)) {
    throw new Error("Saved favorites data is invalid.");
  }

  return saved;
}

/** Check whether a recipe ID is already saved. */
export function hasFavorite(idMeal) {
  return getFavorites().some((favorite) => favorite.idMeal === idMeal);
}

/** Save a recipe or remove it if already present; return the new saved state. */
export function toggleFavorite(meal, cuisine = "", countryFallback = "") {
  if (
    !meal ||
    typeof meal.idMeal !== "string" ||
    !meal.idMeal ||
    typeof meal.strMeal !== "string" ||
    !meal.strMeal
  ) {
    throw new TypeError("A valid dish ID and name are required for favorites.");
  }

  const favorites = getFavorites();
  const existingIndex = favorites.findIndex(
    (favorite) => favorite.idMeal === meal.idMeal,
  );
  if (existingIndex !== -1) {
    const updatedFavorites = favorites.filter(
      (favorite) => favorite.idMeal !== meal.idMeal,
    );
    setStoredValue(FAVORITES_KEY, updatedFavorites);
    return false;
  }

  const area =
    typeof meal.strArea === "string" && meal.strArea.trim()
      ? meal.strArea.trim()
      : cuisine;
  const country =
    countryFallback ||
    (typeof meal.strCountry === "string" ? meal.strCountry : "");
  const favorite = {
    idMeal: meal.idMeal,
    strMeal: meal.strMeal,
    strMealThumb:
      typeof meal.strMealThumb === "string" ? meal.strMealThumb : "",
    strArea: area,
    strCountry: country,
    countryCode: getCountryCodeForArea(area, country),
  };
  setStoredValue(FAVORITES_KEY, [...favorites, favorite]);
  return true;
}

/** Remove a saved recipe and return the updated list. */
export function removeFavorite(idMeal) {
  const favorites = getFavorites();
  const updatedFavorites = favorites.filter(
    (favorite) => favorite.idMeal !== idMeal,
  );
  setStoredValue(FAVORITES_KEY, updatedFavorites);
  return updatedFavorites;
}
