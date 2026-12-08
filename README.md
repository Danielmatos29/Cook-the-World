# Cook the World

Cook the World helps you discover recipes from cuisines around the world. Browse
by cuisine, open a recipe, save favorites, and track the countries represented
in your cooking passport.

## Features

- Browse and search cuisines with configurable pagination.
- Browse dishes by cuisine, search by dish name, filter by category, or pick a
  random dish.
- View recipe photos, category and cuisine details, numbered instructions, and
  an optional YouTube video.
- Share or copy a recipe link, or print a clean recipe layout.
- Check off ingredients; checklist state is saved per recipe in local storage.
- View country profiles with a flag, capital, region, languages, and population.
- Save and remove favorite recipes; favorites persist across reloads.
- Track visited countries in a passport with a progress counter.
- Switch between light and dark modes; the system appearance is used until a
  preference is selected, and the choice persists across reloads.
- Use keyboard-accessible controls, visible focus states, reduced-motion
  support, loading placeholders, empty states, and retryable error messages.

## Data and image credits

- **Recipes and cuisine data:** [TheMealDB](https://www.themealdb.com/)
- **Country profile data:** [REST Countries](https://restcountries.com/)
- **Flag images:** [FlagCDN](https://flagcdn.com/)

REST Countries provides country details and ISO country codes. FlagCDN supplies
the flag images displayed by the app; emoji flags are used as a fallback when
an image is unavailable.

## Run locally

Install [Node.js](https://nodejs.org/) version 20.19+ or 22.12+, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173/`). The app
uses hash routes that can be bookmarked and work with the browser back and
forward buttons:

- `#/home`
- `#/cuisine/Italian`
- `#/recipe/52772`
- `#/favorites`
- `#/passport`

### REST Countries API key

Country profiles require a REST Countries API key. Create a `.env` file in the
project root:

```env
VITE_RESTCOUNTRIES_API_KEY=your_api_key
```

Vite exposes `VITE_` variables in the browser bundle. Treat this key as
client-visible and restrict it to the appropriate application origins in your
REST Countries account. Do not commit the `.env` file.

## Project structure

- `index.html` is the Vite entry point and shared app shell.
- `src/js/` contains the hash router, data access, storage, and page modules.
- `src/views/` contains HTML fragments rendered by the client-side router.
- `src/css/styles.css` contains the application styles.
- `public/json/pagination.json` configures the number of cuisine cards per page.

The client normalizes recipe ingredients and newline-separated instructions.
Cuisine results can be filtered by category and intersected with dish-name
search results. TheMealDB cuisine and REST Countries profile responses are
cached in local storage; cuisine data is cached for 24 hours and country
profiles for six hours. Cache read/write problems are reported as console
warnings, while available fresh API data is still returned.

## Scripts

- `npm run dev` starts the Vite development server.
- `npm run lint` checks the JavaScript source with ESLint.
- `npm run build` creates the production build in `dist/`.

Stop the development server with Ctrl+C in the terminal.
