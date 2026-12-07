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
import { mountRecipePage } from "./recipe.js";

const app = document.querySelector("#app");
let cleanupCurrentView = () => {};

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

function render() {
  cleanupCurrentView();
  cleanupCurrentView = () => {};

  const { segments, query } = getRoute();
  const [routeName, ...params] = segments;
  const page = pages[routeName] ?? pages.notFound;
  const area = params.join("/") || "Italian";
  const countryFallback = query.get("country") || "";
  let content = page.template;

  if (routeName === "cuisine") {
    content = content.replaceAll("{{area}}", escapeHTML(area));
  }

  app.innerHTML = `${header}<main>${content}</main>${footer}`;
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

  app.querySelector("main h1")?.focus({ preventScroll: true });

  if (routeName === "home") {
    const page = Number(query.get("page") || "1");
    const search = query.get("search") || "";
    cleanupCurrentView = mountHomePage(app, page, search);
  } else if (routeName === "cuisine") {
    cleanupCurrentView = mountCuisinePage(app, area, countryFallback);
  } else if (routeName === "recipe") {
    cleanupCurrentView = mountRecipePage(app, params[0] || "unknown");
  } else if (routeName === "favorites") {
    cleanupCurrentView = mountFavoritesPage(app);
  }
}

if (!window.location.hash) {
  window.history.replaceState(null, "", "#/home");
}

window.addEventListener("hashchange", render);
render();
