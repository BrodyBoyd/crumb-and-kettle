// Hand-curated canonical ingredient table used by build-data.mjs.
// One row per canonical key:   key | Label | category | icon | flags | alias; alias; ...
// The key (hyphens as spaces) is an alias automatically. Aliases match whole words, singular or
// plural, longest phrase first, anywhere in the line. Words that only describe ("fresh", "chopped")
// live in FLUFF and never need an alias; anything else left over marks the line as "not fully
// understood", which blocks diet tags.
//
// Flags: what the ingredient contains OR MAY CONTAIN in its usual shop-bought form.
//   M meat / animal fat   F fish or shellfish   G gelatin   R animal-rennet cheese   D dairy
//   E egg   H honey   W gluten   N nuts (coconut included, to be careful)
//   V not reliably vegan for another reason   X unknown mix: claim nothing at all
export const TABLE = `
chicken|Chicken|meat|chicken|M|hen; poultry; chicken bone; chicken carcass; ckicken; chicken mince; minced chicken; ground chicken
beef|Beef|meat|beef|M|beef brisket; brisket; sirloin steak; sirloin; beef fillet; fillet of steak; beef shin; flank steak; flank; chuck roast; chuck steak; chuck; feather blade beef; hind shank; mixed beef cut; skirty steak; skirt steak; sirloin steak tip; steak; stew meat; ribeye; rib eye; new york strip; short rib; beef rib; beef bone; beef shank; filet mignon; topside; silverside; doner meat; roast beef; porterhouse
ground-beef|Ground Beef|meat|beef|M|minced beef; beef mince; lean minced steak; mince; minced meat; ground meat; hamburger; minced beef meat; mixed mince; taco meat
veal|Veal|meat|beef|M|escalope; veal mince; minced veal; ground veal
pork|Pork|meat|pork|M|belly pork; pork belly; spare rib; baby back rib; back rib; pig trotter; pig; boston butt; shredded meat; salt pork; pork hock; pork butt; porkchop; pork chop; speklapje; marrow bone; pork mince; minced pork; ground pork; pork shoulder steak; pork steak; pork loin steak
bacon|Bacon|meat|pork|M|lardon; bacon lardon; pancetta; guanciale; speck; tocino; bacon fat; bacon grease
ham|Ham|meat|pork|M|prosciutto; jamon iberico; jamon; gammon; parma ham; serrano ham; turkey ham; gammon steak; ham steak
sausage|Sausage|meat|pork|MWD|kabanos; kabanos sausage; polish kabanos; kielbasa; italian fennel sausage; italian sausage; pork sausage; sour pork sausage; andouille; bratwurst; frankfurter; hot dog; hotdog; sausage meat; sausagemeat; wiener; snag; merguez; chipolata; salsiccia; linguica; farinheira; alheira; german sausage; chicken sausage; falukorv; rookworst; speck sausage
chorizo|Chorizo|meat|pork|MWD|chourico; chorizo sausage
salami|Salami & Pepperoni|meat|pork|MD|pepperoni; mortadella; bologna; cold cut; luncheon meat; spam
black-pudding|Black Pudding|meat|pork|MWD|morcilla; blood sausage
corned-beef|Corned Beef|meat|beef|M|salt beef; pastrami; chipped beef; dried beef; beef jerky
lamb|Lamb|meat|lamb|M|mutton; leg of lamb; shoulder of lamb; rack of lamb; lamb kidney; lamb fat; lamb mince; minced lamb; ground lamb; lamb steak; lamb stew meat
goat|Goat Meat|meat|lamb|M|goat meat
duck|Duck|meat|chicken|M|confit de canard; duck confit; confit duck; goose; duck carcass
turkey|Turkey|meat|chicken|M|ground turkey; turkey mince
game|Rabbit & Game|meat|lamb|M|rabbit; venison; hare; wild boar; pheasant; quail; pigeon; frog leg; deer
liver|Liver & Offal|meat|beef|M|chicken liver; lamb liver; pork liver; calf liver; beef liver; kidney; tripe; tongue; beef tongue; beef heart; chicken heart; offal; gizzard; chicken gizzard; giblet; pate
oxtail|Oxtail|meat|beef|M|ox tail
lard|Lard & Dripping|pantry|oil|M|goose fat; duck fat; suet; beef suet; dripping; beef dripping; tallow; pork fat; beef fat; schmaltz; chicken fat; animal fat; pork lard; grease
gelatin|Gelatin|pantry|pudding|GMV|gelatine; jello; jelly powder; jelly crystal; aspic
fish|White Fish|seafood|fish|F|white fish; fish fillet; cod; cod fillet; haddock; hake; barramundi; monkfish; sea bass; red snapper; snapper; tilapia; halibut; pollock; pollack; sole; plaice; flounder; catfish; perch; sea bream; bream; swordfish; grouper; turbot; basa; carp; pike; rockfish; mahi mahi; fish head; fish ball; giant trevally; anglerfish; fish steak; cod steak
smoked-fish|Smoked Fish|seafood|fish|F|smoked haddock; smoked salmon; hot smoked flaked salmon; smoked mackerel; smoked trout; kipper
salt-cod|Salt Cod|seafood|fish|F|codfish bulljaw; bacalhau; bacalao; salted cod; saltfish; salt fish; codfish; salted fish
salmon|Salmon|seafood|fish|F|salmon fillet; canned salmon; salmon steak
tuna|Tuna|seafood|fish|F|tuna steak; tuna fish; tuna salad
trout|Trout|seafood|fish|F|rainbow trout
mackerel|Mackerel & Herring|seafood|fish|F|herring
sardine|Sardines|seafood|fish|F|pilchard; sprat
anchovy|Anchovies|seafood|fish|F|anchovy fillet; anchovy paste
shrimp|Shrimp & Prawns|seafood|shrimp|F|prawn; king prawn; tiger prawn; langoustine; crayfish
dried-shrimp|Dried Shrimp & Paste|seafood|shrimp|F|shrimp paste; belacan; prahok; dry shrimp; prawn paste; dried prawn
squid|Squid & Octopus|seafood|shellfish|F|calamari; octopus; cuttlefish
mussel|Mussels|seafood|shellfish|F|
clam|Clams & Shellfish|seafood|shellfish|F|cockle; conch; clam juice; whelk; seafood; shellfish; snail
scallop|Scallops|seafood|shellfish|F|
oyster|Oysters|seafood|shellfish|F|
crab|Crab & Lobster|seafood|shellfish|F|lobster; crabmeat; crab meat; crab meay; crab stick; surimi; lobster tail
seafood-mix|Seafood Mix|seafood|shellfish|F|frozen seafood mix; mixed seafood; seafood mix
roe|Fish Roe|seafood|fish|F|caviar; fish roe; cod roe; salmon roe
nori|Nori & Seaweed|seafood|sushi|F|seaweed; kombu; wakame; kelp
fish-sauce|Fish Sauce|pantry|fish|FW|thai fish sauce; nam pla; nuoc mam
oyster-sauce|Oyster Sauce|pantry|sauce|FW|
worcestershire-sauce|Worcestershire Sauce|pantry|sauce|FW|worcestershire; worcester sauce; worcester; worchestershire sauce; worcestershire sauce; worcestersauce; worchester sauce
fish-stock|Fish Stock|pantry|soup|FW|seafood stock; shrimp stock; fish broth; dashi; hondashi; dashi stock; bonito flake; katsuobushi; bonito; fish bouillon
milk|Milk|dairy|milk|D|semi skimmed milk; skimmed milk; skim milk; milk powder; powdered milk; dried milk; sour milk; dry milk
butter|Butter|dairy|cheese|D|ghee; unsalted butter; salted butter; clarified butter; stick of butter; stick butter; sweet butter
margarine|Margarine|dairy|cheese|D|
vegan-butter|Vegan Butter|pantry|cheese||plant butter; dairy free butter; plant based butter; vegan margarine
cream|Cream|dairy|milk|D|double cream; heavy cream; whipping cream; single cream; clotted cream; whipped cream; heavy whipping cream; light cream; half and half; half half; malai; cooking cream; nata; whip cream
sour-cream|Sour Cream|dairy|milk|D|soured cream; smetana; soured cream and chive dip; crema
creme-fraiche|Crème Fraîche|dairy|milk|D|fromage frais
cream-cheese|Cream Cheese|dairy|cheese|D|philadelphia; philadelphia cheese; soft cheese; spreadable cheese; light cream cheese
yogurt|Yogurt|dairy|milk|D|yoghurt; greek yoghurt; kefir; curd; ayran; natural yogurt; skyr; vanilla yogurt
buttermilk|Buttermilk|dairy|milk|D|butter milk
condensed-milk|Condensed Milk|dairy|milk|D|sweetened condensed milk
evaporated-milk|Evaporated Milk|dairy|milk|D|
cheese|Cheese|dairy|cheese|D|liquid cheese; cheese curd; colby jack cheese; colby jack; monterey jack cheese; monterey jack; mexican cheese; panquehue cheese; bryndza cheese; bryndza; vasterbottensost cheese; american cheese; gouda; edam; emmentaler; emmental; emmenthal; swiss cheese; provolone; pepper jack; pepper jack cheese; fontina; taleggio; raclette; raclette cheese; colby; havarti; white cheese; velveeta; appenzeller; halloumi; asiago; comte; gouda cheese; provolone cheese; emmentaler cheese; edam cheese; kashkaval; tetilla; tetilla cheese; melty cheese; edamer; tilsitter; emental; scamorza; mimolette; boursin; oaxaca cheese; savoury cheese
cheddar|Cheddar|dairy|cheese|D|cheddar cheese; mature cheddar; mimolet
mozzarella|Mozzarella|dairy|cheese|D|mozarella; burrata; mozzarella cheese; mozarella cheese; buffalo mozzarella; mozzarella ball
parmesan|Parmesan & Pecorino|dairy|cheese|DR|parmesan cheese; parmigiano reggiano; parmigiano; pecorino; pecorino romano; pecorino cheese; grana padano; romano cheese; romano; parmesean; parmigiana; manchego; manchego cheese; pecorino romano cheese; parmigiano reggiano cheese
gruyere|Gruyère|dairy|cheese|DR|gruyere cheese
feta|Feta|dairy|cheese|D|feta cheese; cotija; cotija cheese; queso fresco; queso blanco
goat-cheese|Goat Cheese|dairy|cheese|D|goat's cheese; chevre
blue-cheese|Blue Cheese|dairy|cheese|DR|stilton; stilton cheese; gorgonzola; roquefort; gorgonzola cheese; roquefort cheese
brie|Brie & Camembert|dairy|cheese|DR|camembert; reblochon; camembert cheese
ricotta|Ricotta|dairy|cheese|D|ricotta cheese
mascarpone|Mascarpone|dairy|cheese|D|mascarpone cheese
cottage-cheese|Cottage Cheese & Quark|dairy|cheese|D|quark; sweet quark; tvorog; twarog; farmer's cheese; curd cheese
paneer|Paneer|dairy|cheese|D|
ice-cream|Ice Cream|dairy|icecream|DEWN|vanilla ice cream
whey|Whey & Protein Powder|dairy|milk|D|whey protein; protein powder; whey powder
bechamel|White Sauce (Béchamel)|pantry|sauce|DW|white sauce
custard|Custard|dairy|pudding|DEW|custard powder; vanilla pudding; instant pudding; pudding mix; vanilla pudding mix; pudding powder; instant vanilla pudding
egg|Egg|dairy|egg|E|yolk; egg yolk; egg white; free range egg; hard boiled egg; egg wash
plant-milk|Plant Milk|pantry|milk|NW|vegetable milk; vegetable millk; plant based milk; non dairy milk; nut milk; oat milk; rice milk
almond-milk|Almond Milk|nut|milk|N|
soy-milk|Soy Milk|pantry|milk||soya milk
onion|Onion|vegetable|onion||white onion; yellow onion; brown onion
red-onion|Red Onion|vegetable|onion||purple onion
shallot|Shallot|vegetable|onion||challot; banana shallot
green-onion|Green Onion|vegetable|onion||spring onion; scallion; welsh onion; salad onion; pickled scallion head; pickled scallion head brine
chive|Chives|vegetable|herb||garlic chive; chinese chive
leek|Leek|vegetable|onion||
garlic|Garlic|vegetable|garlic||garlic clove; clove garlic; clove of garlic; wild garlic leaf; garlic paste; wild garlic
tomato|Tomato|vegetable|tomato||plum tomato; cherry tomato; tinned tomato; canned tomato; beef tomato; baby plum tomato; vine tomato; roma tomato; tomatos; san marzano tomato; san marzano; grape tomato
sun-dried-tomato|Sun-Dried Tomato|vegetable|tomato||sundried tomato; dried tomato; sun dried tomato
tomato-paste|Tomato Paste|pantry|tomato||tomato puree; tomato concentrate; concentrated tomato; pureed tomato
tomato-sauce|Tomato Sauce & Passata|pantry|sauce||passata; tomato passata; marinara; marinara sauce; pasta sauce; spaghetti sauce; pizza sauce; tomato juice; sugo; bolognese sauce; fradiavolo sauce; bolognese
ketchup|Ketchup|pantry|sauce||tomato ketchup; catsup
potato|Potato|vegetable|potato||russet potato; new potato; floury potato; jersey royal potato; charlotte potato; yukon gold potato; yukon gold; maris piper potato; maris piper; mashed potato; potato flake
fries|Fries & Hash Browns|vegetable|potato|W|french fry; fry; tater tot; hash brown
sweet-potato|Sweet Potato|vegetable|potato||sweet pototoe
carrot|Carrot|vegetable|carrot||
celery|Celery|vegetable|leafy||celery stalk; celery rib
celeriac|Celeriac|vegetable|onion||celery root
bell-pepper|Bell Pepper|vegetable|pepper||red pepper; green pepper; yellow pepper; orange pepper; mixed pepper; romano pepper; roasted pepper; sweet red pepper; capsicum; sweet pepper; sweet peppadew pepper; banana pepper; padron pepper; pimento; roasted red pepper; red pepper sauce; pimiento; peperoncini; red bell pepper; green bell pepper; yellow bell pepper; paprika pepper; pointed pepper
chili|Chili Pepper|vegetable|pepper||chilli; chile; red chilli; green chilli; birds eye chilli; bird's eye chilli; bird eye chilli; red chili; green chili; chili pepper; chilli pepper; chile pepper; thai chili; hot pepper; serrano; serrano pepper; poblano; poblano pepper; malagueta; piri piri; aji amarillo; aji panca; green chile; red chile; cayenne chili; red chili pepper; green chili pepper; red chilli pepper; cayenne chili pepper
dried-chili|Dried Chili|spice|pepper||dried chilli; dried red chilli; dried red chili; dried chile; ancho; ancho chilli; ancho chili; guajillo; guajillo chili; guajillo chile; chipotle; chipotle chili; chipotle pepper; chipotle powder; arbol; chile de arbol; pasilla; ancho chile; sichuan ground chili; chile piquin
jalapeno|Jalapeño|vegetable|pepper||jalapeno pepper; pickled jalapeno; jalepeno
scotch-bonnet|Scotch Bonnet & Habanero|vegetable|pepper||habanero; habanero pepper; scotch bonnet pepper
chili-flakes|Chili Flakes|spice|spice||chilli flake; red pepper flake; red chilli flake; red chili flake; crushed red pepper; pepper flake; crushed red pepper flake; hot pepper flake; hot red pepper flake; crushed chilli; crushed chili; chile flake; pul biber; aleppo pepper; gochugaru; peperoncino; chili pepper flake; red paper flake; chilli pepper flake
chili-powder|Chili Powder|spice|spice||chilli powder; red chilli powder; red chili powder; chile powder; ground chili; ground chilli; ground red pepper; kashmiri chili powder; deggi mirch
cayenne|Cayenne Pepper|spice|spice||cayenne pepper; ground cayenne pepper; cayanne pepper; cayenne powder
cucumber|Cucumber|vegetable|leafy||
pickle|Pickles|vegetable|leafy||dill pickle; gherkin; cornichon; pickle juice; pickled cucumber; pickle relish; relish; pickled vegetable; gerkin; yacai; mustard stem
zucchini|Zucchini|vegetable|leafy||courgette; zuchini; yellow squash; summer squash; zuccini
eggplant|Eggplant|vegetable|eggplant||egg plant; aubergine
mushroom|Mushroom|vegetable|mushroom||shiitake; oyster mushroom; chestnut mushroom; wild mushroom; wood ear mushroom; button mushroom; portobello; portobello mushroom; portabella; cremini; porcini; porcini mushroom; shiitake mushroom; chanterelle; champignon; enoki; shimeji; black fungus; white mushroom; king oyster mushroom; shitake; maitake; portabello; crimini; shitake mushroom
spinach|Spinach|vegetable|leafy||
kale|Kale & Greens|vegetable|leafy||callaloo; collard green; collard; chard; swiss chard; morning glory; mulukhiyah; cavolo nero; mustard green; turnip green; nettle; stinging nettle; vine leaf; grape leaf; borage; dandelion; leafy green; amaranth
cabbage|Cabbage|vegetable|leafy||white cabbage; red cabbage; savoy cabbage; hispi sweetheart cabbage; napa cabbage; chinese cabbage; chinese leaf; coleslaw mix
bok-choy|Bok Choy|vegetable|leafy||pak choi; pak koi; bok choi; pak choy; chinese broccoli; choy sum
lettuce|Lettuce & Salad Greens|vegetable|leafy||iceberg; iceberg lettuce; little gem lettuce; romaine; romaine lettuce; salad leaf; salad green; mixed green; salad; mixed salad; chicory; endive; radicchio; watercress; butter lettuce; escarole
arugula|Arugula|vegetable|leafy||rocket; rucola; arugula salad
broccoli|Broccoli|vegetable|leafy||purple sprouting broccoli; tenderstem broccoli; broccolini; broccoli floret; broccli; broccoli rabe
cauliflower|Cauliflower|vegetable|leafy||cauliflower floret; cauliflower rice
brussels-sprout|Brussels Sprouts|vegetable|leafy||brussel sprout
asparagus|Asparagus|vegetable|leafy||white asparagus; asparagu
green-bean|Green Beans|vegetable|bean||runner bean; chinese long bean; long bean; string bean; french bean; snake bean; haricot vert
peas|Peas|vegetable|bean||pea; petit pois; petits pois; sugar snap; sugar snap pea; snow pea; snap pea; mangetout; green pea; mange tout
corn|Corn|vegetable|corn||sweetcorn; corn on the cob; creamed corn; cream style corn; dried white corn; sweet corn; corn cob; baby corn; ear of corn; hominy; maize; corn kernel; popcorn; popcorn kernel
pumpkin|Pumpkin|vegetable|pumpkin||pumpkin puree; canned pumpkin
squash|Winter Squash|vegetable|pumpkin||butternut squash; butternut; acorn squash; zapallo squash; spaghetti squash; kabocha; butternut pumpkin
beetroot|Beetroot|vegetable|onion||beet; beet root
radish|Radish|vegetable|carrot||daikon; daikon radish; white radish; mooli
turnip|Turnip & Rutabaga|vegetable|onion||swede; rutabaga; kohlrabi
parsnip|Parsnip|vegetable|carrot||parsley root
fennel|Fennel|vegetable|leafy||fennel bulb; bulb fennel; fennel frond
artichoke|Artichoke|vegetable|leafy||jerusalem artichoke; artichoke heart; sunchoke
okra|Okra|vegetable|leafy||okro
cassava|Cassava & Yuca|vegetable|potato||cassaba; casabe; yuca; yucca; manioc; farofa; cassava flour; farine
taro|Taro & Yam|vegetable|potato||white yam; yam; yautia; breadfruit
plantain|Plantain|fruit|fruit||cocoy banana; fried ripe banana; green banana
bean-sprout|Bean Sprouts|vegetable|leafy||mung bean sprout; sprout; beansprout
bamboo-shoot|Bamboo Shoots|vegetable|leafy||palm heart; heart of palm
water-chestnut|Water Chestnuts|vegetable|onion||
mixed-vegetables|Mixed Vegetables|vegetable|carrot||vegetable; stir fry vegetable; mixed vegetable; veggie; veg; soup vegetable; root vegetable
sauerkraut|Sauerkraut|vegetable|leafy||white sauerkraut
kimchi|Kimchi|vegetable|leafy|FW|
olive|Olives|vegetable|fruit||black olive; green olive; pimento stuffed olive; kalamata; kalamata olive
caper|Capers|vegetable|herb||
avocado|Avocado|fruit|leafy||guacamole; avocadoe
ackee|Ackee|fruit|fruit||akee
lemon|Lemon|fruit|lemon||lemon juice; lemon zest; juice of lemon; zest of lemon; lemon peel; lemon rind; preserved lemon
lime|Lime|fruit|lemon||lime juice; lime zest; key lime; calamansi; kalamansi
lime-leaf|Makrut Lime Leaves|spice|leafy||makrut lime leaf; kaffir lime leaf; kaffir lime
orange|Orange|fruit|lemon||orange juice; orange zest; orange peel; blood orange; mandarin; mandarin orange; tangerine; clementine; satsuma; sour orange; naranja
grapefruit|Grapefruit|fruit|lemon||pomelo
apple|Apple|fruit|apple||cooking apple; braeburn apple; bramley apple; granny smith apple; granny smith; golden delicious apple
apple-sauce|Apple Sauce|fruit|apple||applesauce
banana|Banana|fruit|fruit||
banana-leaf|Banana & Pandan Leaves|other|leafy||pandan leaf; pandan; corn husk; lotus leaf
pear|Pear|fruit|apple||quince
peach|Peach|fruit|fruit||nectarine; peach juice
apricot|Apricot|fruit|fruit||dried apricot
plum|Plum & Prune|fruit|berry||prune; umeboshi; damson
cherry|Cherry|fruit|berry||glace cherry; sour cherry; maraschino cherry
strawberry|Strawberry|fruit|berry||
raspberry|Raspberry|fruit|berry||
blueberry|Blueberry|fruit|berry||saskatoon berry; bilberry
blackberry|Blackberry|fruit|berry||mulberry
cranberry|Cranberry|fruit|berry||dried cranberry; cranberry sauce; craisin; lingonberry
mixed-berries|Mixed Berries|fruit|berry||mixed berry; redcurrant; berry; red currant; blackcurrant; black currant; gooseberry; elderberry; cassis
grape|Grapes|fruit|berry||grape juice; white grape
mango|Mango|fruit|fruit||mango pulp; mango powder; amchur
pineapple|Pineapple|fruit|fruit||pineapple chunk; pineapple juice
papaya|Papaya|fruit|fruit||green papaya
tropical-fruit|Tropical Fruit|fruit|fruit||passion fruit; passion fruit pulp; passionfruit; longan; lychee; kiwi; dragon fruit; jackfruit; guava
fig|Figs|fruit|fruit||
date|Dates|fruit|fruit||medjool date; date molasse; jujube
raisin|Raisins & Dried Fruit|fruit|berry||golden raisin; sultana; currant; dried fruit; fruit mix; mixed peel; candied peel; candied fruit; candied orange peel
melon|Melon & Watermelon|fruit|fruit||watermelon; cantaloupe; honeydew
pomegranate|Pomegranate|fruit|berry||pomegranate molasse; pomegranate seed; grenadine; pomegranate syrup
rhubarb|Rhubarb|fruit|leafy||
fruit|Mixed Fruit|fruit|fruit||fresh fruit; fruit juice
coconut|Coconut|nut|nut|N|desiccated coconut; shredded coconut; coconut flake; coconut water; coconut flour; coconut meat; cocoa nut
coconut-milk|Coconut Milk|pantry|milk|N|coconut cream; creamed coconut; cream of coconut
coconut-oil|Coconut Oil|pantry|oil|N|
tamarind|Tamarind|pantry|sauce||tamarind paste; tamarind ball; tamarind pulp; tamarind water; tamarind concentrate
rice|Rice|grain|rice||basmati rice; jasmine rice; basmati; jasmine; brown rice; white rice; dessert rice; long grain rice; wild rice; pudding rice
risotto-rice|Risotto & Paella Rice|grain|rice||paella rice; arborio; arborio rice; carnaroli; carnaroli rice; bomba rice
sushi-rice|Sushi & Sticky Rice|grain|sushi||glutinous rice; sticky rice; japanese rice; sweet rice
rice-noodle|Rice Noodles|grain|noodles||brown rice noodle; rice stick noodle; vermicelli rice noodle; flat rice noodle; rice vermicelli; rice vermicelli noodle; vermicelli noodle; pad thai noodle; rice stick; glass noodle; cellophane noodle; mung bean noodle; mung bean vermicelli
noodle|Wheat & Egg Noodles|grain|noodles|WE|egg noodle; udon; udon noodle; ramen; ramen noodle; soba; soba noodle; instant noodle; chow mein noodle; lo mein
rice-paper|Rice Paper|grain|dumpling||rice paper sheet; rice paper wrapper; rice flour pancake
wonton-wrapper|Wonton & Roll Wrappers|grain|dumpling|WEX|wonton skin; egg roll wrapper; spring roll wrapper; dumpling wrapper; egg roll; dumpling; gyoza; gyoza wrapper; wonton; pierogi
pasta|Pasta|grain|pasta|W|spaghetti; macaroni; farfalle; penne; penne rigate; paccheri; rigatoni; linguine; fusilli; vermicelli; orzo; bucatini; mostaccioli; rotini; ziti; conchiglie; angel hair; orecchiette; cavatappi; capellini; elbow macaroni; sevaiiya; ditalini; spaghettini; macaroni noodle; spaghetti noodle
egg-pasta|Egg Pasta & Lasagna|grain|pasta|WE|lasagne; lasagna; lasagne sheet; lasagna sheet; lasagna noodle; fettuccine; fettucine; tagliatelle; pappardelle; fresh pasta; egg pasta; cannelloni; spatzle; pasta sheet
stuffed-pasta|Tortellini & Gnocchi|grain|pasta|WEDMX|tortellini; gnocchi; ravioli
couscous|Couscous|grain|rice|W|cous cous
bulgur|Barley, Bulgur & Wheat|grain|flour|W|bulgur wheat; bulghur; bulgar; freekeh; whole wheat; wheat; barley; pearl barley; farro; spelt; rye; rye grain; mixed grain; wheat germ; wheat bran; bran; malt; seitan; oat bran; malt extract
semolina|Semolina|grain|flour|W|semolina flour; durum wheat semolina; durum wheat; durum; rava; sooji
oats|Oats|grain|flour|W|oat; rolled oat; oatmeal; porridge oat; ground oat; oat flour; steel cut oat
quinoa|Quinoa & Millet|grain|rice||millet; teff
buckwheat|Buckwheat|grain|flour|W|buckwheat flour; kasha; buckwheat groat
cornmeal|Cornmeal & Masa|grain|corn||corn meal; masarepa; yellow masarepa; polenta; masa harina; masa; grit; maize flour; harina pan; corn grit; hominy grit; arepa flour
cereal|Cereal|grain|flour|WX|grape nut cereal; rice krispie; corn flake; cornflake; granola; muesli; breakfast cereal
flour|Flour|grain|flour|W|all purpose flour; plain flour; white flour; wheat flour; ap flour; cake flour; pastry flour; tempura flour; 00 flour; maida
bread-flour|Bread Flour|grain|bread|W|strong white bread flour; white bread flour; strong white flour; strong flour; high gluten flour; white bread mix; bread mix; gluten; vital wheat gluten; high protein flour
self-raising-flour|Self-Raising Flour|grain|flour|W|self rising flour; bisquick; pancake mix; cake mix; baking mix; yellow cake mix; chocolate cake mix
whole-wheat-flour|Whole Wheat & Rye Flour|grain|flour|W|wholemeal flour; wholewheat flour; strong wholemeal flour; whole meal flour; rye flour; whole grain flour; wholegrain flour; spelt flour; barley flour; whole wheat pastry flour; wholemeal; wholewheat; wheat or rye flour; rye or whole wheat flour
rice-flour|Rice Flour|grain|flour||sticky rice flour; glutinous rice flour; sweet rice flour
chickpea-flour|Chickpea Flour|grain|flour||gram flour; besan; garbanzo bean flour; chick pea flour
cornstarch|Cornstarch & Starch|pantry|flour||corn flour; cornflour; starch; potato starch; tapioca; corn starch; arrowroot; tapioca flour; tapioca starch; potato flour; xanthan gum; pectin; agar; agar agar; sago
bread|Bread|grain|bread|WD|crusty bread; rye bread; white bread; toast; sourdough; sourdough bread; crouton; bread roll; roll; bagel; english muffin; pizza dough; pizza crust; pizza base; loaf of bread; stuffing; garlic bread; biscuit dough; cornbread; corn bread; crumpet; scone
baguette|Baguette & Ciabatta|grain|bread|W|ciabatta; focaccia; hoagie; hoagie roll; french bread; italian bread
bun|Buns|grain|burger|WDE|burger bun; hamburger bun; brioche; brioche bun; hot dog bun; croissant; sesame seed burger bun; brioche bread; hotdog bun
breadcrumb|Breadcrumbs|grain|bread|WDE|bread crumb; panko; panko breadcrumb; panko bread crumb; cracker crumb
pita|Pita & Flatbread|grain|bread|WD|pita bread; pitta; pitta bread; naan; naan bread; flatbread; flat bread; roti; chapati; lavash; lebanese bread
tortilla|Flour Tortilla|grain|taco|W|flour tortilla; wrap; tortilla wrap
corn-tortilla|Corn Tortilla & Chips|grain|taco|W|hard taco shell; taco shell; tortilla chip; corn chip; nacho; tostada
arepa|Arepa|grain|corn|WD|corn arepa filled with mozarella cheese
crackers|Crackers & Crisps|grain|cookie|WD|cracker; saltine; pretzel; potato chip; crisp; matzo; breadstick; ritz; chip; pumpernickel
puff-pastry|Puff Pastry|grain|pie|WDE|crescent roll; crescent roll dough; crescent dough; puff pastry sheet
shortcrust-pastry|Pie & Shortcrust Pastry|grain|pie|WDEM|pastry; pie crust; pie shell; pie dough; pastry dough; pastry case; pastry shell; empanada wrapper; empanada dough; sweet shortcrust pastry; graham cracker crust; tart shell; graham cracker pie crust
filo-pastry|Filo Pastry|grain|pie|WD|phyllo; phyllo dough; phyllo pastry; filo; kataifi; knafeh; yufka; fillo; filo dough
biscuit|Biscuits & Cookies|sweet|cookie|WDENX|digestive biscuit; digestive; maria cookie; peanut cookie; oreo cream biscuit; graham cracker; graham cracker crumb; oreo; cookie; ladyfinger; lady finger; savoiardi; amaretti; gingersnap; gingerbread; sponge finger; shortbread; speculoo; sponge cake; wafer; pound cake; waffle
chickpea|Chickpeas|grain|bean||garbanzo; garbanzo bean; chick pea; can of chickpea; chana; chana dal
black-bean|Black Beans|grain|bean||black turtle bean
kidney-bean|Kidney Beans|grain|bean||red kidney bean; red bean; chili bean; rajma
pinto-bean|Pinto & Refried Beans|grain|bean|M|refried bean; borlotti bean; cranberry bean
white-bean|White & Mixed Beans|grain|bean||cannellini; cannellini bean; cannelini bean; butter bean; haricot bean; haricot; navy bean; white navy bean; great northern bean; lima bean; bean; canned bean; mixed bean
baked-beans|Baked Beans|pantry|bean|MW|baked bean
broad-bean|Broad Beans & Edamame|vegetable|bean||fava bean; fava; edamame; edamame bean
black-eyed-pea|Black-Eyed & Pigeon Peas|grain|bean||black eyed pea; black eyed bean; black eye pea; pigeon pea; gungo pea
lentil|Lentils & Split Peas|grain|bean||red lentil; green red lentil; french lentil; toor dal; yellow split pea; split pea; urad dal; moong dal; mung bean; dal; masoor dal; green split pea; daal; mung bean paste
soybean|Soybeans|grain|bean||soya bean; soy bean; tvp; textured vegetable protein; soya chunk; soya mince; soy protein; natto
tofu|Tofu & Tempeh|grain|cheese||silken tofu; marinated tofu; bean curd; tempeh; smoked tofu
hummus|Hummus|pantry|bean||houmous
falafel|Falafel|pantry|bean|W|
almond|Almonds|nut|nut|N|ground almond; almond flour; almond paste; almond meal; almond butter; flaked almond
almond-extract|Almond Extract|pantry|nut|N|almond essence; almond aroma; bitter almond; amaretto; bitter almond aroma; bitter almond extract
marzipan|Marzipan|sweet|candy|NE|
walnut|Walnuts|nut|nut|N|walnut oil
pecan|Pecans|nut|nut|N|pecan nut
peanut|Peanuts|nut|nut|N|groundnut; peanut brittle
peanut-butter|Peanut Butter|pantry|nut|N|peanut sauce; satay sauce
cashew|Cashews|nut|nut|N|cashew nut
hazelnut|Hazelnuts|nut|nut|N|hazlenut; nougatine; nougat; praline
pistachio|Pistachios|nut|nut|N|pistachio paste; pistachio nut; pistachio cream
pine-nut|Pine Nuts|nut|nut|N|pine kernel; pinenut
chestnut|Chestnuts|nut|nut|N|
mixed-nuts|Mixed Nuts|nut|nut|N|nut; mixed nut; macadamia; macadamia nut; brazil nut; nut butter
nutella|Chocolate Hazelnut Spread|sweet|chocolate|NDX|hazelnut spread; chocolate spread; gianduja; chocolate hazelnut spread
sesame|Sesame Seeds|nut|spice||sesame seed
tahini|Tahini|pantry|sauce||tahini paste; chinese sesame sauce; sesame paste; tahina; tahini sauce; tehina
seeds|Other Seeds|nut|spice||poppy seed; poppyseed; seed; sunflower seed; pumpkin seed; chia; chia seed; flax seed; flaxseed; linseed; flax; flax egg; hemp seed; nigella; nigella seed; achiote seed; mahleb; psyllium husk; psyllium; khus khus; hemp heart
salt|Salt|spice|spice||kosher salt; sea salt; table salt; rock salt; celery salt; pickling salt; curing salt; black salt; msg; monosodium glutamate; sal; himalayan salt; seasoned salt; salt flake; sea salt flake; himalayan pink salt; pink salt
pepper|Black Pepper|spice|spice||black pepper; ground black pepper; peppercorn; black peppercorn; white pepper; kampot pepper; ground pepper; white peppercorn; pepper powder
water|Water|other|soup||ice; ice cube; soda water; ice water; sparkling water; club soda; seltzer; mineral water; pasta water
oil|Cooking Oil|pantry|oil||vegetable oil; sunflower oil; rapeseed oil; canola oil; canola; corn oil; neutral oil; cooking oil; grapeseed oil; avocado oil; soybean oil; cooking spray; safflower oil; palm oil; rice bran oil; non stick spray; nonstick spray; nonstick cooking spray
olive-oil|Olive Oil|pantry|oil||virgin olive oil; extra virgin olive oil; evoo; truffle oil; garlic oil; olive oil spray
peanut-oil|Peanut Oil|pantry|oil|N|ground nut oil; groundnut oil
sesame-oil|Sesame Oil|pantry|oil||sesame seed oil; toasted sesame oil
shortening|Shortening|pantry|oil|MD|crisco; cooking fat; fat; baking fat; frying fat
vegetable-shortening|Vegetable Shortening|pantry|oil||
vinegar|Vinegar|pantry|sauce||white vinegar; red wine vinegar; white wine vinegar; wine vinegar; apple cider vinegar; cider vinegar; sherry vinegar; champagne vinegar; spirit vinegar
malt-vinegar|Malt & Black Vinegar|pantry|sauce|W|black vinegar; chinkiang vinegar; chinese black vinegar; chinese vinegar; dark vinegar
balsamic-vinegar|Balsamic Vinegar|pantry|sauce||balsamic; balsamic glaze
rice-vinegar|Rice Vinegar|pantry|sauce||rice wine vinegar; seasoned rice vinegar; sushi vinegar
soy-sauce|Soy Sauce|pantry|sauce|W|soya sauce; dark soy sauce; light soy sauce; dark soy; light soy; tamari; shoyu; liquid amino; soy; maggi; kecap manis; sweet soy sauce; ponzu
hoisin-sauce|Hoisin & Plum Sauce|pantry|sauce|WX|hoisin; duck sauce; plum sauce
teriyaki-sauce|Teriyaki & Stir-Fry Sauce|pantry|sauce|WFX|teriyaki; stir fry sauce; tonkatsu sauce; okonomiyaki sauce; black bean sauce
bean-paste|Fermented Bean Paste|pantry|sauce|WF|doubanjiang; chilli bean paste; chili bean paste; fermented black bean; miso; miso paste; white miso; doenjang; soybean paste; bean sauce; broad bean paste; black bean paste; soy bean paste; dou chi
gochujang|Gochujang & Pepper Paste|pantry|pepper|W|red pepper paste; pepper paste; korean chili paste
hot-sauce|Hot Sauce|pantry|pepper|V|hotsauce; tabasco; tabasco sauce; tobasco sauce; chilli sauce; chili sauce; sriracha; sriracha sauce; sweet chilli sauce; sweet chili sauce; thai chilli jam; salsa lizano; sambal; sambal oelek; buffalo sauce; piri piri sauce; chili paste; chilli paste; chili oil; chilli oil; chili garlic sauce; hot pepper sauce; frank's red hot; frank's hot sauce; yibin chili oil; redhot; redhot sauce; frank redhot; franks red hot; sriacha; spicy sauce; nashville hot sauce; red hot
salsa|Salsa & Enchilada Sauce|pantry|tomato|W|green salsa; pico de gallo; pico de gallo sauce; salsa verde; enchilada sauce; taco sauce; tomatillo; mole
bbq-sauce|Barbecue Sauce|pantry|sauce|WFX|barbeque sauce; barbecue sauce; bbq sauce; brown sauce; steak sauce; a1 sauce
mayonnaise|Mayonnaise|pantry|sauce|E|mayo; aioli; tartar sauce; miracle whip; kewpie; mayonnese; mayonaise
mustard|Mustard|pantry|sauce|W|dijon mustard; dijon; english mustard; mustard powder; mustard seed; wholegrain mustard; yellow mustard; mustard oil; black mustard seed; yellow mustard seed
horseradish|Horseradish & Wasabi|pantry|spice|DE|wasabi; horseradish sauce; horseradish cream
salad-dressing|Salad Dressing|pantry|sauce|FEDWX|vinaigrette dressing; vinaigrette; ranch; ranch dressing; caesar dressing; italian dressing; dressing; ranch seasoning; caesar
pesto|Pesto|pantry|herb|DRN|green pesto; basil pesto; red pesto
chimichurri|Chimichurri, Sofrito & Garlic Sauce|pantry|herb|X|chimichurri sauce; garlic sauce; alino sauce; alinos sauce; sofrito
harissa|Harissa|pantry|pepper||harissa spice; harissa paste; rose harissa
thai-curry-paste|Thai Curry Paste|pantry|curry|FN|thai red curry paste; thai green curry paste; red curry paste; green curry paste; panang curry paste; massaman curry paste; yellow curry paste; tom yum paste; thai curry paste
curry-paste|Curry Paste & Roux|pantry|curry|WDX|madras paste; tikka masala paste; tandoori paste; korma paste; curry sauce; curry roux; tikka paste
curry-powder|Curry Powder|spice|curry||curry; jamaican curry powder; madras curry powder
garam-masala|Garam Masala|spice|curry||masala; chaat masala; biryani masala; chana masala; tandoori masala
curry-leaf|Curry Leaves|spice|herb||
stock|Stock, Broth & Gravy|pantry|soup|MFWDX|broth; stock cube; bouillon; bouillon cube; gravy; gravy mix; gravy granule; cream of mushroom soup; cream of chicken soup; cream of celery soup; onion soup mix; beef gravy; chicken gravy; condensed soup; soup; demi glace; bone broth; bullion; bulion
chicken-stock|Chicken Stock|pantry|soup|MW|chicken stock cube; chicken broth; chicken bouillon; chicken bouillon cube; chicken bouillon powder; chicken cube; better than bouillon
beef-stock|Beef Stock|pantry|soup|MW|beef broth; beef stock cube; beef bouillon; beef bouillon cube; beef stock concentrate; lamb stock; lamb stock cube; consomme; oxo cube; beef consomme
vegetable-stock|Vegetable Stock|pantry|soup|W|vegetable stock cube; vegetable broth; vegetable bouillon; veggie broth; veggie stock; vegetable bouillon cube; mushroom stock; mushroom broth; veg stock; vegetable soup base
sugar|Sugar|sweet|sugar||caster sugar; castor sugar; granulated sugar; cane sugar; white sugar; sugar syrup; simple syrup; stevia; erythritol; sweetener; sweetner; rock sugar; dextrose; glucose; cinnamon sugar; sugar cube
brown-sugar|Brown Sugar|sweet|sugar||muscovado; muscovado sugar; light muscovado sugar; demerara; demerara sugar; dark brown soft sugar; light brown soft sugar; dark soft brown sugar; soft brown sugar; piloncillo; jaggery; palm sugar; coco sugar; coconut sugar; panela
powdered-sugar|Powdered Sugar|sweet|sugar||icing sugar; confectioner sugar; confectioner's sugar; confectioners' sugar; icing; frosting; sugar powder; confectionary sugar; confectionery sugar
vanilla-sugar|Vanilla Sugar|sweet|sugar||vanillin sugar
honey|Honey|sweet|honey|H|honey mustard
maple-syrup|Maple Syrup|sweet|honey||pancake syrup
syrup|Syrup & Treacle|sweet|honey||golden syrup; black treacle; treacle; molasses; molasse; corn syrup; agave; agave nectar; agave syrup; stroop; sirop de liege; glucose syrup
jam|Jam & Chutney|sweet|jam||raspberry jam; apricot jam; blackcurrant jam; strawberry jam; plum jam; sorrel jam; red wine jelly; marmalade; redcurrant jelly; jelly; mango chutney; chutney; orange marmalade; apricot preserve; quince paste; cherry jam; fig jam; apricot marmalade
mincemeat|Mincemeat & Christmas Pudding|sweet|pie|MWDEX|christmas pudding
chocolate|Chocolate|sweet|chocolate|DX|dark chocolate; milk chocolate; white chocolate; plain chocolate; bittersweet chocolate; semisweet chocolate; semi sweet chocolate; chocolate syrup; chocolate sauce; hot chocolate; fudge; hot chocolate mix; coverture
chocolate-chips|Chocolate Chips|sweet|chocolate|DX|chocolate chip; white chocolate chip; dark chocolate chip; chocolate chunk
cocoa|Cocoa Powder|sweet|chocolate||cocoa powder; cacao; cacao powder; cocoa butter; cacao nib
caramel|Caramel & Dulce de Leche|sweet|candy|D|dulce de leche; caramel sauce; caramelized sugar sauce; toffee; toffee popcorn; butterscotch; toffee sauce
marshmallow|Marshmallow|sweet|candy|GMVX|marshmallow fluff
candy|Candy & Sprinkles|sweet|candy|XDNGWM|mar bar; turkish delight; candy cane; sprinkle; hundred and thousand; licorice; liquorice
meringue|Meringue|sweet|cake|EX|meringue nest
vanilla|Vanilla|sweet|spice||vanilla extract; vanilla pod; vanilla bean; vanilla essence; vanilla powder; vanilla bean paste; vanilla aroma; vanillin; rum extract; rum aroma; maple extract; vanila extract; vanilla paste
baking-powder|Baking Powder|pantry|flour||cooking powder
baking-soda|Baking Soda|pantry|flour||bicarbonate of soda; bicarbonate soda; bicarb; sodium bicarbonate; bicarbonate; lye; lye water; alum; ammonium
cream-of-tartar|Cream of Tartar & Citric Acid|pantry|flour||citric acid; tartaric acid; sodium citrate
yeast|Yeast|pantry|bread||nutritional yeast; instant yeast; dry yeast; active dry yeast
sourdough-starter|Sourdough Starter|grain|bread|W|starter; levain; sourdough discard; poolish
food-colouring|Food Colouring|other|candy|V|food coloring; food colour; food color; food dye
liquid-smoke|Liquid Smoke|pantry|sauce||
ginger|Ginger & Galangal|spice|onion||galangal; galangal paste; ginger paste; ginger root; root ginger; ginger garlic paste; garlic ginger paste; stem ginger; candied ginger; pickled ginger; crystallized ginger; gingerroot
ground-ginger|Ground Ginger|spice|spice||ginger powder; dried ginger; powdered ginger; dry ginger
garlic-powder|Garlic Powder|spice|garlic||garlic granule; garlic salt; granulated garlic; dried garlic; powdered garlic
onion-powder|Onion Powder|spice|onion||onion salt; ground onion; dried onion; onion flake; onion granule; granulated onion; minced dried onion
fried-onion|Crispy Fried Onions|pantry|onion|W|fried onion; crispy onion; fried shallot; crispy fried onion
cinnamon|Cinnamon|spice|spice||ground cinnamon; cinnamon stick; cinnamon powder; cassia; cassia bark; cinammon; cinnamon bark; cinnamom; cinamon; cinamon bark; cinnamom stick
nutmeg|Nutmeg & Mace|spice|spice||mace; nuez moscada; muskat
clove|Cloves|spice|spice||ground clove; whole clove
allspice|Allspice|spice|spice||all spice; allspice berry; pimento berry
cardamom|Cardamom|spice|spice||cardomom; cardamon; cardamom pod; cardamom seed
star-anise|Star Anise & Aniseed|spice|spice||anise; aniseed; anise seed; anise star; anis; anise extract
cumin|Cumin|spice|spice||cumin seed; black cumin; jeera; cumin powder
coriander-seed|Ground Coriander|spice|spice||ground coriander; coriander powder; coriander seed; ground coriander seed; dried coriander; coriander ground
caraway|Caraway & Celery Seed|spice|spice||caraway seed; dill seed; celery seed; ajwain; carom seed
fennel-seed|Fennel Seeds|spice|spice||ground fennel; fennel powder; ground fennel seed
fenugreek|Fenugreek & Asafoetida|spice|spice||fenugreek seed; fenugreek leaf; kasuri methi; methi; asafoetida; hing; asafetida
turmeric|Turmeric|spice|spice||tumeric; turmeric powder; curcuma
paprika|Paprika|spice|spice||paprika powder; pimenton; smoked paprika; paprica
saffron|Saffron|spice|spice||saffron thread; saffron strand
sumac|Sumac|spice|spice||
sichuan-pepper|Sichuan Pepper|spice|spice||sichuan peppercorn; szechuan pepper; szechuan peppercorn; szechwan pepper; szechwan peppercorn; sansho; togarashi
five-spice|Chinese Five Spice|spice|spice||five spice; five spice powder; 5 spice; chinese five spice powder; chinese 5 spice; 5 spice powder; chinese 5 spice powder
mixed-spice|Warm Spice Mix|spice|spice||gingerbread spice; speculaas spice mix; speculaas spice; pumpkin pie spice; pumpkin spice; apple pie spice; ras el hanout; kabse spice; baharat; seven spice; 7 spice
cajun-seasoning|Cajun & Jerk Seasoning|spice|spice|W|cajun; jerk; jerk seasoning; creole seasoning; old bay; old bay seasoning; cajun spice; tony chachere
taco-seasoning|Taco & Annatto Seasoning|spice|taco|W|fajita seasoning; adobo; sazon; sazon goya with azafran; adobo sauce; achiote paste; achiote; annatto; chili seasoning; burrito seasoning; taco spice; sazon goya
seasoning|Seasoning Mix|spice|spice|X|all purpose seasoning; spice mix; seasoning mix; spice; poultry seasoning; rub; lemon pepper; vegeta; za'atar; zaatar; pickling spice; spice blend
parsley|Parsley|spice|herb||chervil; flat leaf parsley; parsely
cilantro|Cilantro (Fresh Coriander)|spice|herb||coriander; coriander leaf; fresh coriander; culantro
basil|Basil|spice|herb||thai basil; holy basil
mint|Mint|spice|herb||hot mint; peppermint; spearmint; peppermint extract
oregano|Oregano & Marjoram|spice|herb||marjoram; origan; majoran
thyme|Thyme & Savory|spice|herb||summer savoury; savoury herb; summer savory; dried leaf of summer savoury; savoury
rosemary|Rosemary|spice|herb||
sage|Sage|spice|herb||
dill|Dill|spice|herb||dill weed; dill frond; dillweed
tarragon|Tarragon & Other Herbs|spice|herb||sorrel; dried sorrel; bouquet garni; lavender; epazote; lovage; hibiscus; lemon verbena; lemon balm; perilla; shiso; tarragon leaf; hibiscus flower
italian-seasoning|Mixed Herbs|spice|herb||italian herb; mixed herb; herbes de provence; herb; herb de provence; provencal herb; italian spice; mixed dried herb
bay-leaf|Bay Leaf|spice|herb||bay; laurel leaf; laurel; bayleaf; loorber leaf; bayleave
lemongrass|Lemongrass|spice|herb||lemon grass; lemongrass stalk; lemongrass paste; lemon grass stalk
juniper|Juniper Berries|spice|berry||juniper berry
flower-water|Rose & Orange Blossom Water|pantry|spice||orange blossom water; rose water; rosewater; orange flower water; rose petal; rose syrup; orange blossom
red-wine|Red Wine|drink|juice|V|marsala; marsala wine; port; port wine; madeira; burgundy; dry red wine
white-wine|White Wine|drink|juice|V|wine; prosecco; champagne; vermouth; dry vermouth; dry white wine; cava; dry wine; cooking wine; sparkling wine; white cooking wine; white whine; riesling; pinot grigio; sauvignon blanc
rice-wine|Rice Wine, Sake & Mirin|pantry|juice|WV|mirin; sake; shaoxing; shaoxing wine; shaoxing rice wine; chinese cooking wine; chinese rice wine; shaoxing cooking wine; rice cooking wine
sherry|Sherry|drink|juice|V|cooking sherry; sherry wine
beer|Beer|drink|juice|WV|stout; guinness; lager; ale; dark beer; weissbier
cider|Cider & Apple Juice|drink|apple|V|apple cider; hard cider; apple juice; calvados; apple brandy
rum|Rum|drink|juice||cachaca
brandy|Brandy & Cognac|drink|juice||cognac; kirsch; grappa; armagnac; pisco; schnapp; aguardente
spirits|Vodka, Gin & Whisky|drink|juice|W|vodka; gin; whisky; whiskey; bourbon; tequila; absinthe; everclear; scotch; mezcal; ouzo; pastis; alcohol; pernod; mistra
liqueur|Liqueur & Bitters|drink|juice|DNEVX|grand marnier; cointreau; orange liqueur; triple sec; kahlua; coffee liqueur; bailey; curacao; irish cream; limoncello; angostura bitter; bitter; campari; aperol
coffee|Coffee|drink|coffee||cafe la llave; espresso; espresso powder; nescafe; coffee bean; coffee granule
tea|Tea|drink|tea||black tea; green tea; tea bag; matcha; tea leaf; earl grey; yerba mate; chamomile; assam
soda|Soda & Soft Drinks|drink|juice|X|ginger cordial; ginger ale; cola; coca cola; tonic water; lemonade; ginger beer; sprite; 7 up; coke; root beer; lemon lime soda; soft drink; tonic
`;

