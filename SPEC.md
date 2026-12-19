# Cozy farmhouse cookbook: build spec

A digital cookbook with 1,000+ recipes and a cozy pixel-art farm-game look (the mood of
Stardew Valley: warm wood panels, parchment, chunky pixels, seasons, item slots).
**All art is original.** Never copy or download Stardew Valley assets, sprites, fonts,
logos, characters or place names. Do not put any person's name in the site.

## Hard rules
- Static site. Must work by double-clicking `index.html` (file://). So: classic `<script>`
  tags, no ES modules in the browser, no `fetch` of local files, no build step, no CDN.
- Everything hangs off one global, `window.CB`. Each file starts `window.CB = window.CB || {};`
- Offline-capable except TheMealDB photos, which are hotlinked and must fall back to a pixel icon.
- Recipe text is untrusted: insert with textContent, never innerHTML. Links only if http(s).
- Vanilla JS, evergreen browsers. Works at 360px wide up to desktop. Keyboard accessible,
  visible focus, AA contrast for text, respects prefers-reduced-motion.
- Only edit files you own. If you need something from another owner, message them or report it.
- Machine: Windows, Node 24, no Python. Microsoft Edge is at
  `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` (headless screenshots OK;
  use your own --user-data-dir in the scratchpad; only stop processes you started).
- Keep commands quick; run independent slow pieces in parallel. Scratch files go in the
  scratchpad, not the project.

## Owners
| Owner | Files |
|---|---|
| data | `tools/build-data.mjs`, `tools/check-data.mjs`, `js/data/recipes.js`, `images/recipes/`, `CREDITS.md` |
| engine | `js/engine.js`, `js/store.js`, `tests/*.test.mjs` |
| art | `js/sprites.js`, `js/scene.js`, `sprites-preview.html` |
| ui | `index.html`, `css/*.css`, `js/app.js` (may split to `js/ui-*.js`), `fonts/` |

Script order: data/recipes.js, sprites.js, scene.js, store.js, engine.js, (ui-*.js), app.js.

## Data contract (`js/data/recipes.js`)
`CB.DATA = { version: 1, recipes: Recipe[], ingredients: Ingredient[] }`

Recipe:
```
id            string, stable and unique, url-safe ("mdb-53094", "pd-butter-cake")
title         string
source        "mealdb" | "public-domain"
sourceUrl     string | null    original recipe link (http/https only)
author        string | null
image         string | null    https URL or relative path
video         string | null
intro         string           may be ""
cuisine       string | null    "Italian"; normalised, display-ready
type          one of TYPES
feels         string[]         1-4 of FEELS
diets         string[]         subset of DIETS, only when confidently true from ingredients
prepMin, cookMin   number | null   stated by the source only
totalMin      number | null    stated, or estimated from step text
timeEstimated boolean
servings      number | null
difficulty    1 | 2 | 3
ingredients   [{ text, key, amount, unit, name, group }]
              text = full original line; key = Ingredient.key or null; amount = number|null;
              unit = string|""; name = line without amount; group = heading or ""
steps         string[]         clean, no numbering, no markdown
icon          string           one of ICONS
```
Ingredient: `{ key:"chicken", label:"Chicken", category, count, icon }`, sorted by count desc.
category: meat seafood dairy vegetable fruit grain spice pantry sweet nut drink other.
Keys are canonical: "Egg Plants"/"aubergine" -> eggplant, "chicken breasts" -> chicken,
"spring onions"/"scallions" -> green-onion. Aim for 250-450 useful keys, each used at least twice
where possible. "chicken stock" is not chicken; "coconut milk" is not milk; "butternut" is not butter.

TYPES: breakfast, main, soup, salad, side, pasta, bread, dessert, snack, drink, sauce
FEELS: cozy, fresh, spicy, indulgent, quick, hearty, sweet, light, comfort, fancy, adventurous, party
DIETS: vegetarian, vegan, gluten-free, dairy-free, nut-free
ICONS: chicken beef pork lamb fish shrimp egg cheese milk bread rice pasta noodles soup stew
  curry salad burger pizza taco sandwich pie cake cookie icecream pudding chocolate candy
  pancake donut fruit apple berry lemon carrot potato tomato mushroom corn pumpkin pepper onion
  garlic eggplant leafy bean nut honey jam coffee tea juice sauce skewer dumpling sushi
  shellfish herb spice oil flour sugar pot

## Engine contract
`CB.engine`
- `init(data)` builds indexes.
- `search(q) -> Recipe[]`, where q = `{ text, include:[key], exclude:[key], types:[], feels:[],
  cuisines:[], diets:[], maxMin, difficulty:[], favoritesOnly, cookedOnly, hasPhoto, sort }`.
  Every field optional. include = AND, exclude = none of; types/cuisines/difficulty = OR within;
  feels and diets = AND. sort: relevance | name | quickest | fewest | rating | random(seeded by q.seed).
  Text is accent-insensitive, typo-tolerant, matches title > ingredient > cuisine/tags > steps.
- `facets(q) -> { types:{key:n}, feels, cuisines, diets, ingredients, difficulty }` live counts.
- `pantry(keys, {maxMissing}) -> [{recipe, have:[key], missing:[key], score}]`; staples
  (salt, pepper, water, oil) are never counted missing.
- `suggestIngredients(prefix, limit) -> Ingredient[]`; aliases and typos work.
- `similar(id, n) -> Recipe[]`
- `get(id)`, `random(q)`, `daily(date) -> Recipe` (stable per calendar day)
- `scaleIngredient(ing, factor) -> string` nice fractions ("1 1/2 cups"); unscalable text unchanged.
- `shoppingList([{id, factor}]) -> [{category, items:[{key,label,lines:[string],total}]}]`,
  summing only compatible units.
- `timersIn(step) -> [{label, seconds, start, end}]` finds durations in step text.
- search must average under 30ms over 1,300 recipes.

`CB.store` (localStorage; survives missing/corrupt/full storage, falls back to memory)
- `favorites`: has(id) toggle(id) all(); `cooked`: count(id) add(id) all();
  `rating`: get(id) set(id,n); `notes`: get(id) set(id,text); `pantry`: all() toggle(key) clear();
- `plan`: get() -> {mon:[{id,factor}],...sun}; add(day,id,factor) remove(day,index) clear();
- `checked` (shopping ticks): has(key) toggle(key) clear(); `settings`: get(k,default) set(k,v)
- `on(fn)` / `off(fn)` change events `{area}`; `exportJSON()`, `importJSON(str)` validated.
- `progress() -> {xp, level, title, intoLevel, needed, achievements:[{id,name,desc,icon,done,progress,goal}]}`
  original names; level from dishes cooked and cuisines tried.

## Art contract
`CB.sprites`
- `draw(name, {scale=3}) -> HTMLCanvasElement` crisp, aria-hidden. `url(name, scale=1) -> dataURL` cached.
- `has(name)`, `names()`; unknown names draw `pot`.
- All ICONS, plus UI: heart heart-empty star star-empty clock coin book basket calendar dice
  magnifier plus minus check cross arrow-left arrow-right trophy leaf flower sun moon snowflake
  flame timer note chest chef-hat; difficulty uses flame; plus a small original cat and hen
  with 2+ idle frames: `frames(name) -> string[]`.
- Feels: `feel-<name>` for all 12. 16x16 base grid, shared limited palette, dark (not black)
  outline, light from top-left, readable at 2x. Sprites are code (string grids), no image files.
- `frame9(kind) -> dataURL` nine-slice borders: wood, parchment, slot, slot-active, button,
  button-press; documented slice sizes.

`CB.scene`
- `mount(container, {season, time, reducedMotion}) -> {setSeason, setTime, destroy}`
  Animated pixel header: sky, hills, farmhouse kitchen, trees, crops, smoke, drifting particles
  per season (petals, fireflies/pollen, leaves, snow), time morning|day|evening|night.
  Low-res canvas scaled with nearest neighbour; pauses when hidden or off-screen.

## UI contract
Hash routes: `#/` home, `#/recipes?…` browse (filters live in the URL), `#/recipe/<id>`,
`#/pantry`, `#/plan`, `#/shopping`, `#/journal` (favorites, cooked, achievements).
- Home: scene, search, recipe of the day, browse by feel, by type, by popular ingredient, surprise me.
- Browse: search, ingredient include/exclude with autocomplete, type, feel, cuisine, diet, time,
  difficulty, sort, live counts, removable filter chips, incremental rendering. Filters are a
  drawer on mobile.
- Recipe: open cookbook spread; serving scaler, tappable ingredients, steps, timers, favorite,
  rating, notes, add to plan, similar recipes, source credit, print stylesheet, and
  cook mode (one big step at a time, wake lock where available).
- Season and time-of-day control (auto by date, overridable), optional sound off by default
  (WebAudio, synthesised).
- Estimated times show as "about"; diet tags carry a "check labels if you have an allergy" note.
- Credit TheMealDB and the public-domain collection in the footer.
