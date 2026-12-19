// Rules that decide type, feels, cuisine, difficulty and icon. Used by build-data.mjs.
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`]/g, "'");

// Hand corrections found while reviewing samples: { id: {drop:true} | {type, icon, cuisine, feels} }
export const OVERRIDES = {
  'mdb-53076': { drop: true }, // "Bread omelette": the method is only "Make and enjoy"
};
// Title (or title prefix; $ marks an exact title) | type | icon. Every row was checked by reading the recipe.
const BY_TITLE = `
Chicken with saffron, raisins|main|chicken
Beef Banh Mi Bowls|main|beef
Egg Roll in a Bowl|main|pork
Kapsalon|main|potato
Karbonader|main|beef
Montreal Smoked Meat|main|beef
Pastel de Choclo|main|corn
Pastel de Papas|main|pie
Aussie Snags|main|pork
Raspeballer|main|potato
Madombi|side|dumpling
Jamaican Boiled Dumplings|side|dumpling
Jamaican Fried Dumplings|side|bread
Mantu Afghan|main|dumpling
Pierogi|main|dumpling
Sauerkraut pierogi|main|dumpling
Polish patties|main|pork
Falafel Pita Sandwich|main|sandwich
Roasted Eggplant With Tahini|side|eggplant
Purple sprouting broccoli|snack|leafy
Lao Som Pak|side|leafy
Pickled Red Onions|side|onion
Red onion pickle|side|onion
Beef Jerky|snack|beef
Baked brie with sorrel|snack|cheese
Brie wrapped in|snack|cheese
Salt cod tortilla|main|egg
Quesadilla|main|taco
Achiote Oil|sauce|oil
Chicken Liver Pate|snack|sauce
Liver Pate|snack|sauce
Cheese$|snack|cheese
Cream Cheese$|sauce|cheese
Ricotta$|snack|cheese
Greek Yogurt$|breakfast|milk
Ezme|side|tomato
No-knead pizza dough|bread|pizza
Wholemeal Wheat Flour Pizza Dough|bread|pizza
Pizza Dough|bread|pizza
Omelet$|breakfast|egg
Zaatar|sauce|spice
Beetroot latkes|side|potato
Fried calamari|snack|shellfish
Ham croquetas|snack|pork
Jamon & wild garlic croquetas|snack|pork
Colcannon Bake|side|potato
Risengrød|dessert|rice
Spiced cantaloupe|side|fruit
Summer Pistou|soup|soup
Padron peppers|snack|pepper
Spanish tomato bread|snack|bread
Cooked Chickpeas|side|bean
Papas Chorreadas|side|potato
Maque Choux|side|corn
Fish fofos|snack|fish
Pilaf$|side|rice
Griddled aubergines|side|eggplant
Grilled eggplant with coconut|side|eggplant
Grilled corn with|side|corn
Crispy Eggplant|side|eggplant
Drunken beans|side|bean
French Lentils With|side|bean
Molasses Baked Beans|side|bean
Pork rib bortsch|soup|soup
Ribollita|soup|soup
Silken Tofu with|side|bean
Cambodian Stir-fried Morning|side|leafy
Samlar Machu|soup|soup
Flemish Hutsepot|main|stew
Stoemp|side|potato
Shakshouka|breakfast|egg
Chakchouka|breakfast|egg
Vietnamese prawn spiralized|snack|shrimp
Sukuma Wiki|side|leafy
Zapiekanki|snack|sandwich
Golabki|main|leafy
Chicken and Potato Roti|main|curry
Poulet Roti|main|chicken
Steak Tartare|main|beef
Spanish Tortilla|main|egg
Spiced tortilla|main|egg
French Onion Chicken|main|chicken
Frog Legs|main|chicken
Barbados Pepperpot|main|stew
Haft Mewa|dessert|fruit
Breadfruit in Butter Sauce|side|potato
Num E |dessert|candy
Yorkshire Puddings|side|bread
Breadfruit Tacos|main|taco
Callaloo and SaltFish|main|fish
Saltfish and Ackee|main|fish
Feteer Meshaltet|bread|bread
Koulenje|dessert|donut
Chilean Dobladitas|bread|bread
plantain rolls|snack|fruit
Cheese Sticks|snack|cheese
Fainá|bread|bread
Keto Banitsa|breakfast|pie
Fresh sardines|main|fish
Zarangollo|side|egg
Fennels au gratin|side|leafy
Mango chow|snack|fruit
Patatas bravas|side|potato
Air fryer patatas|side|potato
Tofu, greens|main|leafy
Hoisin Tofu|main|leafy
Aubergine & hummus grills|main|eggplant
Avocado dip with new|snack|potato
French mustard sauce porkchops|main|pork
Mustard champ|side|potato
Pâté Chinois|main|pie
Pate Chinois|main|pie
Stovetop Eggplant|main|eggplant
Tahini Lentils|main|bean
Dulce de Leche$|sauce|candy
Manjar|sauce|candy
Grilled Mackerel with Miso|main|fish
Long-cooked Chuck|main|beef
Ratatouille|main|stew
Sticky Porkchops|main|pork
Pan-fried hake|main|fish
Country Crisp|breakfast|chocolate
Dal fry|main|curry
Lakror me|main|pie
Mazurek|dessert|cake
Num Ansom|dessert|rice
Pumpkin Loaves|bread|bread
Southern Biscuits|bread|bread
Caribbean Tamarind|dessert|candy
Crostata|dessert|pie
Ensaimada|dessert|bread
Fritatem|dessert|egg
Casio in|dessert|cheese
Granita|dessert|icecream
Authentic Norwegian Kransekake|dessert|cake
Pan De Yucca|bread|bread
Hveder|bread|bread
Budino Di Ricotta|dessert|pudding
Chorreadas|breakfast|pancake
BeaverTails|dessert|donut
Quarkbällchen|dessert|donut
Kaiserschmarrn|breakfast|pancake
Timbits|dessert|donut
Grostoli|dessert|donut
Castagnole|dessert|donut
Torrijas|dessert|bread
Figgy Duff|dessert|pudding
Spotted Dick|dessert|pudding
Summer Pudding|dessert|pudding
Bolognese Sauce|sauce|sauce
Pasta sauce|sauce|sauce
Spaghetti Sauce|sauce|sauce
Simple Creamy Pasta Sauce|sauce|sauce
Ricotta lasagna filling|sauce|cheese
Turkish rice|side|rice
Macaroni Pudding|dessert|pudding
Salmon noodle wraps|main|fish
Torta de fiambre|main|sandwich
Piri-piri chicken and slaw|main|chicken
Grilled Mac and Cheese Sandwich|main|sandwich
Lasagna Sandwiches|main|sandwich
Banana and oatmeal cookies|dessert|cookie
Oatmeal Cookies|dessert|cookie
Fish pie|main|pie
Honey Teriyaki Salmon|main|fish
Stamppot|main|potato
Ugali|side|corn
Soleier|snack|egg
Red Bean Buns|dessert|bread
Trinxat|side|potato
Pisto con huevos|main|egg
Toad In The Hole|main|pork
Provençal Omelette|main|egg
Shrimp and Grits|main|shrimp
Khmer Banh Xeo|main|pancake
Home-made Mandazi|breakfast|donut
Boxty|breakfast|pancake
Yogurt$|breakfast|milk
Dried tomato & plum|sauce|bread
Roast aubergine with goat|main|eggplant
Garlic Toast|side|bread
Pa Amb Tomaquet|snack|bread
Jamaican Festival|bread|bread
Norwegian Potato Lefse|bread|bread
Lemon juice salad dressing|sauce|lemon
Strawberry Compote|sauce|jam
Hot Chocolate Fudge|dessert|chocolate
Glühwein|drink|juice
Kvass|drink|juice
Dolma Japrak|snack|leafy
Stuffed Grape Leaves|snack|leafy
Korv Stroganoff|main|pork
Tamiya|snack|bean
Tahini short bread|dessert|cookie
Imam bayildi|main|eggplant
Chicken Lollipop|snack|chicken
Meang Nem|snack|leafy
Beef and Oyster pie|main|pie
Matambre a la Pizza|main|beef
Hodge Podge|side|carrot
Choripán|main|sandwich
Chicken Biscuit Potpie|main|pie
Cottage Cheese And Feta|main|pepper
Mushroom & Chestnut Rotolo|main|pasta
Farci tomatoes|main|tomato
Migas$|main|bread
Batter Pudding|dessert|pudding
Anzac|dessert|cookie
Peanut Butter$|sauce|nut
Croutons|side|bread
Prahok Ktis|main|pork
Vietnamese veg parcels|snack|leafy
Japanese Katsudon|main|pork
Barbecue pork buns|snack|dumpling
Apam balik|breakfast|pancake
Tall Skoleboller|dessert|bread
Lao Naem Khao|salad|salad
`.trim().split('\n').map((l) => { const [t, type, icon] = l.split('|'); return { t: fold(t.replace('$', '')), exact: t.endsWith('$'), type, icon }; });
const override = (r) => {
  const t = fold(r.title);
  const m = BY_TITLE.filter((o) => (o.exact ? t === o.t : t.startsWith(o.t))).sort((a, b) => b.t.length - a.t.length)[0];
  return { ...(m ? { type: m.type, icon: m.icon } : {}), ...(OVERRIDES[r.id] || {}) };
};

/* ---------- cuisine ---------- */
const COUNTRY = {
  'United Kingdom': 'British', Spain: 'Spanish', 'United States': 'American', Turkey: 'Turkish', France: 'French', China: 'Chinese', Jamaica: 'Jamaican', Poland: 'Polish', Thailand: 'Thai', Vietnam: 'Vietnamese', Canada: 'Canadian', Italy: 'Italian', Norway: 'Norwegian', Dominica: 'Dominican', Cambodia: 'Cambodian', India: 'Indian', Australia: 'Australian', Netherlands: 'Dutch', Colombia: 'Colombian', Algeria: 'Algerian', 'Saudi Arabia': 'Saudi Arabian', Albania: 'Albanian', Brazil: 'Brazilian', Argentina: 'Argentinian', Venezuela: 'Venezuelan', Japan: 'Japanese', Bulgaria: 'Bulgarian', 'Cayman Islands': 'Caymanian', Chile: 'Chilean', Denmark: 'Danish', Uruguay: 'Uruguayan', Croatia: 'Croatian', Egypt: 'Egyptian', Philippines: 'Filipino', Greece: 'Greek', Ireland: 'Irish', Malaysia: 'Malaysian', Afghanistan: 'Afghan', Barbados: 'Barbadian', 'Costa Rica': 'Costa Rican', Portugal: 'Portuguese', Tunisia: 'Tunisian', Belgium: 'Belgian', Russia: 'Russian', Ukraine: 'Ukrainian', Mexico: 'Mexican', Morocco: 'Moroccan', Aruba: 'Aruban', Botswana: 'Botswanan', Cuba: 'Cuban', Estonia: 'Estonian', Syria: 'Syrian', Kenya: 'Kenyan', 'Antigua and Barbuda': 'Antiguan', Armenia: 'Armenian', Austria: 'Austrian', Laos: 'Lao', Slovakia: 'Slovak', Andorra: 'Andorran', Bangladesh: 'Bangladeshi', Angola: 'Angolan', Azerbaijan: 'Azerbaijani', Bahamas: 'Bahamian',
};
const TAGCUISINE = {
  italian: 'Italian', american: 'American', mexican: 'Mexican', french: 'French', indian: 'Indian', russian: 'Russian', spanish: 'Spanish', portuguese: 'Portuguese', japanese: 'Japanese', chinese: 'Chinese', turkish: 'Turkish', swiss: 'Swiss', german: 'German', english: 'British', british: 'British', scottish: 'British', welsh: 'British', thai: 'Thai', greek: 'Greek', dutch: 'Dutch', brazilian: 'Brazilian', austrian: 'Austrian', ukrainian: 'Ukrainian', lebanese: 'Lebanese', irish: 'Irish', finnish: 'Finnish', filipino: 'Filipino', belgian: 'Belgian', argentinian: 'Argentinian', tunisian: 'Tunisian', swedish: 'Swedish', peruvian: 'Peruvian', australian: 'Australian', vietnamese: 'Vietnamese', venezuelan: 'Venezuelan', uzbek: 'Uzbek', romanian: 'Romanian', polish: 'Polish', palestinian: 'Palestinian', 'new zealand': 'New Zealand', korean: 'Korean', moroccan: 'Moroccan', hungarian: 'Hungarian', indonesian: 'Indonesian', malaysian: 'Malaysian', singaporean: 'Singaporean', canadian: 'Canadian', quebec: 'Canadian', quebecois: 'Canadian', pennsylvania: 'American', texan: 'American', southern: 'American', cajun: 'American', danish: 'Danish', norwegian: 'Norwegian', maltese: 'Maltese', chilean: 'Chilean', cuban: 'Cuban', jamaican: 'Jamaican', egyptian: 'Egyptian', iranian: 'Persian', persian: 'Persian', israeli: 'Israeli', czech: 'Czech', slovak: 'Slovak', serbian: 'Serbian', croatian: 'Croatian', bulgarian: 'Bulgarian', colombian: 'Colombian', yucatecan: 'Mexican', 'tex-mex': 'American', syrian: 'Syrian', georgian: 'Georgian', armenian: 'Armenian', lithuanian: 'Lithuanian', latvian: 'Latvian', estonian: 'Estonian', ethiopian: 'Ethiopian', nigerian: 'Nigerian', dominican: 'Dominican', bavarian: 'German', catalan: 'Spanish', sicilian: 'Italian', tibetan: 'Tibetan', nepali: 'Nepali', 'south african': 'South African', asian: 'Asian', 'middle eastern': 'Middle Eastern', mediterranean: 'Mediterranean',
};
export function cuisineOf(r) {
  const o = override(r).cuisine;
  if (o !== undefined) return o;
  const { country, tags } = r.hints;
  if (country) return COUNTRY[country] || null;
  const hit = tags.filter((t) => TAGCUISINE[t]).map((t) => TAGCUISINE[t]);
  const specific = hit.find((c) => !['Asian', 'Middle Eastern', 'Mediterranean'].includes(c));
  if (specific) return specific;
  const title = fold(r.title);
  for (const [k, v] of Object.entries(TAGCUISINE)) if (new RegExp(`\\b${k}\\b`).test(title) && !/french (?:fr|toast|onion)|english muffin|spanish onion/.test(title)) return v;
  return hit[0] || null;
}

/* ---------- type ---------- */
const DRINK = /\b(?:smoothies?|lassi|tea|coffee|lemonade|cocktail|punch|milkshake|shake|egg ?nog|mead|kombucha|kefir|ayran|horchata|agua fresca|mojito|margarita|sangria|juice|cider|hot chocolate|drink|beverage|latte|chai|glogg|gluhwein|mulled|sorrel drink|pina colada|daiquiri|spritz|liqueur|limoncello|kvass|atole|champurrado|frappe|cordial|wine|beer|sahlab|salep|yolk milk|golden milk|ginger ale|cold brew|punsch|toddy|sour\b(?= cocktail)|caipirinha|switchel|shrub|syllabub drink|posset|borscht drink|almond milk|oat milk|soy milk)\b/;
const SOUP = /\b(?:soups?|chowder|bisque|broth|borscht|borsch|borshch|barszcz|gazpacho|minestrone|pho|ramen|stock|consomme|laksa|harira|caldo|sopa|salmorejo|ajo blanco|vichyssoise|goulash soup|menudo|pozole|cullen skink|shchi|solyanka|rassolnik|ukha|tom yum|tom kha|chorba|shorba|avgolemono|callaloo soup|congee|zurek|rosol|miso soup|bun bo hue|aljotta|noodle soup|caldillo|cazuela|ajiaco|sancocho|okroshka|shurpa|kharcho|bouillabaisse|egg drop|soto|kapusniak|fasolada|caldo verde|chupe|tarator|leberkloss\w*|krupnik|erwtensoep|snert)\b/;
const SALAD = /\b(?:salads?|salade|salat|tabbouleh|tabouleh|fattoush|coleslaw|slaw|nicoise|caprese|olivier|shopska|ceviche|larb|som tam|panzanella|waldorf|salata|fiambre|poke)\b/;
const SAUCE = /\b(?:sauce|gravy|pesto|salsa|chutney|ketchup|mayonnaise|mayo|dressing|vinaigrette|dip|hummus|houmous|guacamole|tzatziki|aioli|relish|jam|jelly|marmalade|butter(?=$| \()|spread|paste|marinade|rub|seasoning|spice mix|syrup|chimichurri|baba ?gh?anoush|tapenade|raita|bechamel|hollandaise|ragu|marinara|bolognese sauce|chili oil|garam masala|curry powder|curry paste|harissa|compote|sofrito|alfredo sauce|pico de gallo|pate|toum|muhammara|ajvar|mustard|horseradish|glaze|frosting|icing|ganache|dulce de leche|custard sauce|tahini|zhoug|matbucha|romesco|mojo|ghee|lard|yogurt sauce)\b/;
const NOTSAUCE = /\b(?:in|with|and|on|&|w\/)\b.*\b(?:sauce|gravy|pesto|salsa|chutney|dip|butter|jam|glaze|syrup|dressing|ragu|hollandaise|relish|frosting|icing|mayonnaise|custard|spread|marinade|mustard|horseradish|raita|chimichurri|compote|vinaigrette|marmalade|aioli|tzatziki|romesco|dulce de leche|hummus|tapenade|guacamole|seasoning|paste|jelly|tahini|lard|mayo)\b/;
const PASTA = /\b(?:pasta|spaghetti|macaroni|mac (?:and|n|&|'n'?) ?cheese|mac'?n'?cheese|lasagn[ae]|penne|linguine|fettuccine|fettucine|tagliatelle|rigatoni|ravioli|tortellini|carbonara|bolognese|gnocchi|cannelloni|orzo|ziti|mostaccioli|farfalle|fusilli|alfredo|cacio e pepe|aglio|pastitsio|puttanesca|pappardelle|orecchiette|vermicelli|bucatini|amatriciana|paccheri|cannoli pasta|spatzle|spaetzle|kasespatzle|noodles?|pad thai|pad see ew|pad kee mao|chow mein|lo mein|yakisoba|yakiudon|udon|soba|singapore noodles|chop suey|pancit|dan dan|japchae|hokkien|kuaytiaw|timballo|pasticcio|alpine macaroni|alplermagronen|fideua|bigoli|koshari|kushari|pierogi lasagne|mee goreng|bami|shirataki|mie goreng|biang|manti pasta)\b/;
const BREAD = /\b(?:breads?|baguettes?|focaccia|ciabatta|naan|roti|chapati|pita|buns?|rolls?|loaf|brioche|bagels?|sourdough|flatbreads?|tortillas?|bannock|scones?|biscuits(?= and gravy)|challah|pretzels?|lavash|cornbread|johnny ?cakes?|arepas?|simit|pide|paratha|pizza dough|soda bread|damper|farls?|crumpets?|lefse|bolo do caco|english muffins|pao de queijo|cheese bread|bara brith|stollen|babka|gozleme|fougasse|rugbrod|injera|bazlama|festival|bakes|coco bread|floats|hallulla|marraquetas?|sopaipillas?|pan de \w+|parotta|khachapuri|lepinja|pogacha|potato cakes bread|yeast dough|dough|starter|croutons?|zopf|leipajuusto bread|ekmek|barm)\b/;
const NOTBREAD = /\b(?:spring|egg|summer|sushi|cabbage|chicken|beef|pork|sausage|lobster|stuffed|meat|veal|fish|swiss|turkey|bean|lamb|steak|rice paper|lumpia|stromboli|cinnamon|custard|chocolate|chelsea|cream|meringue|jam|chorizo|bao|steamed|pudding|sandwich|soup|salad|banana|courgette|zucchini|pumpkin|french|gingerbread|ginger|date|nut|nutella|apple|filled|tuna|egg drop|shakshuka|casserole|hot dog|burger|sesame chicken|soup|pizza|pita pizza|shortbread|dulce|fig|cauliflower|cucumber|tempura|fajita|parker|ham)\b.*\b(?:rolls?|buns?|bread|loaf|tortillas?|biscuits?|dough|pretzels?|pita|brioche|scones?)\b|\bbread (?:and butter )?(?:pudding|sauce|omelette)\b|\bbread ?crumb|rolled|roulade|dough ?nuts?|tortilla (?:soup|espanola|chips|de patatas)|spanish tortilla|\brolls? (?:with|in a bowl)|cookie dough|meatloaf|pita (?:with|chips)/;
const DESSERT = /\b(?:cakes?(?! salad)|cupcakes?|cheesecakes?|cookies?|brownies?|blondies?|ice ?cream|sorbets?|gelato|puddings?|mousse|tiramisu|panna cotta|creme brulee|crumble|cobbler|crisp|tarts?|tartlets?|pie|pavlova|meringues?|fudge|toffee|brittle|caramels?|truffles?|baklava|donuts?|doughnuts?|churros?|eclairs?|profiteroles?|strudel|macarons?|macaroons?|shortbread|flapjacks?|trifle|custard|flan|halva|brigadeiros?|beijinho|gulab|kheer|semolina pudding|parfait|fools?|eton mess|danish|turnover|popsicles?|marshmallows?|candy|candied|sponge|gateau|torte|clafoutis|souffle|blancmange|gingerbread|lebkuchen|biscotti|amaretti|madeleines?|financiers?|speculaas|stroopwafels?|alfajores|polvorones?|chocolate|muffins?|snickerdoodles?|whoopie|tres leches|rice krispies|compote|beignets?|fritters?(?= with sugar)|kanafeh|knafeh|basbousa|maamoul|dessert|sweet(?:s| rolls?)|rocky road|dumplings sweet|paskha|kissel|kutia|syrniki|zeppole|cannoli|crepes suzette|banana bread|desert roses|rocher|sticky toffee|jam roly|spotted dick|baked alaska|bakewell|battenberg|parkin|nanaimo|butter tart|dulce|cinnamon rolls?|cinnamon buns?|pastel de nata|kugelhopf|financier|bonbons?|energy balls)\b/;
const SAVPIE = /\b(?:chicken|beef|steak|pork|meat|fish|shepherd'?s?|shepherds|cottage|kidney|lamb|turkey|salmon|cheese and|onion|leek|tomato|spinach|pot pie|tourtiere|corned|potato|vegetable|crab|fish cakes?|fishcakes?|rice cakes?|crab cakes?|potato cakes?|mushroom|duck|ham|bacon|egg|tuna|sardine|shrimp|prawn|black pudding|yorkshire|pease|stilton|feta|broccoli|cauliflower|kale|courgette|zucchini|asparagus|tamale|frito|homity|pizza|hot ?dog|savou?ry|haggis|sausage|blood|corn|tofu|cod|scallion|turnip|radish|bean|noodle|rabbit|venison|goat|seafood|quiche|lentil|beetroot|smoked|burger|pastel de choclo|pastel|empanada|coulibiac|cucumber|daikon|parmesan)\b/;
const BREAKFAST = /\b(?:breakfast|pancakes?|waffles?|porridge|oatmeal|omelett?es?|omlettes?|scrambled|granola|muesli|french toast|fry[- ]?up|shakshuka|eggs benedict|kedgeree|crepes?|blini|blinis?|hash(?: browns?)?|frittata|overnight oats|congee breakfast|syrniki|huevos|chilaquiles|menemen|boiled eggs?|fried eggs?|poached eggs?|eggs? in|grits|toad|egg muffins?|avocado toast|bubble and squeak|eggs? on toast|poffertjes|dutch baby|sunny|tattie scones?|drop scones?|arepas? de huevo|hagelslag|full english|egg (?:sandwich|and cheese)|acai|smoothie bowl|egg salad sandwich|ful medames|cilbir|eggs)\b/;
const SNACK = /\b(?:samosas?|spring rolls?|egg rolls?|nachos?|wings|popcorn|chips|crisps|crackers?|bruschetta|crostini|canapes?|vol-?au-?vents?|sausage rolls?|empanadas?|pakoras?|bhajis?|fritters?|croquettes?|kroket(?:ten)?|bitterballen|tapas|sliders?|jalapeno poppers|pigs in blankets|devill?ed eggs|stuffed mushrooms|mozzarella sticks|onion rings|tempura|falafel|dumplings?|gyoza|wontons?|dim sum|pierogi|pasties|pasty|arancini|rissois|snacks?|bites|poppers|nuts|jerky|quesadillas?|blooming onion|gougeres?|borek|burek|boreks|briouats?|fatayer|taquitos?|summer rolls?|rice paper rolls?|salt cod tortilla|cod fritters|accras?|akkra|bakes|puffs|toast(?:ies?|ed sandwich)?|pintxos|skewers? appetizer|scotch eggs?|pickled|pickles|blinis? caviar|tostones|patacones|corn dogs?|energy|trail mix|roasted chickpeas|appetizers?|tequenos?|sigara|coxinha|pastel(?:itos)?|doubles|patties|patty|bolinhos?|bunuelos|pasteles|kibbeh|stuffed vine leaves|dolma|mussels escabeche|chicharron(?:es)?|panelle|goi cuon|lumpia|banh xeo|buffalo)\b/;
const SIDE = /\b(?:fries|mashed|mash|roast(?:ed)? (?:potato(?:es)?|carrots?|vegetables?|garlic|cauliflower|broccoli|brussels?|parsnips|beets?|fennel|asparagus|peppers?)|side|baked beans|refried beans|rice and peas|pilaf|pilau|coconut rice|fried plantains?|plantains?|sauerkraut|kimchi|braised (?:red )?cabbage|gratin|dauphinoise|boulangere|potato(?:es)? (?:wedges|gratin)|yorkshire puddings?|stuffing|creamed (?:corn|spinach)|corn on the cob|glazed carrots|green beans?|mexican rice|spanish rice|sushi rice|basic rice|boiled|steamed (?:rice|broccoli|vegetables)|polenta|rosti|colcannon|champ|duchess|hasselback|patatas bravas|coucous|couscous|fondant|stir[- ]?fried (?:bok|cabbage|greens|morning)|greens|moros|gallo pinto|tabouli|rice$|beans$|potatoes$|cabbage$|asparagus$|mushrooms$|carrots$|zucchini$|broccoli$|funchi|fungi|cou-?cou|pap$|sadza|ugali|fufu|dumplings side)\b/;
const MEATKEYS = ['chicken', 'beef', 'ground-beef', 'veal', 'pork', 'lamb', 'goat', 'duck', 'turkey', 'game', 'liver', 'oxtail', 'sausage', 'chorizo', 'corned-beef', 'ham', 'bacon'];
const FISHKEYS = ['fish', 'salmon', 'tuna', 'trout', 'mackerel', 'sardine', 'shrimp', 'squid', 'mussel', 'clam', 'scallop', 'oyster', 'crab', 'salt-cod', 'smoked-fish', 'seafood-mix'];
const SWEETKEYS = ['sugar', 'brown-sugar', 'powdered-sugar', 'honey', 'maple-syrup', 'syrup', 'condensed-milk', 'chocolate', 'chocolate-chips', 'cocoa', 'caramel', 'jam', 'vanilla', 'vanilla-sugar', 'marshmallow', 'nutella', 'candy', 'biscuit'];

function typeOf(r, h, t, keys) {
  const tags = h.tags, tag = (...x) => x.some((y) => tags.includes(y));
  const c = h.category;
  const has = (...k) => k.some((x) => keys.has(x));
  const meaty = has(...MEATKEYS) || has(...FISHKEYS);
  const sweet = has(...SWEETKEYS) && !meaty && !has('garlic', 'onion', 'pepper', 'stock', 'chicken-stock', 'soy-sauce', 'cumin');
  if (DRINK.test(t) && !/\b(?:braised|chicken|beef|pork|cake|pudding|sauce|ham|can|cookies?|ribs?|battered|muffins?|bread|soup|eggs?|stew|mussels|pie|jelly|loaf|tiramisu|brisket|tea ?cakes?|rabbit|fish|sausages?|mousse|bao|buns?|in )\b/.test(t.replace(/lemonade|juice/, '')) && c !== 'Beef' && c !== 'Seafood') return 'drink';
  if (tag('drink', 'alcohol', 'liquor', 'cocktail') && !meaty && !tag('sauce', 'dessert', 'cake')) return 'drink';
  if (SOUP.test(t) && !/cream of .* soup (?:casserole|chicken)|stock ?pot|dessert/.test(t)) return /^(?:\w+ )?(?:stock|broth)$/.test(t) ? 'sauce' : 'soup';
  if (SALAD.test(t) && !/salad dressing|sandwich|wraps?|burger|tacos/.test(t)) return 'salad';
  if (/salad dressing/.test(t)) return 'sauce';
  if (c === 'Dessert') {
    if (BREAD.test(t) && !NOTBREAD.test(t) && !DESSERT.test(t) && !sweet) return 'bread';
    if (/\bpancakes?|waffles?|crepes?|french toast\b/.test(t) && !/cake(?!s?\b)/.test(t)) return 'breakfast';
    return 'dessert';
  }
  if (c === 'Breakfast') return BREAD.test(t) && !NOTBREAD.test(t) ? 'bread' : /\b(?:cookies?|cake(?!s)|biscuits)\b/.test(t) && !BREAKFAST.test(t) ? 'dessert' : 'breakfast';
  if (PASTA.test(t) && !/pastry|sauce for|noodle soup|(?:with|and) (?:egg )?noodles?$|pudding/.test(t)) return 'pasta';
  if (c === 'Pasta') return 'pasta';
  if (tag('cake', 'cookies', 'icecream', 'dessert', 'pudding', 'biscuit') && !meaty && !/\bbread\b/.test(t) && !BREAKFAST.test(t)) return 'dessert';
  if (BREAKFAST.test(t) && !/potato pancakes?|scallion|spring onion|onion pancake|hash(?:ed)? (?:beef|corned)|chicken|fry up stir|scotch|deviled|devilled|pork|beef|curry|\bhash potato/.test(t)) return 'breakfast';
  if (SAUCE.test(t) && !NOTSAUCE.test(t) && !(c && c !== 'Side' && c !== 'Miscellaneous' && c !== 'Vegetarian' && c !== 'Vegan' && c !== 'Starter') && !/cake|cookies?|chicken|meatballs?|pork (?:in|with)|beef|shrimp|prawn|roll|sandwich|bread|chicken|fish|tart|pudding|beans?\b|noodles/.test(t)) return 'sauce';
  if (tag('sauce', 'spread', 'jam') && !meaty && !/bread|chicken/.test(t)) return 'sauce';
  if (DESSERT.test(t) && !SAVPIE.test(t) && !meaty && !(c === 'Side' && !sweet)) return 'dessert';
  if (BREAD.test(t) && !NOTBREAD.test(t) && !meaty && !/pizza(?! dough)|sandwich/.test(t)) return 'bread';
  if ((tag('bread', 'sourdough') || (tag('dough'))) && !meaty && !tag('pizza')) return 'bread';
  if (SNACK.test(t) && !/curry|stew|casserole|chicken and dumplings|burger|dinner|buffalo chicken (?:mac|pasta)|dumplings? (?:stew|soup)|with dumplings|salmon (?:patt)/.test(t)) return 'snack';
  if (c === 'Starter') return 'snack';
  if (tag('breakfast') && !tag('supper', 'dinner', 'lunch')) return 'breakfast';
  if (tag('salad')) return 'salad';
  if (tag('soup') && !/stew|curry/.test(t)) return 'soup';
  if (tag('pasta')) return 'pasta';
  if (tag('snack') && !tag('supper')) return 'snack';
  if ((c === 'Side' || tag('side')) && !has('chicken', 'beef', 'ground-beef', 'lamb', 'goat', 'duck', 'turkey')) return sweet && DESSERT.test(t) ? 'dessert' : 'side';
  if (c === 'Side' || tag('side')) return SIDE.test(t) ? 'side' : 'main';
  if (c === 'Vegetarian' || c === 'Vegan' || c === 'Miscellaneous' || !c) {
    if (SIDE.test(t) && !meaty && !/curry|stew|casserole|burger|stuffed|chili|pie\b|bake\b/.test(t)) return 'side';
    if (sweet && !has('rice', 'potato', 'tofu') && (DESSERT.test(t) || tag('sweet', 'baking') || has('flour', 'cream', 'self-raising-flour') || r.ingredients.length < 8)) return 'dessert';
  }
  return 'main';
}

/* ---------- icon ---------- */
const ICON_TITLE = [
  ['burger', /burger|sliders?\b|sloppy joe/], ['pizza', /pizza|calzone|flammkuchen|stromboli/], ['taco', /taco|burrito|fajita|quesadilla|enchilada|tostada|nachos|tamale|chimichanga|tortilla(?! espa)/],
  ['sushi', /sushi|onigiri|sashimi|maki\b|poke\b/], ['dumpling', /dumpling|gyoza|wonton|pierogi|ravioli|dim sum|\bbao\b|momo\b|samosa|empanada|pelmeni|khinkali|potsticker|manti|knodel|kibbeh/],
  ['skewer', /skewer|kebab|kebap|kabob|satay|souvlaki|shashlik|yakitori|kofta|kofte|brochette|espetada|anticucho|cevapi/],
  ['sandwich', /sandwich|panini|toastie|\bsub\b|wrap|gyro|shawarma|croque[- ]?m|banh mi|hoagie|reuben|francesinha|hot ?dog|bocadillo|toast\b|chivito|pita with|medianoche|cubano|smorrebrod|bruschetta|crostini|doner|butty/],
  ['pancake', /pancake|waffle|crepe|blini|poffertjes|dutch baby|syrniki|flapjack/], ['donut', /donut|doughnut|beignet|churro|zeppole|oliebol|berliner|fritters? (?:dough)/],
  ['icecream', /ice ?cream|sorbet|gelato|semifreddo|popsicle|sundae|frozen yogurt|parfait/], ['cookie', /cookie|biscuit|biscotti|shortbread|macarons?\b|macaroon|gingerbread|snickerdoodle|speculaas|lebkuchen|alfajor|flapjacks|amaretti|polvoron/],
  ['pudding', /pudding|custard|flan\b|mousse|panna cotta|brulee|trifle|jelly|kheer|posset|syllabub|eton mess|fool\b|quindim|tiramisu|blancmange|kissel|bavarois/],
  ['curry', /\b(?:curry|curried|\w*masala|vindaloo|korma|tikka|jalfrezi|rogan|dal|daal|dahl|dhal|rendang|bir[iy]y?ani|madras|bhuna|balti|saag|chole|rajma|panang|massaman)\b/],
  ['soup', /soup|chowder|bisque|broth|borsch|ramen|pho\b|consomme|laksa|gazpacho|minestrone|harira|stock\b|caldo|barszcz|\bzurek/],
  ['stew', /stew|pepperpot|hutsepot|goulash|casserole|hotpot|hot ?pot|chili\b|chilli con|tagine|tajine|ragout|cassoulet|bourguignon|gumbo|stroganoff|feijoada|pot roast|bredie|daube|fricassee|adobo|stovies|bigos|jambalaya|ratatouille|braise|blanquette|carbonnade|estofado|guiso|ropa vieja|navarin/],
  ['salad', /salad|slaw|tabb?ou?leh|fattoush|ceviche/],
  ['cake', /cake(?!s? with (?:fish|crab))|brownie|gateau|torte|muffin|cupcake|sponge|parkin|babka|blondie|pavlova|roulade|lamington|stollen|panettone|basbousa|meringue/], ['chocolate', /chocolate|brigadeiro|fudge|truffle(?! oil)|cocoa/], ['candy', /candy|caramel|toffee|brittle|marshmallow|beijinho|halva|nougat|turkish delight|praline|fudge/],
  ['pie', /\bpies?\b|\btarts?\b|tartlet|\btarta?e?\b|quiche|banitsa|strudel|galette|pasty|pasties|wellington|tourtiere|cobbler|crumble|baklava|borek|burek|turnover|clafoutis|pastilla|knafeh|kanafeh|pastry|vol-au/],
  ['noodles', /noodle|chow mein|lo mein|pad thai|pad see|\budon|soba\b|yakisoba|pancit|vermicelli|fideua|mee\b|mie\b/], ['pasta', /pasta|spaghetti|macaroni|mac .{0,5}cheese|lasagn|penne|linguine|fettuc|tagliatelle|rigatoni|tortellini|carbonara|bolognese|gnocchi|cannelloni|ziti|mostaccioli|farfalle|fusilli|alfredo|pastitsio|orzo/],
  ['coffee', /coffee|latte|espresso|cappuccino/], ['tea', /\btea\b|chai|matcha/],
  ['jam', /\bjam\b|marmalade|chutney|jelly|preserve|compote/], ['honey', /\bhoney\b(?! (?:garlic|mustard|soy|bbq|glazed|chicken))/], ['sauce', /sauce$|\bsauce\b(?=[^a-z]*$)|gravy|pesto|salsa|ketchup|mayo|dressing|\bdip\b|hummus|guacamole|tzatziki|aioli|chimichurri|vinaigrette|marinade|alfredo/],
  ['bread', /bread|baguette|focaccia|ciabatta|naan|roti|chapati|pita|\bbuns?\b|\brolls?\b|\bloaf|brioche|bagel|sourdough|scone|pretzel|dough|arepa|johnny|crumpet|bannock/],
  ['rice', /\brice\b|risotto|paella|pilaf|pilau|fried rice|jollof|arroz|congee|plov|nasi/], ['shrimp', /shrimp|prawn|camarones|gambas/], ['shellfish', /lobster|crab|mussel|clam|oyster|scallop|squid|octopus|calamari|conch|seafood/],
  ['fish', /fish|salmon|tuna|cod\b|trout|mackerel|sardine|haddock|anchov|herring|bacalhau|tilapia|sea bass|snapper|hake|pollock|carp|kedgeree|eel\b/],
  ['egg', /\beggs?\b|omelet|frittata|shakshuka|huevos|tortilla esp|scrambled|menemen|meringue|hollandaise/],
  ['mushroom', /mushroom/], ['eggplant', /eggplant|aubergine|moussaka|baba gh?anoush|parmigiana|parmesan eggplant/], ['potato', /potato|patatas?\b|papas\b|fries|chips|rosti|latke|mash|poutine|gnocchi|hash|gratin|tartiflette|raclette/],
  ['corn', /corn\b|polenta|elote|grits|funchi/], ['pumpkin', /pumpkin|squash/], ['bean', /beans?\b|lentil|chickpea|falafel|peas\b|refried|edamame|cassoulet/], ['cheese', /cheese|fondue|halloumi|paneer|mozzarella|ricotta|saganaki/],
  ['chicken', /chicken|poulet|pollo|turkey|duck|coq au|wings|schnitzel chicken|yakitori|quail|\bjerk\b(?! beef)/], ['lamb', /lamb|mutton|goat|rabbit|venison/], ['pork', /pork|bacon|ham\b|ribs|sausage|chorizo|carnitas|gammon|pulled|schnitzel|porchetta|bratwurst|snags/], ['beef', /beef|steak|meatballs?|meat ?loa(?:f|ves)|brisket|oxtail|bulgogi|veal|asado|bitok|bobotie|picadillo/],
  ['apple', /apple/], ['berry', /berr(?:y|ies)|cherry|cherries/], ['lemon', /lemon|lime\b|orange|citrus/], ['tomato', /tomato/], ['onion', /onion|leek|shallot/], ['garlic', /garlic/], ['pepper', /pepper|chil[li]/], ['carrot', /carrot/], ['leafy', /cabbage|spinach|kale|greens|lettuce|broccoli|cauliflower|sauerkraut|kimchi|asparagus|zucchini|courgette|sprouts|okra|cucumber|pickle|fennel|artichoke|beet/],
  ['nut', /nuts?\b|almond|pecan|walnut|peanut/], ['fruit', /banana|mango|fruit|peach|pear\b|pineapple|plum|rhubarb|coconut|plantain|fig\b/], ['milk', /milk|yogh?urt|kefir|lassi|ayran|cream$|butter$/], ['spice', /seasoning|spice|rub\b|masala|powder/], ['oil', /\boil\b/], ['herb', /herb|basil|parsley/],
];
const TYPE_ICONS = { // which title icons make sense first for a type
  drink: ['coffee', 'tea', 'milk'], dessert: ['icecream', 'cookie', 'pancake', 'donut', 'cake', 'pie', 'pudding', 'chocolate', 'candy', 'bread'], bread: ['pizza', 'bread', 'cake'], soup: ['soup'], salad: ['salad'], sauce: ['jam', 'sauce', 'oil', 'spice'], pasta: ['noodles', 'pasta'],
};
const TYPE_DEFAULT = { drink: 'juice', dessert: 'cake', bread: 'bread', soup: 'soup', salad: 'salad', sauce: 'sauce', pasta: 'pasta', breakfast: 'egg', side: null, snack: null, main: null };
const PROTEIN_ICON = { chicken: 'chicken', duck: 'chicken', turkey: 'chicken', beef: 'beef', 'ground-beef': 'beef', veal: 'beef', oxtail: 'beef', 'corned-beef': 'beef', liver: 'beef', lamb: 'lamb', goat: 'lamb', game: 'lamb', pork: 'pork', ham: 'pork', sausage: 'pork', chorizo: 'pork', bacon: 'pork', fish: 'fish', salmon: 'fish', tuna: 'fish', trout: 'fish', mackerel: 'fish', sardine: 'fish', 'salt-cod': 'fish', 'smoked-fish': 'fish', shrimp: 'shrimp', squid: 'shellfish', mussel: 'shellfish', clam: 'shellfish', scallop: 'shellfish', crab: 'shellfish', oyster: 'shellfish', 'seafood-mix': 'shellfish' };
function iconOf(r, type, t, keys, ING) {
  for (const i of TYPE_ICONS[type] || []) if (ICON_TITLE.some(([n, re]) => n === i && re.test(t))) return i;
  const order = ICON_TITLE;
  if (type === 'drink') return keys.has('coffee') ? 'coffee' : keys.has('tea') ? 'tea' : keys.has('milk') || keys.has('yogurt') ? 'milk' : 'juice';
  if (['soup', 'salad'].includes(type)) return type;
  if (type === 'pasta') return keys.has('noodle') || keys.has('rice-noodle') ? 'noodles' : 'pasta';
  const FOOD = new Set(['rice', 'shrimp', 'shellfish', 'fish', 'egg', 'mushroom', 'eggplant', 'potato', 'corn', 'pumpkin', 'bean', 'cheese', 'chicken', 'lamb', 'pork', 'beef', 'apple', 'berry', 'lemon', 'tomato', 'onion', 'garlic', 'pepper', 'carrot', 'leafy', 'nut', 'fruit']);
  const isPos = (n) => FOOD.has(n);
  const sorted = [...order.filter(([n]) => !isPos(n)), ...order.filter(([n, re]) => isPos(n) && re.test(t)).sort((a, b) => t.search(a[1]) - t.search(b[1]))];
  const meatFirst = sorted.find(([n, re]) => type === 'main' && ['chicken', 'lamb', 'pork', 'beef', 'fish', 'shrimp', 'shellfish'].includes(n) && re.test(t));
  for (const [n, re] of sorted) {
    if (!re.test(t)) continue;
    if (meatFirst && isPos(n)) return meatFirst[0];
    if (type === 'main' && ['cake', 'pudding', 'chocolate', 'candy', 'cookie', 'icecream', 'jam', 'honey'].includes(n)) continue;
    if (type !== 'sauce' && n === 'sauce') continue;
    if (type === 'dessert' && ['sauce', 'garlic', 'onion', 'fish'].includes(n)) continue;
    return n;
  }
  if (type === 'dessert') return keys.has('chocolate') || keys.has('cocoa') ? 'chocolate' : keys.has('flour') || keys.has('self-raising-flour') ? 'cake' : keys.has('cream') || keys.has('milk') ? 'pudding' : 'candy';
  if (type === 'breakfast') return /porridge|oat|grits|granola|muesli/.test(t) ? 'pot' : keys.has('egg') ? 'egg' : 'pot';
  if (TYPE_DEFAULT[type]) return TYPE_DEFAULT[type];
  for (const i of r.ingredients) if (PROTEIN_ICON[i.key] && !['bacon', 'ham'].includes(i.key)) return PROTEIN_ICON[i.key];
  for (const i of r.ingredients) if (i.key && ['vegetable', 'grain', 'fruit', 'dairy'].includes(ING.get(i.key).category) && !['onion', 'garlic', 'butter', 'milk', 'flour', 'lemon', 'lime', 'egg', 'cream', 'chili'].includes(i.key)) return ING.get(i.key).icon;
  return 'pot';
}

/* ---------- difficulty ---------- */
const TECH = /\b(?:knead|proof|prove|rise|temper|fold in|caramelis|caramelize|deep[- ]fry|whisk(?:ing)? constantly|stir(?:ring)? constantly|laminat|blind bake|soft peaks|stiff peaks|roll out|double boiler|bain[- ]marie|braise|marinate|overnight|reduce|emulsif|julienne|fillet|thermometer|candy|piping bag|pipe |crimp|ferment|steril|smok(?:e|ing) |skim|truss|butterfly|debone)/gi;
function difficultyOf(r) {
  const txt = r.steps.join(' ');
  const tech = new Set((txt.match(TECH) || []).map((x) => x.toLowerCase().slice(0, 5))).size;
  let s = 0;
  const n = r.ingredients.length;
  s += n >= 15 ? 2.2 : n >= 11 ? 1.4 : n >= 8 ? 0.7 : 0;
  s += r.steps.length >= 12 ? 1.6 : r.steps.length >= 8 ? 1 : r.steps.length >= 5 ? 0.4 : 0;
  s += txt.length > 2200 ? 1.2 : txt.length > 1200 ? 0.6 : 0;
  s += Math.min(tech, 4) * 0.55;
  s += r.totalMin > 240 ? 0.9 : r.totalMin > 100 ? 0.6 : r.totalMin > 50 ? 0.3 : 0;
  return s < 1.7 ? 1 : s < 4.1 ? 2 : 3;
}

/* ---------- feels ---------- */
const HEAT = { chili: 2, jalapeno: 2, 'scotch-bonnet': 3, 'dried-chili': 2, 'chili-flakes': 1.6, 'chili-powder': 1.6, cayenne: 1.6, harissa: 2.5, gochujang: 2.5, 'hot-sauce': 1.6, 'thai-curry-paste': 2.2, 'curry-paste': 2, 'sichuan-pepper': 1.8, 'curry-powder': 0.9, 'garam-masala': 0.8, kimchi: 1.5, 'cajun-seasoning': 1.6, 'bean-paste': 0.5, chorizo: 0.4, pepper: 0, horseradish: 0.7, ginger: 0.1 };
const UNUSUAL = new Set(['liver', 'oxtail', 'game', 'goat', 'black-pudding', 'squid', 'clam', 'dried-shrimp', 'salt-cod', 'roe', 'nori', 'duck', 'taro', 'plantain', 'cassava', 'ackee', 'okra', 'banana-leaf', 'lemongrass', 'lime-leaf', 'curry-leaf', 'fenugreek', 'sichuan-pepper', 'tamarind', 'flower-water', 'sumac', 'bamboo-shoot', 'gochujang', 'bean-paste', 'kimchi', 'fish-sauce', 'harissa', 'juniper', 'saffron', 'buckwheat', 'papaya', 'pomegranate', 'star-anise', 'oyster', 'mussel']);
const FAR = new Set(['Ethiopian', 'Uzbek', 'Georgian', 'Tibetan', 'Nepali', 'Cambodian', 'Lao', 'Afghan', 'Botswanan', 'Angolan', 'Azerbaijani', 'Caymanian', 'Dominican', 'Antiguan', 'Barbadian', 'Aruban', 'Bahamian', 'Kenyan', 'Saudi Arabian', 'Syrian', 'Algerian', 'Tunisian', 'Palestinian', 'Albanian', 'Estonian', 'Venezuelan', 'Bangladeshi', 'Persian', 'Peruvian', 'Colombian', 'Armenian', 'Filipino', 'Malaysian']);
function feelsOf(r, type, t, keys, tags) {
  const tag = (...x) => x.some((y) => tags.includes(y));
  const has = (...k) => k.filter((x) => keys.has(x)).length;
  const txt = fold(r.steps.join(' '));
  const nMeat = has(...MEATKEYS), nFish = has(...FISHKEYS);
  const savoury = type !== 'dessert' && type !== 'drink';
  const s = { cozy: 0, fresh: 0, spicy: 0, indulgent: 0, quick: 0, hearty: 0, sweet: 0, light: 0, comfort: 0, fancy: 0, adventurous: 0, party: 0 };
  const fried = /deep[- ]?fr(?:y|ied)|oil for (?:deep )?frying|hot oil|fry in batches/.test(txt) || /\bfried\b(?! rice| egg)/.test(t);
  const rich = has('cream', 'cream-cheese', 'mascarpone', 'cheese', 'cheddar', 'brie', 'gruyere', 'mozzarella', 'creme-fraiche', 'puff-pastry', 'condensed-milk', 'caramel', 'chocolate', 'chocolate-chips', 'nutella', 'ice-cream', 'coconut-milk') + (keys.has('butter') ? 0.5 : 0);
  const baked = /\bbake|oven/.test(txt);
  const stewy = /stew|ratatouille|pepperpot|casserole|goulash|hotpot|tagine|tajine|pot roast|braise|bourguignon|cassoulet|ragout|chili\b|chilli con|feijoada|bigos|stroganoff|coq au|daube|carbonnade|gumbo|tagine|sancocho|locro|hot pot/.test(t);
  const simmer = /simmer/.test(txt);
  const sugar = has(...SWEETKEYS);

  // sweet
  if (type === 'dessert') s.sweet = 3.2;
  else if (['breakfast', 'bread', 'drink', 'snack', 'sauce'].includes(type) && sugar && !has('garlic', 'onion') && !nMeat && !nFish && (sugar > 1 || type === 'drink' || type === 'breakfast' && !keys.has('tomato') || /jam|marmalade|syrup|caramel|sweet|chocolate|honey|jelly|compote|cinnamon/.test(t))) s.sweet = 2.8;
  else if (/\bsweet and sour|teriyaki|honey|caramel|maple|mango|pineapple/.test(t)) s.sweet = 1.7;

  // spicy
  if (savoury || /chil[li]|spicy/.test(t)) {
    let heat = 0;
    // optional, pinch-sized and quarter-teaspoon amounts do not make a dish spicy
    const mild = (i) => /optional|pinch|if you like|if desired/i.test(i.text) || (i.unit === 'tsp' && i.amount !== null && i.amount <= 0.25);
    for (const k of new Set(r.ingredients.filter((i) => i.key && !mild(i)).map((i) => i.key))) heat += HEAT[k] || 0;
    if (/spicy|\bhot\b(?! ?dog| ?pot| cross| choc)|chil[li]i?\b|jerk|vindaloo|madras|buffalo|diavolo|arrabbiata|szechuan|sichuan|piri|jalfrezi|kung pao|dan dan|harissa|sriracha|firecracker|aji\b/.test(t) || tag('spicy', 'chilli')) heat += 2;
    if (/curry/.test(t) || tag('curry')) heat += 0.8;
    s.spicy = heat >= 1.6 ? 1.6 + Math.min(heat - 1.6, 4) * 0.5 : 0;
  }
  // quick
  if (r.totalMin <= 20) s.quick = 3; else if (r.totalMin <= 30) s.quick = 2.6; else if (r.totalMin <= 35 && r.timeEstimated) s.quick = 1.4;
  if (tag('quick')) s.quick = r.totalMin <= 60 ? Math.max(s.quick, 2.2) : 0;

  // cozy: warm bowls, slow pots, spiced bakes, bread from the oven
  if (type === 'soup' && !/gazpacho|salmorejo|cold|chilled|ajo blanco|tarator|okroshka/.test(t)) s.cozy += 2.7;
  if (stewy) s.cozy += 2.4;
  if (/curry|dal\b|risotto|porridge|pot pie|shepherd|cottage pie|chowder|dumplings?\b.*(?:stew|broth)/.test(t)) s.cozy += 1.3;
  if (savoury && simmer && r.totalMin >= 80 && (nMeat || has('lentil', 'white-bean', 'kidney-bean', 'chickpea'))) s.cozy += 1.4;
  if (type === 'bread') s.cozy += 2.1;
  if (type === 'drink' && /hot|tea|mulled|chai|cocoa|cider|coffee|warm/.test(t + ' ' + txt.slice(0, 200)) && !/iced|cold brew/.test(t)) s.cozy += 2;
  if (type === 'dessert' && baked && has('cinnamon', 'nutmeg', 'ground-ginger', 'mixed-spice', 'apple', 'pumpkin', 'oats', 'allspice', 'clove', 'cardamom')) s.cozy += 2;
  if (/crumble|cobbler|bread (?:and butter )?pudding|sticky|gingerbread|apple pie|rice pudding|steamed pudding|roly|porridge|cinnamon/.test(t)) s.cozy += 1.6;

  // fresh
  if (type === 'salad') s.fresh += 3;
  const bright = has('lime', 'lemon', 'mint', 'cilantro', 'cucumber', 'tomato', 'basil', 'lettuce', 'arugula', 'avocado', 'mango', 'bean-sprout', 'radish', 'dill', 'orange', 'parsley', 'green-onion', 'papaya', 'watermelon', 'spinach', 'strawberry');
  if (savoury && !fried) s.fresh += Math.max(0, bright - 1) * 0.62 - rich * 0.5 - (r.totalMin > 120 ? 0.7 : 0) - (stewy ? 1 : 0) - (/puerco|egg|brik|lahmacun|jambalaya/.test(t) ? 0.8 : 0);
  if (/ceviche|gazpacho|salsa|summer roll|rice paper|poke|tzatziki|guacamole|chimichurri|pico|spring vegetable|carpaccio|tartare|bruschetta|fruit salad|sorbet|lemonade|smoothie|mojito|tarator|pickled (?!eggs)/.test(t)) s.fresh += 2.4;
  if (type === 'drink' && !/mulled|gluhwein|kvass|limoncello|kombucha|tea\b/.test(t) && has('lemon', 'lime', 'mint', 'strawberry', 'blueberry', 'mango', 'orange', 'pineapple', 'banana', 'fruit')) s.fresh += 2;
  if (type === 'dessert' && !fried && /berr(?:y|ies)|lemon|lime\b|mango|orange|fruit|peach|summer|eton|romanoff|granita|sorbet|pomeran/.test(t) && !/cake|pie\b|tart|muffin|cookie|biscuit|crumble|doughnut/.test(t)) s.fresh += 2;

  // light
  if (savoury && !fried) {
    let l = 0;
    if (type === 'salad') l = 1.9; else if (type === 'soup') l = 1.5; else if (nFish && !nMeat && type === 'main') l = 1.7; else if (type === 'side') l = 1.2; else if (type === 'snack' || type === 'main' || type === 'breakfast') l = 0.6;
    l -= rich * 0.9 + (nMeat ? 0.9 : 0) + has('potato', 'pasta', 'egg-pasta', 'bacon', 'sausage', 'chorizo', 'lard', 'mayonnaise', 'puff-pastry', 'shortcrust-pastry', 'peanut-butter') * 0.6;
    l += Math.min(has('cucumber', 'lettuce', 'spinach', 'zucchini', 'broccoli', 'asparagus', 'tofu', 'cabbage', 'celery', 'bean-sprout', 'lemon', 'lime', 'yogurt', 'tomato', 'fennel', 'carrot', 'mushroom', 'green-bean', 'peas', 'bok-choy', 'quinoa'), 4) * 0.35;
    if (/steam|poach|grill/.test(txt)) l += 0.4;
    if (/cream|bisque|risotto|chow fun|cakes?$|teriyaki|tortilla|rosti|caramel/.test(t)) l -= 1;
    if (type === 'main' && keys.has('rice')) l -= 0.4;
    if (!['sauce', 'bread', 'pasta'].includes(type)) s.light = l;
  }
  if (type === 'drink' && !has('cream', 'condensed-milk', 'ice-cream', 'butter', 'egg', 'chocolate') && !tag('alcohol', 'liquor')) s.light = 1.6;

  // hearty
  if (['main', 'soup', 'pasta', 'breakfast', 'side', 'snack'].includes(type)) {
    let h = 0;
    if (nMeat) h += 1; if (has('beef', 'lamb', 'pork', 'sausage', 'goat', 'oxtail', 'ground-beef', 'game')) h += 0.5;
    h += Math.min(has('potato', 'white-bean', 'kidney-bean', 'black-bean', 'lentil', 'chickpea', 'pinto-bean', 'bulgur', 'rice', 'pasta', 'egg-pasta', 'dumpling', 'sweet-potato', 'cabbage', 'carrot', 'taro', 'cassava'), 3) * 0.55;
    if (stewy) h += 1.3; if (r.totalMin >= 90) h += 0.5; if (/\bpie\b|roast|meatloaf|meatballs|bake\b|ribs|paella|biryani|moussaka|lasagn|burrito|full english/.test(t)) h += 0.7;
    if (type === 'snack' || type === 'side') h -= 1;
    s.hearty = h;
  }
  // comfort
  if (/mac .{0,5}cheese|macaroni|mash|meatloaf|meatballs?|burger|pizza|grilled cheese|fried chicken|lasagn|pot pie|shepherd|cottage pie|nuggets|fries|poutine|casserole|chicken soup|noodle soup|ramen|pancakes?|waffles?|gnocchi|carbonara|bolognese|dumplings|sandwich|toastie|hot ?dog|sausage|chili\b|risotto|schnitzel|alfredo|stroganoff|grits|biscuits and gravy|sloppy|gravy|hash|bubble and squeak|toad|tater|baked potato|gratin|quesadilla|nachos|parmigiana|parmesan|parm\b|toast|bacon|stuffed|goulash|curry/.test(t)) s.comfort += 2.2;
  if (/cookies?|brownies?|pudding|crumble|apple pie|cobbler|donut|doughnut|banana bread|ice cream|hot chocolate|rice pudding|custard|cinnamon rolls?|chocolate cake|porridge|bread$/.test(t)) s.comfort += 1.7;
  if (type === 'pasta') s.comfort += 1.1;
  if (savoury && has('cheese', 'cheddar', 'mozzarella', 'gruyere') && has('potato', 'pasta', 'egg-pasta', 'bread', 'flour', 'noodle', 'bacon', 'tortilla', 'ground-beef')) s.comfort += 1;
  if (savoury && keys.has('potato') && has('butter', 'cream', 'milk')) s.comfort += 0.8;

  // indulgent
  if (type === 'dessert') s.indulgent = rich * 0.9 + (/cheesecake|brownie|caramel|toffee|fudge|chocolate|ganache|tiramisu|mousse|trifle|cream|donut|doughnut|nutella|eclair|alfajor|dulce/.test(t) ? 1.2 : 0);
  else if (savoury) s.indulgent = rich * 0.75 + (fried ? 1.1 : 0) + (/wellington|creamy|cheesy|loaded|fondue|carbonara|alfredo|poutine|butter chicken|lobster|double|confit|gratin|raclette|tartiflette/.test(t) ? 1.3 : 0) + has('bacon', 'lard') * 0.3 - (type === 'salad' || type === 'soup' ? 0.7 : 0);
  else s.indulgent = has('cream', 'ice-cream', 'chocolate', 'condensed-milk') * 1.3;

  // fancy
  if (/wellington|souffle|confit|risotto|en croute|bouillabaisse|bourguignon|coq au|duck|lobster|scallops?|tartare|carpaccio|foie|macarons?\b|mille|opera|gateau|torte|creme brulee|pavlova|terrine|pate\b(?! chinois)|diane|crema catalana|frangipan|sea bass|krumkake|suksessterte|kransekake|rouille|romesco|with sherry|lamb shanks|tartlets?|tarta de|mussels|truffle oil|blinis?|filet|rack of|beef (?:cheek|fillet)|saltimbocca|osso buco|paella|soufflé|profiteroles?|eclairs?|panna cotta|tarte|galantine|oysters?|caviar|monkfish|venison|rabbit|quail|stuffed lamb|roulade|beurre|hollandaise|mousse|cheesecake|battenberg|sole\b|crown|gravlax|escargot/.test(t)) s.fancy += 2.5;
  s.fancy += has('duck', 'scallop', 'saffron', 'white-wine', 'red-wine', 'brandy', 'sherry', 'game', 'roe', 'gruyere', 'brie', 'mussel', 'veal', 'creme-fraiche', 'shallot', 'mascarpone', 'pistachio', 'fig', 'marzipan', 'gelatin', 'liqueur') * 0.72 + (r.difficulty === 3 ? 0.8 : r.difficulty === 1 ? -0.8 : 0);
  if (type === 'sauce' || type === 'bread' || tag('quick', 'basic', 'easy', 'cheesefare')) s.fancy -= 1;

  // adventurous
  const un = [...keys].filter((k) => UNUSUAL.has(k)).length;
  s.adventurous = un * 0.62 + (FAR.has(r.cuisine) ? 1.1 : 0) + (/\b(?:blood|black pudding|tripe|tongue|kidney(?! bean)|snails?|frog|octopus|squid|haggis|offal|eel|goat(?!'s ch| ch)|rabbits?|liver|oxtail|trotters?|cuttlefish|conch|prahok|fermented|natto|callaloo|breadfruit|saltfish|medieval|raw|hearts?(?! of)|kvass|sea urchin|venison|kidneys)\b/.test(t) ? 2.2 : 0) + (tag('medieval', 'raw') ? 1.5 : 0);
  if (type === 'bread' || type === 'dessert') s.adventurous -= 0.3;

  // party
  if (/wings|nachos|\bdip\b|punch|sangria|cocktail|canape|vol-au|skewers?|kebab|satay|spring rolls?|sliders?|tacos?|fajita|pizza|empanada|samosa|bruschetta|crostini|guacamole|hummus|cupcakes?|layer|birthday|christmas|easter|paella|ribs|bbq|barbecue|fondue|churros|sausage rolls?|pigs in|devill?ed|stuffed (?:mushroom|egg|pepper)|popcorn|mini |bites|trifle|brownies|truffles|brigadeiro|beijinho|macarons\b|cookies|quesadilla|croquettes?|kroket|bitterballen|margarita|mojito|fritters?|tapas|arancini|falafel|gyoza|dumplings|rolls?\b|burgers?|pavlova|asado|roast (?:goose|turkey|pork|ham)|pulled|tequeno|borek|pretzel|rocky road|cake pops|pierogi|sushi|donut|doughnut|spritz|daiquiri|colada/.test(t)) s.party += 2.2;
  if (type === 'soup' || (type === 'sauce' && !/dip|guacamole|hummus|salsa|tzatziki/.test(t)) || /dough|seasoning/.test(t)) s.party = 0;
  if (type === 'snack') s.party += 1.3;
  if (type === 'dessert' && /cake|gateau|torte|stollen/.test(t)) s.party += 1.6;
  if (r.servings >= 8) s.party += 0.9;
  if (tag('party', 'celebration', 'christmas', 'easter', 'alcohol', 'snack', 'streetfood', 'bbq', 'treat', 'liquor')) s.party += 1.2;

  const PRI = ['sweet', 'spicy', 'quick', 'cozy', 'fresh', 'hearty', 'comfort', 'party', 'fancy', 'indulgent', 'adventurous', 'light'];
  let list = PRI.map((f) => [f, s[f]]).filter(([f, v]) => v >= (f === 'fancy' || f === 'light' || f === 'adventurous' ? 1.55 : 1.3)).sort((a, b) => b[1] - a[1] || PRI.indexOf(a[0]) - PRI.indexOf(b[0]));
  const drop = (a, b) => { const x = list.findIndex((e) => e[0] === a), y = list.findIndex((e) => e[0] === b); if (x >= 0 && y >= 0) list.splice(Math.max(x, y), 1); };
  drop('light', 'indulgent'); drop('light', 'hearty');
  list = list.slice(0, 4).map((e) => e[0]);
  if (!list.length) {
    const best = PRI.map((f) => [f, s[f]]).sort((a, b) => b[1] - a[1])[0];
    list = [best[1] > 0.7 ? best[0] : { main: nMeat ? 'hearty' : 'comfort', side: 'comfort', breakfast: 'comfort', sauce: 'comfort', snack: 'party', drink: 'fresh', bread: 'cozy', pasta: 'comfort', soup: 'cozy', salad: 'fresh', dessert: 'sweet' }[type]];
  }
  return list;
}

export function classify(r, hints, ING) {
  const t = fold(r.title);
  const keys = new Set(r.ingredients.map((i) => i.key).filter(Boolean));
  const ov = override(r);
  const type = ov.type || typeOf(r, hints, t, keys);
  const difficulty = difficultyOf(r);
  const icon = ov.icon || iconOf(r, type, t, keys, ING);
  const feels = ov.feels || feelsOf({ ...r, difficulty }, type, t, keys, hints.tags);
  return { type, icon, difficulty, feels };
}
