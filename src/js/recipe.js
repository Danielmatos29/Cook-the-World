/** Recipe detail rendering, ingredient checklist persistence, and passport updates. */
import { fetchRecipe } from "./mealdb.js";
import { mountCountryProfile } from "./countryProfile.js";
import { recordCountryCooked } from "./passportStore.js";
import { hasFavorite, toggleFavorite } from "./favoritesStore.js";
import { syncFavoriteButton } from "./favorites.js";
import { get as getStoredValue, set as setStoredValue } from "./storage.js";
import { setStatus, showRetryableError } from "./uiStates.js";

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

/** Mount a recipe view and return cleanup for its listeners and async work. */
export function mountRecipePage(root, recipeId, countryFallback = "") {
  const backButton = root.querySelector("#recipe-back");
  const title = root.querySelector("#recipe-title");
  const photo = root.querySelector("#recipe-photo");
  const category = root.querySelector("#recipe-category");
  const cuisine = root.querySelector("#recipe-cuisine");
  const favoriteButton = root.querySelector("#recipe-favorite");
  const shareButton = root.querySelector("#recipe-share");
  const printButton = root.querySelector("#recipe-print");
  const shareStatus = root.querySelector("#recipe-share-status");
  const favoriteStatus = root.querySelector("#recipe-favorite-status");
  const passportStatus = root.querySelector("#recipe-passport-status");
  const status = root.querySelector("#recipe-status");
  const recipeSkeleton = root.querySelector("#recipe-skeleton");
  const recipeContent = root.querySelector("#recipe-content");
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
    !shareButton ||
    !printButton ||
    !shareStatus ||
    !favoriteStatus ||
    !passportStatus ||
    !status ||
    !recipeSkeleton ||
    !recipeContent ||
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

  async function handleShareClick() {
    if (!favoriteDish) {
      return;
    }

    const url = window.location.href;
    const shareData = {
      title: favoriteDish.strMeal,
      text: `Recipe from Cook the World: ${favoriteDish.strMeal}`,
      url,
    };

    try {
      if (typeof window.navigator.share === "function") {
        await window.navigator.share(shareData);
        shareStatus.textContent = "Recipe shared.";
        return;
      }

      if (!window.navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable in this browser.");
      }

      await window.navigator.clipboard.writeText(url);
      shareStatus.textContent = "Recipe link copied to the clipboard.";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        shareStatus.textContent = "Sharing cancelled.";
        return;
      }

      if (typeof window.navigator.share === "function") {
        const shareMessage = error instanceof Error ? error.message : String(error);
        if (!window.navigator.clipboard?.writeText) {
          shareStatus.textContent =
            `Could not share the recipe: ${shareMessage}. Clipboard access is unavailable.`;
          return;
        }

        try {
          await window.navigator.clipboard.writeText(url);
          shareStatus.textContent =
            "Sharing was unavailable; the recipe link was copied instead.";
          return;
        } catch (copyError) {
          const copyMessage =
            copyError instanceof Error ? copyError.message : String(copyError);
          shareStatus.textContent =
            `Could not share the recipe (${shareMessage}) or copy its link (${copyMessage}).`;
          return;
        }
      }

      const message = error instanceof Error ? error.message : String(error);
      shareStatus.textContent = `Could not copy the recipe link: ${message}`;
    }
  }

  function handlePrintClick() {
    window.print();
  }

  function showStorageError(action, error) {
    const message = error instanceof Error ? error.message : String(error);
    status.textContent = `Could not ${action} ingredient checklist: ${message}`;
    status.setAttribute("role", "alert");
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
      const isSaved = toggleFavorite(
        favoriteDish,
        favoriteDish.strArea || "",
        countryFallback,
      );
      syncFavoriteButton(
        favoriteButton,
        isSaved,
        favoriteDish.strMeal,
        isSaved,
      );
      favoriteButton.querySelector(".favorite-toggle-label").textContent =
        isSaved ? "Saved" : "Save recipe";
      if (isSaved) {
        try {
          const countryRecorded = recordCountryCooked(
            favoriteDish.strArea || "",
            countryFallback || favoriteDish.strCountry || "",
          );
          if (!countryRecorded) {
            favoriteStatus.textContent = `Recipe saved, but its country could not be identified for the passport.`;
            return;
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          favoriteStatus.textContent = `Recipe saved, but passport progress could not be updated: ${message}`;
          return;
        }
      }
      favoriteStatus.textContent = isSaved
        ? `${favoriteDish.strMeal} added to favorites and passport.`
        : `${favoriteDish.strMeal} removed from favorites.`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      favoriteStatus.textContent = `Could not update favorites: ${message}`;
    }
  }

  async function loadRecipe() {
    setStatus(status, "Loading recipe...");
    status.hidden = false;
    recipeSkeleton.hidden = false;
    recipeContent.hidden = true;
    favoriteButton.disabled = true;
    favoriteDish = undefined;
    photo.hidden = true;
    photo.removeAttribute("src");
    videoLink.hidden = true;
    shareButton.disabled = true;
    printButton.disabled = true;
    shareStatus.textContent = "";
    favoriteStatus.textContent = "";
    passportStatus.textContent = "";
    ingredientList.replaceChildren();
    instructionList.replaceChildren();

    try {
      const recipe = await fetchRecipe(recipeId);
      if (!isMounted) {
        return;
      }

      if (!recipe) {
        recipeSkeleton.hidden = true;
        showRetryableError(
          status,
          "We couldn't find this recipe.",
          loadRecipe,
          "Retry loading this recipe",
        );
        return;
      }

      const missingData = [];
      if (typeof recipe.strMeal !== "string" || !recipe.strMeal.trim()) {
        missingData.push("name");
      }
      if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
        missingData.push("ingredients");
      }
      if (!Array.isArray(recipe.instructions) || recipe.instructions.length === 0) {
        missingData.push("instructions");
      }
      if (missingData.length > 0) {
        recipeSkeleton.hidden = true;
        showRetryableError(
          status,
          `This recipe is missing ${missingData.join(" and ")}.`,
          loadRecipe,
          "Retry loading this recipe",
        );
        return;
      }

      title.textContent = recipe.strMeal || "Recipe details";
      category.textContent = recipe.strCategory || "Not specified";
      cuisine.textContent = recipe.strArea || "Not specified";
      favoriteDish = recipe;
      shareButton.disabled = false;
      printButton.disabled = false;
      updateFavoriteButton();
      try {
        const countryRecorded = recordCountryCooked(
          recipe.strArea || "",
          countryFallback || recipe.strCountry || "",
        );
        passportStatus.textContent = countryRecorded
          ? ""
          : "This recipe's country could not be identified for the passport.";
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        passportStatus.textContent = `Could not update passport progress: ${message}`;
      }
      cleanupCountryProfile = mountCountryProfile(
        root,
        recipe.strArea || "",
        countryFallback || recipe.strCountry || "",
      );
      backUrl = recipe.strArea
        ? `#/cuisine/${encodeURIComponent(recipe.strArea)}${
            countryFallback
              ? `?country=${encodeURIComponent(countryFallback)}`
              : ""
          }`
        : "#/home";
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
      recipeSkeleton.hidden = true;
      recipeContent.hidden = false;
      setStatus(status, "");
      status.hidden = true;
    } catch (error) {
      if (!isMounted) {
        return;
      }

      const message = error instanceof Error ? error.message : String(error);
      recipeSkeleton.hidden = true;
      showRetryableError(
        status,
        `Could not load recipe: ${message}`,
        loadRecipe,
        "Retry loading this recipe",
      );
    }
  }

  backButton.addEventListener("click", navigateBack);
  favoriteButton.addEventListener("click", handleFavoriteClick);
  shareButton.addEventListener("click", handleShareClick);
  printButton.addEventListener("click", handlePrintClick);
  ingredientList.addEventListener("change", handleIngredientChange);
  loadRecipe();

  return () => {
    isMounted = false;
    backButton.removeEventListener("click", navigateBack);
    favoriteButton.removeEventListener("click", handleFavoriteClick);
    shareButton.removeEventListener("click", handleShareClick);
    printButton.removeEventListener("click", handlePrintClick);
    ingredientList.removeEventListener("change", handleIngredientChange);
    cleanupCountryProfile();
  };
}