// Words that describe quantity, cut, freshness, size, container or purpose and never change
// what an ingredient is. Compared after singularising.
export const FLUFF = `
tblsp tblspn tbls tbl lbs lb gm gal qt pt pck pcs lt ml milliliter kilo handfull sprinking spinkling spinking clear blend deli rubbed pulp square cloves miniature elbow unrefined refined
too have do usually overnight before prepared replace try their something right matter which even really known worth most should after done undiluted aromatic food purpose metric
couple distilled brewed infused neutral cocktail flower twig branch ribbon sliver slivered essence extract spray bird eye fast action skimmed semi unseasoned seasoned rendered grained
wholegrain meaty streaky smoky smokey frond uncoocked skinnless seperated grounded applewood heart edible elongated finishing gently briefly lengthway tail rack break reserve soak suitable possible slightly
unprocessed unfiltered marbled texture appearance close generally sometime these those my go never cant how did what she there you'd sure common likely mealy fragrant untreated delicate
a an and or of the to for with in on at as if from into by per about around approximately approx roughly circa ca up until plus more less extra
each some any few several lot little bit half quarter third whole part additional another other else enough optional optionally needed need necessary desired
required you your i we use using used can will would like prefer preferred preferably ideally recommended better best good great nice favourite favorite choice
such depending depend size sized large medium small tiny big mini baby jumbo regular normal standard thick thin thinly thickly long short wide heaping heaped
level scant generous generously packed lightly firmly loosely tightly roughly coarsely finely very well freshly fresh dried dry frozen raw cooked uncooked
canned tinned jarred bottled can tin jar bottle box bag packet pack package pkg sachet container carton tub tube stick clove head bulb stalk rib sprig bunch
handful pinch dash splash drizzle knob dollop cube block piece chunk slice strip wedge ring round rasher fillet filet leaf stem root floret ear sheet
cup teaspoon tablespoon tsp tbsp tbs tb gram g gr kg mg ml cl dl l liter litre oz ounce lb pound pint quart gallon fl fluid inch cm mm degree stick x ea
chopped sliced diced minced crushed grated shredded ground peeled unpeeled deseeded seeded deveined de veined cored trimmed halved quartered cubed julienned
mashed beaten whisked melted softened soft hard firm ripe unripe overripe warm cold hot cool cooled chilled boiling boiled tepid lukewarm room temperature
toasted roasted untoasted unroasted smoked salted unsalted unsweetened sweetened sweet sour bitter mild spicy plain natural organic pure real quality high low reduced
full light lite lean fatty skin skinless boneless bone boned skinned shell shelled unshelled pitted stoned rinsed washed drained soaked dissolved squeezed
freerange free range old day leftover ready made homemade home store bought shop pre cut pressed sifted separated divided split torn picked removed reserved
remaining rest serve serving garnish garnishing decorate decoration dusting sprinkle sprinkling topping top taste frying fry deep shallow greasing grease
brushing rolling coating drizzling cooking baking glaze glazing filling marinade marinating dressing sauce soup salad stew dough cake dish recipe
red green yellow white black brown orange purple golden dark pale bright color colour coloured colored mixed assorted variety different type kind style
thai italian spanish french greek mexican chinese japanese korean indian turkish english british american european hungarian portuguese swiss german polish
jamaican moroccan lebanese irish scottish danish dutch norwegian swedish belgian russian california persian hawaiian asian local traditional classic original authentic
weight weighing total equal amount quantity least maximum max min minimum minute min hour time one two three four five six seven eight nine ten dozen
double single triple first second third last is are be it its this that them they not no non without instead substitute alternative alternatively alternately
also may might either both all only just rather than then when but so over under end tip edge side center middle inner outer uncut thawed defrosted
fat percent solid liquid powder powdered granulated granule flake flaked crumbled blended pureed puree strained filtered blanched stewed braising stewing
grilled crispy crunchy creamy smooth coarse fine stringy waxy floury starchy seedless unwaxed strong stale day crusty tender young mature aged grade virgin
brand name e g i.e eg ie etc note see above below here separately together individually own per person people portion thereof
instant quick rapid rise active easy old fashioned cut bite matchstick lengthwise crosswise diagonal diagonally angle across half moon
chop breast thigh drumstick wing leg loin shoulder cutlet tenderloin mince shank neck belly knuckle chunky meat flesh fleshed juice zest rind peel juiced zested
stuffed stuffing attached intact cleaned scrubbed patted dabbed debearded gutted scaled butterflied tied rolled folded flattened pounded bashed bruised smashed cracked
enriched fortified unbleached bleached sodium sugar-free unflavored unflavoured flavored flavoured pasteurized pasteurised cured uncured wild caught farmed steamed
medium-sized scattered extra-large thread strand pod seed berry kernel crumb grain paste stock concentrate concentrated condensed packed pat dot drop scoop shaving shaved curl
marinated pickled brined frenched wedge wedged peppered bitesize spear stringless topped tailed washed chilli chili whichever whatever however many much
shot measure spoon spoonful glass mug bowl bucket pot pan heap mound splash sprinkle layer base main ingredient flavour flavor flavoring flavouring seasoning season
add adding added put make making keep set aside later bring let cover coat spread brush line roll make work save discard mix stir combine wish want love think
loaf baguette cob clump crown sack can't don't won't isn't doesn't buy get find available supermarket market grocery store shop fridge freezer
crystal bar disc batch thumb finger palm length width thickness heat shape shaped cleaned ratio similar equivalent otherwise important important: including include
vegan vegetarian dairy gluten sugarfree lowfat nonfat fatfree cherry grape beef new king tiger french plus-size optional: garnish: approx. ca. half-inch breadmaking
`;

