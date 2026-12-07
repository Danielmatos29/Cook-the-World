# Cook-the-World
Cook the World helps people discover new meals by exploring cuisines from around the world. A user picks a country, browses its dishes, follows a recipe with an ingredient checklist, and saves favorites. A short country profile (flag, capital, languages) sits beside the recipes to add cultural context.

# API Links
https://themealdb.com/api.php
https://restcountries.com/

# Run locally

Install [Node.js](https://nodejs.org/) (version 20.19+ or 22.12+), then from
the project folder run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173/) in your
browser. The app uses hash routes that can be bookmarked and work with the
browser back and forward buttons:

- `#/home`
- `#/cuisine/Italian`
- `#/recipe/52772`
- `#/favorites`
- `#/passport`

`index.html` is the Vite entry point and shared app shell. The HTML fragments in
`src/views/` are the individual views rendered into that shell by the client
router in `src/js/router.js`. They are HTML rather than EJS because this project
uses Vite without a server-side EJS renderer.

Country profiles use REST Countries v5. Create a `.env` file in the project
root, set `VITE_RESTCOUNTRIES_API_KEY` from your REST Countries account, and
allow the app's local and deployed origins for browser requests. This Vite
variable is visible to the client, so restrict the API key to those origins.
Cuisine data is cached for 24 hours and country profiles for six hours; cache
storage failures are reported in the console while fresh API data remains usable.

The Home view loads cuisine areas live from TheMealDB, filters by cuisine or
country name, and shows up to the configured number of cards per page. Set
`PerPage` in `src/public/json/pagination.json` to adjust the page size. Since
TheMealDB returns the full cuisine list rather than paginated responses, the
client builds page results and `Count`, `Page`, `PerPage`, `NextPageUrl`, and
`LastPageUrl` metadata. Page and search state are included in bookmarkable hash
URLs. Flag images load lazily from FlagCDN using ISO codes resolved from the
country names; unsupported names or failed images use an emoji fallback.
Selecting a cuisine opens its hash route, where dishes and meal photos load
from TheMealDB. If the area name has no matches, the app retries with the
country name supplied by TheMealDB's cuisine list. Selecting a dish opens its
full recipe by ID, with non-empty ingredients/measures and newline-separated,
numbered instruction steps. The detail view also shows the meal photo,
category, cuisine, a cuisine return button, and a YouTube link when available.
Cuisine pages also include a debounced dish-name search.
Ingredient checkboxes are keyboard accessible and their checked state is saved
per recipe in local storage. Cuisine and recipe pages also load a country
profile (flag, capital, region, languages, and population) when the cuisine can
be mapped to a country code. Cuisine pages provide scrollable category filters
that intersect the selected category's dishes with the current cuisine.
The Home page can open a random dish from anywhere, while a cuisine page's
Surprise Me button picks from that cuisine's available dishes.
Favorites can be toggled from cuisine cards or recipe pages and persist across
reloads; the Favorites page supports removing saved dishes.

Stop the development server with Ctrl+C in the terminal.

To check a production build, run `npm run build`; Vite writes the output to
`dist/`.