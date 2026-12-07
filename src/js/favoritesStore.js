import { getCountryCodeByName } from "./countries.js";
import { getCountryCodeForCuisine } from "./cuisineMap.js";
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
    typeof value.countryCode === "string"
  );
}

export function getCountryCodeForArea(area) {
  const cuisineCode = getCountryCodeForCuisine(area);
  return cuisineCode === "Unknown" ? getCountryCodeByName(area) : cuisineCode;
}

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

export function hasFavorite(idMeal) {
  return getFavorites().some((favorite) => favorite.idMeal === idMeal);
}

export function toggleFavorite(meal, cuisine = "") {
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
  const favorite = {
    idMeal: meal.idMeal,
    strMeal: meal.strMeal,
    strMealThumb:
      typeof meal.strMealThumb === "string" ? meal.strMealThumb : "",
    strArea: area,
    countryCode: getCountryCodeForArea(area),
  };
  setStoredValue(FAVORITES_KEY, [...favorites, favorite]);
  return true;
}

export function removeFavorite(idMeal) {
  const favorites = getFavorites();
  const updatedFavorites = favorites.filter(
    (favorite) => favorite.idMeal !== idMeal,
  );
  setStoredValue(FAVORITES_KEY, updatedFavorites);
  return updatedFavorites;
}
