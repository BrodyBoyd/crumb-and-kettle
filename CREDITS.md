# Credits

## Recipes

**TheMealDB** (https://www.themealdb.com): recipe text, ingredient lists, photos and video links for
every recipe whose id starts with `mdb-`. Photos are loaded from themealdb.com and are not stored in
this project. TheMealDB collects recipes from many cooking sites; where it gives the original page,
the recipe shows a link to it. Recipes and photos belong to TheMealDB and the original authors.
TheMealDB's API terms apply, so check them before using this data commercially.

**Public Domain Recipes** (https://publicdomainrecipes.com) and **Based Cooking**
(https://based.cooking): every recipe whose id starts with `pd-`, and the photos in
`images/recipes/`. Both collections are released into the public domain under the Unlicense
(https://unlicense.org). Nobody has to be credited, but each recipe names its contributor anyway.

## What was changed

`tools/build-data.mjs` tidied the recipes for this site: numbering and stray symbols were removed,
long paragraphs were split into steps, broken characters were repaired, and duplicates and
entries without ingredients or steps were left out. The cooking instructions themselves were not
rewritten.

These were worked out by rules and do not come from the sources: dish type, mood, difficulty, icon,
diet tags, ingredient names used for searching, and any time shown as "about". Diet tags are a
guide only. Always check labels if you have an allergy.
