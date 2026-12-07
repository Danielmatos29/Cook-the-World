import { fetchRecipe } from "./mealdb.js";
import { mountCountryProfile } from "./countryProfile.js";
import { hasFavorite, toggleFavorite } from "./favoritesStore.js";
import { syncFavoriteButton } from "./favorites.js";
import { get as getStoredValue, set as setStoredValue } from "./storage.js";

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

function getYouTubeUrl(value) {
  const url = getHttpsUrl(value);
  if (!url) {
    return "";
  }

  const parsedUrl = new URL(url);
  return ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(
    parsedUrl.hostname,
  )
    ? url
    : "";
}

export function mountRecipePage(root, recipeId) {
  const backButton = root.querySelector("#recipe-back");
  const title = root.querySelector("#recipe-title");
  const photo = root.querySelector("#recipe-photo");
  const category = root.querySelector("#recipe-category");
  const cuisine = root.querySelector("#recipe-cuisine");
  const favoriteButton = root.querySelector("#recipe-favorite");
  const favoriteStatus = root.querySelector("#recipe-favorite-status");
  const status = root.querySelector("#recipe-status");
  const ingredientList = root.querySelector("#ingredient-list");
  const instructionList = root.querySelector("#recipe-instructions");
  const videoLink = root.querySelector("#recipe-video");

  if (
    !backButton ||
    !title ||
    !photo ||
    !category ||
    !cuisine ||
    !favoriteButton ||
    !favoriteStatus ||
    !status ||
    !ingredientList ||
    !instructionList ||
    !videoLink
  ) {
    throw new Error("Recipe view elements are missing.");
  }

  let isMounted = true;
  let backUrl = "#/home";
  let cleanupCountryProfile = () => {};
  let favoriteDish;
  const checklistStorageKey = `cook-the-world:recipe:${recipeId}:ingredients`;
  let checkedIngredients = new Set();

  function navigateBack() {
    window.location.hash = backUrl;
  }

  function showStorageError(action, error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = `Could not ${action} ingredient checklist: ${message}`;
    status.hidden = false;
  }

  function readCheckedIngredients() {
    try {
      const saved = getStoredValue(checklistStorageKey);
      if (saved === null) {
        return new Set();
      }

      if (!Array.isArray(saved) || !saved.every(
        (index) => Number.isSafeInteger(index) && index >= 0,
      )) {
        throw new Error("Saved checklist data is invalid.");
      }

      return new Set(saved);
    } catch (error) {
      showStorageError("restore", error);
      return new Set();
    }
  }

  function saveCheckedIngredients() {
    const indexes = Array.from(
      ingredientList.querySelectorAll(".ingredient-checkbox-input"),
    )
      .filter((input) => input.checked)
      .map((input) => Number(input.dataset.ingredientIndex));

    try {
      setStoredValue(checklistStorageKey, indexes);
      status.hidden = true;
    } catch (error) {
      showStorageError("save", error);
    }
  }

  function handleIngredientChange(event) {
    const input = event.target;
    if (!input?.matches?.(".ingredient-checkbox-input")) {
      return;
    }

    const index = Number(input.dataset.ingredientIndex);
    input.closest("li")?.classList.toggle("is-checked", input.checked);
    if (input.checked) {
      checkedIngredients.add(index);
    } else {
      checkedIngredients.delete(index);
    }

    saveCheckedIngredients();
  }

  function updateFavoriteButton() {
    if (!favoriteDish) {
      return;
    }

    try {
      const isSaved = hasFavorite(favoriteDish.idMeal);
      syncFavoriteButton(favoriteButton, isSaved, favoriteDish.strMeal);
      favoriteButton.disabled = false;
      favoriteButton.querySelector(".favorite-toggle-label").textContent =
        isSaved ? "Saved" : "Save recipe";
      favoriteStatus.textContent = "";
    } catch (error) {
      favoriteButton.disabled = true;
      const message = error instanceof Error ? error.message : String(error);
      favoriteStatus.textContent = `Could not load favorites: ${message}`;
    }
  }

  function handleFavoriteClick() {
    if (!favoriteDish) {
      return;
    }

    try {
      const isSaved = toggleFavorite(favoriteDish, favoriteDish.strArea || "");
      syncFavoriteButton(favoriteButton, isSaved, favoriteDish.strMeal);
      favoriteButton.querySelector(".favorite-toggle-label").textContent =
        isSaved ? "Saved" : "Save recipe";
      favoriteStatus.textContent = isSaved
        ? `${favoriteDish.strMeal} added to favorites.`
        : `${favoriteDish.strMeal} removed from favorites.`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      favoriteStatus.textContent = `Could not update favorites: ${message}`;
    }
  }

  async function loadRecipe() {
    status.textContent = "Loading recipe...";
    status.hidden = false;
    ingredientList.replaceChildren();
    instructionList.replaceChildren();

    try {
      const recipe = await fetchRecipe(recipeId);
      if (!isMounted) {
        return;
      }

      if (!recipe) {
        status.textContent = "Recipe not found.";
        return;
      }

      title.textContent = recipe.strMeal || "Recipe details";
      category.textContent = recipe.strCategory || "Not specified";
      cuisine.textContent = recipe.strArea || "Not specified";
      favoriteDish = recipe;
      updateFavoriteButton();
      cleanupCountryProfile = mountCountryProfile(
        root,
        recipe.strArea || "",
        recipe.strCountry || "",
      );
      backUrl = recipe.strArea
        ? `#/cuisine/${encodeURIComponent(recipe.strArea)}`
        : "#/home";
      status.hidden = true;
      document.title = `${title.textContent} | Cook the World`;

      const photoUrl = getHttpsUrl(recipe.strMealThumb);
      if (photoUrl) {
        photo.src = photoUrl;
        photo.alt = `Photo of ${title.textContent}`;
        photo.hidden = false;
      }

      checkedIngredients = readCheckedIngredients();
      recipe.ingredients.forEach(({ ingredient, measure }, index) => {
        const item = document.createElement("li");
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        const text = document.createElement("span");

        checkbox.className = "ingredient-checkbox-input";
        checkbox.type = "checkbox";
        checkbox.dataset.ingredientIndex = String(index);
        checkbox.checked = checkedIngredients.has(index);
        label.className = "ingredient-checkbox";
        text.textContent = [measure, ingredient].filter(Boolean).join(" ");
        label.append(checkbox, text);
        item.classList.toggle("is-checked", checkbox.checked);
        item.append(label);
        ingredientList.append(item);
      });

      for (const { text } of recipe.instructions) {
        const item = document.createElement("li");
        item.textContent = text;
        instructionList.append(item);
      }

      const videoUrl = getYouTubeUrl(recipe.strYoutube);
      if (videoUrl) {
        videoLink.href = videoUrl;
        videoLink.hidden = false;
      }
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      status.textContent = `Could not load recipe: ${message}`;
    }
  }

  backButton.addEventListener("click", navigateBack);
  favoriteButton.addEventListener("click", handleFavoriteClick);
  ingredientList.addEventListener("change", handleIngredientChange);
  loadRecipe();

  return () => {
    isMounted = false;
    backButton.removeEventListener("click", navigateBack);
    favoriteButton.removeEventListener("click", handleFavoriteClick);
    ingredientList.removeEventListener("change", handleIngredientChange);
    cleanupCountryProfile();
  };
}
