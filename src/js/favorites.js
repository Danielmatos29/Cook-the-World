import {
  getCountryFlagEmoji,
  getCountryFlagImageUrl,
} from "./countries.js";
import {
  getCountryCodeForArea,
  getFavorites,
  removeFavorite,
} from "./favoritesStore.js";

export function syncFavoriteButton(button, isSaved, dishName) {
  const heart = button.querySelector(".favorite-toggle-heart");
  if (heart) {
    heart.textContent = isSaved ? "♥" : "♡";
  }
  button.setAttribute("aria-pressed", String(isSaved));
  button.setAttribute(
    "aria-label",
    `${isSaved ? "Remove" : "Add"} ${dishName} ${isSaved ? "from" : "to"} favorites`,
  );
}

function getHttpsUrl(value) {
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

function createFavoriteFlag(countryCode, area) {
  const flag = document.createElement("span");
  const label =
    countryCode === "Unknown" ? "Country flag unavailable" : `Flag for ${area}`;
  const imageUrl = getCountryFlagImageUrl(countryCode);

  flag.className = "favorite-card-flag";
  if (!imageUrl) {
    flag.classList.add("favorite-card-flag-fallback");
    flag.setAttribute("role", "img");
    flag.setAttribute("aria-label", label);
    flag.textContent = getCountryFlagEmoji(countryCode);
    return flag;
  }

  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = label;
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener(
    "error",
    () => {
      flag.classList.add("favorite-card-flag-fallback");
      flag.setAttribute("role", "img");
      flag.setAttribute("aria-label", label);
      flag.textContent = getCountryFlagEmoji(countryCode);
    },
    { once: true },
  );
  flag.append(image);
  return flag;
}

function createFavoriteItem(favorite) {
  const item = document.createElement("li");
  const recipeLink = document.createElement("a");
  const imageUrl = getHttpsUrl(favorite.strMealThumb);

  item.className = "favorite-card";
  recipeLink.className = "favorite-card-link";
  recipeLink.href = `#/recipe/${encodeURIComponent(favorite.idMeal)}`;
  if (imageUrl) {
    const image = document.createElement("img");
    image.className = "favorite-card-thumbnail";
    image.src = imageUrl;
    image.alt = `Photo of ${favorite.strMeal}`;
    image.loading = "lazy";
    recipeLink.append(image);
  } else {
    const placeholder = document.createElement("span");
    placeholder.className = "favorite-card-thumbnail favorite-card-placeholder";
    placeholder.setAttribute("aria-hidden", "true");
    placeholder.textContent = "🍽️";
    recipeLink.append(placeholder);
  }

  const name = document.createElement("span");
  name.className = "favorite-card-name";
  name.textContent = favorite.strMeal;
  recipeLink.append(name);

  const flagCountryCode = /^[a-z]{2}$/i.test(favorite.countryCode)
    ? favorite.countryCode
    : getCountryCodeForArea(favorite.strArea);
  const flag = createFavoriteFlag(flagCountryCode, favorite.strArea);

  const removeButton = document.createElement("button");
  removeButton.className = "favorite-remove-button";
  removeButton.type = "button";
  removeButton.dataset.favoriteId = favorite.idMeal;
  removeButton.textContent = "Remove";
  removeButton.setAttribute("aria-label", `Remove ${favorite.strMeal} from favorites`);

  const actions = document.createElement("div");
  actions.className = "favorite-card-actions";
  actions.append(flag, removeButton);

  item.append(recipeLink, actions);
  return item;
}

export function mountFavoritesPage(root) {
  const status = root.querySelector("#favorites-status");
  const favoriteList = root.querySelector("#favorites-list");
  if (!status || !favoriteList) {
    throw new Error("Favorites page elements are missing.");
  }

  function renderFavorites(favorites, message = "") {
    favoriteList.replaceChildren(...favorites.map(createFavoriteItem));
    status.textContent =
      message ||
      (favorites.length === 0
        ? "No favorites saved yet."
        : `${favorites.length} saved ${favorites.length === 1 ? "recipe" : "recipes"}.`);
  }

  function handleRemoveClick(event) {
    const button = event.target?.closest?.(".favorite-remove-button");
    if (!button || !favoriteList.contains(button)) {
      return;
    }

    try {
      const favorite = getFavorites().find(
        (item) => item.idMeal === button.dataset.favoriteId,
      );
      const updatedFavorites = removeFavorite(button.dataset.favoriteId);
      renderFavorites(
        updatedFavorites,
        favorite ? `${favorite.strMeal} removed from favorites.` : "",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      status.textContent = `Could not remove favorite: ${message}`;
    }
  }

  try {
    renderFavorites(getFavorites());
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = `Could not load favorites: ${message}`;
  }

  favoriteList.addEventListener("click", handleRemoveClick);
  return () => {
    favoriteList.removeEventListener("click", handleRemoveClick);
  };
}
