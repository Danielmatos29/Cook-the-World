/** Provides a persistent light/dark mode toggle with system-preference fallback. */
import { get as getStoredValue, set as setStoredValue } from "./storage.js";

const THEME_STORAGE_KEY = "cook-the-world:theme";
let hasInitialized = false;
let selectedTheme = null;
let themeNotice = "";

function getSystemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function updateToggle(button, icon, theme) {
  button.setAttribute("aria-pressed", String(theme === "dark"));
  icon.textContent = theme === "dark" ? "☀" : "☾";
}

/** Mount the theme control and return cleanup for its event listeners. */
export function mountThemeToggle(root) {
  const button = root.querySelector("#theme-toggle");
  const icon = root.querySelector("#theme-toggle-icon");
  const status = root.querySelector("#theme-status");

  if (!button || !icon || !status) {
    throw new Error("Theme toggle elements are missing.");
  }

  const documentRoot = document.documentElement;
  const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");

  if (!hasInitialized) {
    try {
      const savedTheme = getStoredValue(THEME_STORAGE_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        selectedTheme = savedTheme;
      } else if (savedTheme !== null) {
        themeNotice = "Saved theme preference was invalid; using system appearance.";
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      themeNotice = `Could not load the saved theme preference: ${message}`;
    }

    hasInitialized = true;
  }

  if (selectedTheme) {
    documentRoot.dataset.theme = selectedTheme;
  } else {
    documentRoot.removeAttribute("data-theme");
  }

  status.textContent = themeNotice;
  updateToggle(button, icon, selectedTheme || getSystemTheme());

  function handleSystemPreferenceChange(event) {
    if (!selectedTheme) {
      updateToggle(button, icon, event.matches ? "dark" : "light");
    }
  }

  function handleToggle() {
    selectedTheme = (selectedTheme || getSystemTheme()) === "dark"
      ? "light"
      : "dark";
    documentRoot.dataset.theme = selectedTheme;
    updateToggle(button, icon, selectedTheme);
    themeNotice = "";

    try {
      setStoredValue(THEME_STORAGE_KEY, selectedTheme);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      themeNotice = `Theme switched to ${selectedTheme} mode, but could not be saved: ${message}`;
    }

    status.textContent = themeNotice;
  }

  button.addEventListener("click", handleToggle);
  systemPreference.addEventListener("change", handleSystemPreferenceChange);

  return () => {
    button.removeEventListener("click", handleToggle);
    systemPreference.removeEventListener("change", handleSystemPreferenceChange);
  };
}