// Ignore as whole lines: not an ingredient at all.
export const NOT_INGREDIENT = /^(?:for (?:the )?(?:bechamel|bites|sauce|dough|filling|serving|garnish)|optional(?: toppings?| ingredients?)?|toppings?|garnish|equipment|utensils?|special equipment|to serve|notes?|jar|patience.*|the following options.*|(?:a |an |two |one |some |large |small |high-sided |oven-safe |metal |well-washed |glass |slow |meat |kitchen |candy |digital |of |\d+ )*(?:wood chips.*|parchment(?: paper)?|baking paper(?: square.*)?|alumini?um foil|tin foil|foil|cling film|plastic wrap|tooth ?picks?|skewers?|(?:wooden|bamboo|metal) skewers?|kitchen twine|butcher'?s? twine|cheese ?cloth|cooking twine|string|coffee filters?|thermometers?|thermos(?:es)?\b.*|glass jars?|marbles?\b.*|stones?|slow cooker|cooker|pot which.*|pan|oven-safe pan|.*strainer wide.*|reynold'?s oven bag|.*oven bag|grinder|scoby holder))s?:?$/i;

export const CATS = ['meat', 'seafood', 'dairy', 'vegetable', 'fruit', 'grain', 'spice', 'pantry', 'sweet', 'nut', 'drink', 'other'];
