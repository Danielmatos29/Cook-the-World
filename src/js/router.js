/** Hash router that mounts page fragments and disposes their event handlers. */
import cuisinePage from "../views/cuisinePage.html?raw";
import favoritesPage from "../views/favoritesPage.html?raw";
import footer from "../views/footer.html?raw";
import header from "../views/header.html?raw";
import homePage from "../views/homePage.html?raw";
import passportPage from "../views/passportPage.html?raw";
import recipePage from "../views/recipePage.html?raw";
import { mountCuisinePage } from "./cuisine.js";
import { mountFavoritesPage } from "./favorites.js";
import { mountHomePage } from "./home.js";
import { mountPassportPage } from "./passport.js";
import { mountRecipePage } from "./recipe.js";
import { mountThemeToggle } from "./theme.js";

const app = document.querySelector("#app");
let cleanupCurrentView = () => {};
let cleanupThemeToggle = () => {};
let hasRendered = false;

if (!app) {
  throw new Error("App root element #app was not found.");
}

const pages = {
  home: { template: homePage, title: "Home" },
  cuisine: { template: cuisinePage, title: "Cuisine" },
  recipe: { template: recipePage, title: "Recipe" },
  favorites: { template: favoritesPage, title: "Favorites" },
  passport: { template: passportPage, title: "Passport" },
  notFound: {
    template: '<section><h1 tabindex="-1">Page not found</h1><p>Choose a page from the navigation.</p></section>',
    title: "Page not found",
  },
};

/** Escape route data before inserting it into an HTML template. */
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

/** Parse the current hash into decoded route segments and query parameters. */
function getRoute() {
  try {
    const [path, queryString = ""] = window.location.hash.slice(1).split("?", 2);
    return {
      segments: path.split("/").filter(Boolean).map(decodeURIComponent),
      query: new URLSearchParams(queryString),
    };
  } catch {
    return { segments: ["notFound"], query: new URLSearchParams() };
  }
}

/** Replace the current route view, then mount its page-specific behavior. */
function render() {
  cleanupCurrentView();
  cleanupCurrentView = () => {};
  cleanupThemeToggle();
  cleanupThemeToggle = () => {};

  const { segments, query } = getRoute();
  const [routeName, ...params] = segments;
  const page = pages[routeName] ?? pages.notFound;
  const area = params.join("/") || "Italian";
  const countryFallback = query.get("country") || "";
  let content = page.template;

  if (routeName === "cuisine") {
    content = content.replaceAll("{{area}}", escapeHTML(area));
  }

  app.innerHTML = `${header}<main id="main-content" tabindex="-1">${content}</main>${footer}`;
  cleanupThemeToggle = mountThemeToggle(app);
  const currentYear = app.querySelector("[data-current-year]");
  if (currentYear) {
    currentYear.textContent = String(new Date().getFullYear());
  }
  document.title = `${page.title} | Cook the World`;

  for (const link of app.querySelectorAll("nav a")) {
    const linkRoute = link.getAttribute("href").slice(2).split("/")[0];
    if (linkRoute === routeName) {
      link.setAttribute("aria-current", "page");
    }
  }

  if (hasRendered) {
    app.querySelector("main h1")?.focus({ preventScroll: true });
  }
  hasRendered = true;

  if (routeName === "home") {
    const page = Number(query.get("page") || "1");
    const search = query.get("search") || "";
    cleanupCurrentView = mountHomePage(app, page, search);
  } else if (routeName === "cuisine") {
    cleanupCurrentView = mountCuisinePage(app, area, countryFallback);
  } else if (routeName === "recipe") {
    cleanupCurrentView = mountRecipePage(
      app,
      params[0] || "unknown",
      query.get("country") || "",
    );
  } else if (routeName === "favorites") {
    cleanupCurrentView = mountFavoritesPage(app);
  } else if (routeName === "passport") {
    cleanupCurrentView = mountPassportPage(app);
  }
}

/** Keep skip navigation inside the SPA instead of treating its target as a route. */
function handleSkipLinkClick(event) {
  const skipLink = event.target?.closest?.(".skip-link");
  if (!skipLink) {
    return;
  }

  event.preventDefault();
  const main = app.querySelector("#main-content");
  if (!main) {
    throw new Error("Main content target #main-content was not found.");
  }

  main.focus({ preventScroll: true });
  main.scrollIntoView();
}

if (!window.location.hash) {
  window.history.replaceState(null, "", "#/home");
}

app.addEventListener("click", handleSkipLinkClick);
window.addEventListener("hashchange", render);
render();
