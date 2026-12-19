/* CB.sprites: original pixel art, stored as string grids (no image files).
 *
 * API
 *   CB.sprites.draw(name, {scale=3})  -> <canvas> (aria-hidden, crisp; 16*scale px square)
 *   CB.sprites.url(name, scale=1)     -> PNG data URL (cached)
 *   CB.sprites.frames(name, scale=1)  -> data URLs of the idle frames (cat, hen: 4; others: 1). ~350ms a frame looks right.
 *   CB.sprites.has(name) / names()    -> unknown names draw `pot`
 *   CB.sprites.frame9(kind, scale=3)  -> PNG data URL of a nine-slice border, already enlarged `scale` times
 *   CB.sprites.frameInfo(kind, scale=3) -> {size, slice, scale}: slice is in OUTPUT pixels, so it is also the natural border width
 *   CB.sprites.frameCSS(kind, scale=3)  -> a ready `border-image` shorthand value
 *   CB.sprites.installFrames(scale=3, el=document.documentElement)
 *        sets --frame-wood, --frame-parchment, --frame-slot, --frame-slot-active, --frame-button,
 *        --frame-button-press on el. In CSS: border: 24px solid transparent; border-image: var(--frame-wood);
 *
 * Nine-slice sizes in art pixels (multiply by scale):
 *   wood 40px image, slice 8 | parchment 40/8 | slot 16/4 | slot-active 16/4 | button 20/6 | button-press 20/6
 *   Use `repeat`, not `stretch`, for the edges and centre (frameCSS does): the textures tile.
 *   At the default scale 3 that is border-width 24px, 24px, 12px, 12px, 18px, 18px.
 *
 * Grid format: "@name" then rows of palette letters, "." is clear. Grids are at most 14x14, centred on a
 * 16x16 tile, and the plum outline round the silhouette is added by code (lighter on the lit top-left side).
 * "z" (steam) never gets an outline. "@name#1" is an extra animation frame.
 */
(function () {
  'use strict';
  window.CB = window.CB || {};

  var PAL = {
    k: '#3a1d2e', K: '#6b3a45',
    '1': '#ff7d66', r: '#dc3b3b', R: '#9e2440',
    '2': '#ffbe55', o: '#f08a2c', O: '#bf561f',
    '3': '#fff3a6', y: '#ffd84a', Y: '#e5a32c',
    l: '#a3db55', g: '#5cab3c', G: '#35733b', d: '#1f4a3c',
    c: '#aee2f7', b: '#4a90e0', B: '#3157a6',
    t: '#45bfae', T: '#26798a',
    q: '#cf93e6', p: '#9350ba', P: '#5f3088',
    '4': '#ffd6d6', i: '#ff9fb4', I: '#dd6488',
    S: '#f9d592', s: '#e5a75e', n: '#bb7138', N: '#834628', m: '#57291f',
    w: '#fffdf3', e: '#f5e4c2', E: '#d2b088',
    W: '#dfe9f2', a: '#c3cad6', A: '#8b91a8', x: '#5b5b78', X: '#40405c',
    z: '#cdb6bb'
  };
  var OUT_DARK = '#3a1d2e', OUT_LIT = '#5e2f3c';
  var SIZE = 16;

  var ART = `
@chicken
....nssssn....
...nsSSsssnn..
..nsSSSssssnn.
.nsSwSsssssnnN
.nsSSssssssnnN
.nsSsssssssnnN
.nssssssssnnnN
..nsssssnnnnN.
..nnnsnnnnNN..
...wennnNN....
.wwwEN........
wwwwE.........
wwEwE.........
.E.wE.........
@beef
.....wwwww....
..wwwIIrrrww..
.wIIrrrrrrrrw.
wIrrr4rrrr4rrw
wrrwwrrr4rrrrw
wrrweErr4rrrRw
wrrrEwrrrr4rRw
.wr4rrrrrrrRwE
.wrrrrr4rrRRwE
..wwrrrrRRwwEr
...EwwwwwwEErR
....RRrrrrRRR.
.....RRRRRR...
@pork
..rrr.....rrr.
.r44Irr.rr44Ir
r4wwwIIrI4www4
4wIII44w44wIIw
wIrrrIIwwIIrrI
IrRRRrrIIrrRRr
.R...RRrrRR..R
..rrr.....rrr.
.r44Irr.rr44Ir
r4wwwIIrI4www4
4wIII44w44wIIw
wIrrrIIwwIIrrI
IrRRRrrIIrrRRr
.R...RRrrRR..R
@lamb
...........ww.
..........wwww
.........wwEwe
........wwE.E.
.......wwE....
..wwwwwwE.....
.wIIIIIwww....
wIrrrrrrrww...
wIr4rrrr4rw...
wrrr44rrrrw...
wrrrrr4rrRwE..
wrr4rrrrRRwE..
.wrrrrRRRwE...
..wwwwwwwE....
@fish
......BBB.....
.....BbbBB....
...bbbbbbbb..b
..bccbbbbbbBbb
.bccccbcbbbbbB
bcwkcbbbcbbbB.
bcwwcbcbbbcbB.
bbcccbbbcbbbbB
.wwwwwbcbbwBbb
..wwwwwwwwW..b
...aWwwwWa....
.....aaa......
@shrimp
..r...........
...r..1111....
...44111111rr.
..4kk4111r111r
.441144r111r1r
11111..r.11r1r
..r.r....1r11r
.........11r1r
........11r11r
.......1r111r.
..r1..1r11rr..
.r1111r11rr...
.rr11rrr......
@egg
....wwww......
..wwwwwwww....
.wwwwwwwwwww..
.wwwwyyyywwwww
wwwwy33yyywwww
wwwy33yyyyYwww
wwwy3yyyyyYwWw
.wwyyyyyyYYwWw
.wwwyyyyYYwwW.
wwwwwYYYYwwWW.
wwwwwwwwwwWW..
.wWwwwwwwWW...
..WWW.WWWW....
@cheese
.........yyy..
.......yy33yy.
.....yy333333y
...yy3333333yy
.yy333333333yY
yyyyyyyyyyyyyY
yyyyyyyOOyyyyY
yyOOyyyOYyyyyY
yyOYyyyyyyyyyY
yyyyyyyyyOOOyY
yyyyOOyyyOYYyY
YYYYYYYYYYYYYY
@milk
.....bbbb.....
.....bBBB.....
.....WwwW.....
.....WwwW.....
....WwwwwW....
...WwwwwwwA...
...wwwwwwwW...
...wwbbbbwW...
...wwbccbwW...
...wwbccbwW...
...wwbbbbwW...
...wwwwwwwW...
...wwwwwwWW...
...WWWWWWWA...
@bread
....nnnnnn....
..nnssssssnn..
.nssSSsSSsSSn.
nssSSsSSsSSssn
nsSSssSsssSssn
nsSsssssssssnN
nssssssssssnnN
nnssssssssnnnN
nnnnnnnnnnnnNN
.NnnnnnnnnnNN.
..NNNNNNNNNN..
@rice
.....wwww.....
...wwwwwwww...
..wwewwwwewwe.
.wwwwwewwwwwe.
.wewwwwwwewwwe
bbbbbbbbbbbbbb
bccbbbbbbbbbbB
.bcbbbbbbbbBB.
.bbbbwwwbbbBB.
..bbbbbbbbBB..
...bbbbbBBB...
....BBBBBB....
@pasta
.....RrrrR....
....rr1rrrR...
...yrNnrnNry..
..y3yrrrrryYy.
.y3yYyrryYy3yY
.yYy3yYyYy3yYy
yy3yYy33yYy3yY
yYyyyYyyyYyyYY
WyYyYyyYyyYYyA
wWWYYYYYYYYWWA
.WwwwwwwwwwWA.
..AAAAAAAAAA..
@noodles
..........n.n.
.........n.n..
........n.n...
..G.wwwn.n....
.GGwyywwyyyy..
.Gy3wwyy3yy3y.
rryyyyyyyyyyrr
r1rrrrrrrrrrrR
rwwrwwrwwrwwrR
.r1rrrrrrrrRR.
..rrrrrrrrRR..
...rrrrrrRR...
....RRRRRR....
@soup
....z...z.....
...z...z......
....z...z.....
...z...z......
..eeeeeeeeee..
.eoo2ooogoooE.
eooog22ooo2ooE
ewoooooogoooeE
ewweeeeeeeeeEE
.wweeeeeeeeEE.
.eweeeeeeeEEE.
..eeeeeeeEEE..
...EEEEEEEE...
@stew
....z...z.....
...z...z......
....z...z.....
...oo..SS.gg..
.NoooNnSssNgN.
NmmomnmssmmmmN
NnNNNNNNNNNNnN
nsnnnnnnnnnnnN
nssnnnnnnnnnNN
.nsnnnnnnnnNN.
.nnnnnnnnnnNN.
..nnnnnnnNNN..
...NNNNNNNN...
@curry
...z...z......
....z...z.....
.....wwww.....
...wwwwwwe.lg.
..wwewwwewolG.
xwwwwwewww2ooX
xooowoww2oooox
Ao2ooorooooroX
xAAAAAAAAAAAAX
xWaxxxxxxxxxxX
.xaxxxxxxxxXX.
.xxxxxxxxxxXX.
..xxxxxxxXXX..
....XXXXXX....
@salad
.....ll..gg...
..gglllggllg..
.gllgrrlgglgl.
.lgg1rrglwwgg.
lllgrRglgwlwGl
gGllggllglwGgg
nnnnnnnnnnnnnn
nsssssnnnnnnnN
.nssnnnnnnnNN.
.nnnnnnnnnnNN.
..nnnnnnnNNN..
...NNNNNNNN...
@burger
....ssssss....
..ssSwSssSss..
.sSSSsSSwsssn.
sSwSsssssssSnn
sSssssSsssssnn
ssssssssssssnn
lgllglgllglggl
yyyyyyyyyyyyyy
NyyNNyyyNNNyNN
NNNNNNNNNNNNNm
nssssssssssssn
.ssssssssssnn.
..nnnnnnnnnn..
@pizza
..nssssssssn..
.nsSSSSSSSSsn.
nsssssssssssnN
.yyyyyyyyyyyY.
.y3yrrryyyyyY.
..yr1rryyyyY..
..yrrrRyrryY..
...yrRyr1rY...
...y3yyrrRY...
....yyyyRY....
....ygyyyY....
.....yyyY.....
.....y3Y......
......Y.......
@taco
....lg.rr.lg..
..lglggrrglNl.
.gNyyyyyyyygrr
.yy333yyyyyylg
yy33yyyyOyyyyg
y33yyyyyyyyyyY
y3yyyOyyyyyyyY
yyyyyyyyyOyyYY
yyyOyyyyyyyyYY
yyyyyyyyyyyYYY
.YYYYYYYYYYYY.
@sandwich
......rr......
......rr......
......E.......
.nssssEsssssn.
nsSSSSSSSSSSsn
nsSSSSSSSSSSsN
lgllgllglllgll
.IIIIIIIIIIIr.
yyyyyyyyyyyyyY
nyYSyyYSSyYSsn
nsSSSSSSSSSSsN
nnssssssssssnN
.NNNNNNNNNNNN.
@pie
....z....z....
...z....z.....
....z....z....
....ssSsss....
..ssRRsRRsSs..
.sRRsRRsRRsRs.
.SsSsSsSsSsSs.
sRRsRRsRRsRRsn
SsSsSsSsSsSsSn
nsnsnsnsnsnsnN
.AaaaaaaaaaaA.
..AaaaaaaaaA..
...AAAAAAAA...
@cake
.....rr.......
....r1rR......
....rrrR......
..iiiRRiiiii..
.i444iiiiiiii.
iiiiiiiiiiiiiI
iIiiIiiiIiiIiI
ISSISSSISSISSn
SSSSSSSSSSSSSs
wwwwwwwwwwwwwE
SSSSSSSSSSSSSs
ssSSSSSSSSSsss
nssssssssssssn
WWWWWWWWWWWWWA
@cookie
....sssss.....
..sSSSssss....
.sSSmsssss..s.
.sSmmsssmms...
sSSsssssmmsss.
sSssssssssssss
ssssmmsssssssn
ssssmmsssmmssn
sssssssssmmsnn
.smmssssssssn.
.smmsssmsssnn.
..nssssmmnnn..
....nnnnnn....
@icecream
.....iiii.....
....i44iiI....
...i4iiiiiI...
...i4iiiiiI...
...iiiiiiII...
..wwiIIiIIwe..
..w3wwwwwweE..
..wwwwwwweeE..
..eEwwEweEEE..
...snsnsnsn...
...nsnsnsnN...
....snsnsN....
.....snsN.....
......sN......
@pudding
......rr......
.....r1rR.....
....NNrRNN....
...NnnnnnnN...
...nssnnnnN...
..yNnnNNnnNyY.
..yYnNyyNnyYY.
..y3yyyyyyyYY.
.y3yyyyyyyyyY.
.y3yyyyyyyyYYY
.yyyyyyyyyyYY.
WWyyyyyyyyYYWA
.WWWWWWWWWWWA.
..AAAAAAAAAA..
@chocolate
.NnmNnmNnm....
.NNmNNmNNmN...
.mmmmmmmmmmm..
.NnmNnmNnmNnm.
.NNmNNmNNmNNm.
.mmmmmmmmmmmm.
.aWaaWaWaaWaA.
.rrrrrrrrrrrR.
.r11rrrrrrrrR.
.rryyyyyyyyrR.
.rrrrrrrrrrrR.
.r1rrrrrrrrrR.
.rrrrrrrrrrRR.
.RRRRRRRRRRRR.
@candy
i............I
Ii..rrrrrr..Ii
iIirwwrrwwRiiI
iiIwwrrwwrriII
.iiwrrwwrrwIi.
..rrrwwrrwwR..
..rrwwrrwwrR..
.iiwwrrwwrrIi.
iiIwrrwwrrRiII
iIirrwwrrRRiiI
Ii..RRRRRR..Ii
i............I
@pancake
.....3333.....
....3yyyyY....
..sNNyyyyNNs..
.sSNNNNNNNNSs.
.sssNsssNNsssn
.nnnNnnnNnnnnN
.sSSNSSSNSSSsn
.ssssssssNsssn
.nnnnnnnnNnnnN
.sSSSSSSSSSSsn
.ssssssssssssn
.nnnnnnnnnnnnN
WwwwwwwwwwwwwA
.AAAAAAAAAAAA.
@donut
....iiiiii....
..ii444iiiii..
.i44iibiiiyii.
.i4yiiiiiiiiI.
i4iiiInnIiibiI
i4iiI....IiiiI
iigiI....IiyiI
iiiiin..niiiiI
siyiiisniiibIs
siiiibiiiiiiIs
ssIiiiiyiigIsn
.ssIIiiiiIIsn.
..snnIIIInnn..
....nnnnnn....
@fruit
.......N......
......Nlg.gg..
.....N.lgggGg.
.qqp.qqpgqqpG.
qwqpqwqpqwqp..
qqppqqppqqpp..
pppPpppPpppP..
..qqpPqqpPqp..
..qwqpqwqpP...
..qqppqqppP...
...ppPpppP....
....qwqp......
....qqpP......
.....PP.......
@apple
........N.ll..
.......N.lgg..
.......N.gG...
..rrrr.Nrrrr..
.r11rrrRrrrrr.
r1ww1rrrrrrrrR
r1w1rrrrrrrrrR
r11rrrrrrrrrrR
rrrrrrrrrrrrRR
rrrrrrrrrrrrRR
.rrrrrrrrrrRR.
.rrrrrrrrrRRR.
..rrrrrrrRRR..
...RRR.RRR....
@berry
....g.g.gg....
..gggglggggg..
.rggGglgGggrr.
r1rgrgGgrgrrrr
1y1rrrgrrryrrR
111rrrrrrrrrrR
r1rryrrryrrrRR
rrrrrrrrrrryRR
.ryrrryrrrrRR.
.rrrrrrrryrRR.
..rrrryrrrRR..
...rrrrrrRR...
....ryrrRR....
.....rRRR.....
@butter
..............
....33333333..
...3yyyyyyyyY.
..3yyyyyyyyYY.
.33333333yYYY.
.yyyyyyyyYYYY.
.yyyyyyyyYYYY.
.yyyyyyyyYYY..
.yyyyyyyyYY...
wwwwwwwwwwwwww
.WWWWWWWWWWWa.
..aaaaaaaaaa..
@lime
.....gggg.....
...gglllggg...
..glll3llggg..
.gll33lllgggG.
.gl33llllgggG.
gll3lllllggggG
gllllllllggggG
gglllllllggggG
ggllllllgggggG
.ggllllggggGG.
.ggggggggggGG.
..GgggggggGG..
...GGggggGG...
.....GGGG.....
@lemon
.......lgg....
......lgGGg...
.....NgG......
....yyyyyy....
..yy333yyyyy..
..y333yyyyyY..
yy333yyyyyyyyy
y333yyyyyyyyyY
yy3yyyyyyyyyYY
..yyyyyyyyyY..
..YyyyyyyyYY..
....YYYYYY....
@carrot
.........g..l.
.......l.gg.lg
.......lgglgG.
........gggGgg
......22ogGg..
.....2ooooG.G.
....22oooooO..
...2oOOooooO..
...2oooooOO...
..2oooooOO....
..2oOooOO.....
.2ooooO.......
.2ooO.........
2oO...........
@potato
.......sssss..
.....ssSSSssn.
....sSSSssssnn
...sSSsssNssnn
..sSSsssssssnn
.sSSssNsssssnn
.sSsssssssnnnN
sSSsssssssnnN.
sSssNsssNnnnN.
sssssssssnnN..
snsssssnnnN...
.nnsssnnNN....
..nnnnNN......
@tomato
......G..g....
...g..Ggg.....
.rrggggGggrrr.
r1rrgGgGgrrrrr
1w1rgrrgGrrrrR
1w1rrrrrgrrrrR
r11rrrrrrrrrRR
rrrrrrrrrrrrRR
rrrrrrrrrrrrRR
.rrrrrrrrrrRR.
..rrrrrrrRRR..
...RRRRRRRR...
@mushroom
....ssssss....
..ssSSssssnn..
.sSSSssssssnn.
.sSSssssSSsnn.
sSSsssssSSsnnN
sssssssssssnnN
sssSSsssssnnnN
nnnnnnnnnnnnNN
.eEeEeEeEeEEE.
...EwwwwwE....
....wwweE.....
....wwweE.....
...wwwweEE....
...eeeeEEE....
@corn
.....yyy......
....y33yY.....
...y3yyyyY....
...3yYyYyY....
...yyyyyyY....
...3yYyYyY..l.
.l.yyyyyyY.lg.
.lg3yYyYyY.lg.
.lgyyyyyyYlgG.
.lgg3yYyYlgG..
..lggyyylggG..
..lgglylggG...
...GgglggG....
.....GGG......
@pumpkin
......GG......
.....GgG.gg...
......gG..g...
..oo2oggoOoo..
.o22oO2ooOoooO
o22ooO2oooOooO
o2oooO2oooOooO
o2oooO2oooOooO
oooooOooooOooO
oooooOooooOooO
oooooOooooOoOO
.ooooOooooOOO.
..OOOOOOOOOO..
@pepper
.......gG.....
......gG......
..lll.gGlgg...
.lllggGGglggG.
lwlggGggggGggG
lwlggGggggGggG
llgggGggggGggG
llgggGggggGggG
lggggGgggGGggG
.ggggGgggGggG.
.ggggGgggGggG.
..gggGgggGgG..
..gGGGgggGGG..
....G.GGG.....
@onion
......E.......
......En......
.....eqp......
....qqpqp.....
..qq4qpqqpp...
.q44qqpqqqpp..
q44qqqpqqqqpp.
q4qqqpqqqpqppp
q4qqqpqqqpqppP
qqqqpqqqqppppP
.qqqpqqqpqppP.
..qqqpqqpppP..
....pppPP.....
.....e.e.e....
@garlic
......wE......
......wE......
.....wwE......
.....wwE......
....wwweE.....
...wwEwwEe....
..wwwEwwwEee..
.wwwEwwwwwEeE.
.wwwEwwwwwEeE.
wwwwEwwwwwEeeE
wwwwEwwwwwEeeE
.wwweEwwwEeeE.
..eeeEeeeEEE..
....nEnEn.....
@eggplant
...........gG.
..........gG..
.......ggggg..
......gglgggG.
.....ppGggGgG.
....pqqppGpG..
...pqqpppppP..
..pqwqppppPP..
.ppqqpppppPP..
.pqqpppppPP...
pppppppppPP...
ppppppppPP....
.PpppppPP.....
..PPPPPP......
@leafy
....lll.lll...
..lllglllglll.
.llgllllglllgl
.lglllgllllgll
lllllglllggllg
llgllllgllllgg
lglllglllglglg
lllggllwlllggg
glllglwwwlgllG
glglllwwwllggG
.glgllwwwlggG.
.GgglgwwwggG..
..GGggwwwGG...
....GGeeG.....
@bean
..rrrr........
.r1wrrR.......
.r1rrrR.ssss..
.rrEErR.sSSssn
.rrrrRR.sSsssn
..RRRR..ssEEsn
........ssssnn
...NNNN..nnnn.
..NnsNNm......
..NnNNNm......
..NNEENm......
..NNNNmm......
...mmmm.......
@nut
.........sss..
.......sSSssn.
......sSsssnsn
......ssnsssnn
......sssssnsn
......ssnsssn.
....sssssssnn.
..sSSsssnsnn..
.sSSsnssssnn..
.sSssssnssnn..
ssnsssssnsn...
sssssnssssn...
.snsssssnn....
..nnnnnnn.....
@honey
...NNNNNNNN...
..NnnnnnnnnN..
...yyyyyyyy...
..y3YYYYYYoO..
.y3YYYYYYYYoO.
.y3YYYYYYYYoO.
.yYwwwwwwwYoO.
.yYwykykcwYoO.
.yYwykykywYoO.
.yYwwwwwwwYoO.
.y3YYYYYYYYoO.
.yYYYYYYYYooO.
..oooooooooO..
...OOOOOOOO...
@jam
...iiwwiiww...
..iiwwiiwwii..
..wwiiwwiiww..
...EEEEEEEE...
..pqppppppPP..
.pqpppppppppP.
.pqwwwwwwwwpP.
.ppwwwgGwwwpP.
.ppwwbbbBwwpP.
.ppwwbBBBwwpP.
.ppwwwBBwwwpP.
.ppwwwwwwwwpP.
.ppppppppppPP.
..PPPPPPPPPP..
@coffee
...z...z......
....z...z.....
...z...z......
..............
.wwwwwwwwww...
wmNNNNNNNNNw..
wwmmmmmmmwwwww
wwwwwwwwwwW..w
wwwwNmwwwwW..W
wwwNmNmwwwW..W
wwwwmNwwwwWWW.
.wwwwwwwwWW...
..wwwwwwWW....
WWWWWWWWWWWA..
@tea
......yy......
.....ttTT.....
...ttttttTT...
...TTTTTTTTTT.
.t.tcttttttT.T
tt.cttttttttTT
.ttcttwttttT.T
.ttcwwywtttT.T
..ttttwttttT.T
...tttttttttT.
...ttttttttT..
...TtttttTTT..
....TTTTTTT...
@juice
..........rr..
.........w....
..oo....r.....
.o2yo...w.....
.o22WWWWrWWW..
..oWyyyyyyyA..
...c2ooooOOA..
...c2ooooOOA..
...c2ooooOOA..
...c2ooooOOA..
....2ooooOA...
....2ooooOA...
....2oooOOA...
....WAAAAAA...
@sauce
......ww......
......wW......
.....wwWW.....
....wwwWWA....
...rrrrrrrR...
..r11rrrrrrR..
..r1rrrrrrrR..
..r1wwggwwrR..
..rrwrrrrwrR..
..rrwrrrrwrR..
..rrwwrrwwrR..
..rrwwwwwwrR..
..rrrrrrrrRR..
..RRRRRRRRRR..
@skewer
.............S
.........nnnS.
........nssnN.
........nsnnN.
.....ll.nnnNN.
....lllgNNNN..
....llggG.....
....lgggG.....
.rrr.GGG......
r11rrG........
r1rrrR........
rrrrrR........
.rrrR.........
S.............
@dumpling
....z....z....
...z....z.....
......ee......
....eeweEe....
..eewEwwEwEe..
.ewwEwwwEwwEe.
.wwEwwwwwEwwE.
wwwwwwwwwwwwEe
wwwwwwwwwwwwwE
wwwwwwwwwwweeE
ewwwwwwwwweeEE
.eeswwwssweeE.
..EssssssssE..
@sushi
...ooooooooo..
..o2w22w22w2o.
.o22w2dd2w22oO
o2w22wdd22w2oO
oow22wdd22wooO
.OOOOOddOOOOO.
.wwwwwddwwwwE.
wwwewwddwwewwE
wwwwwwddwwwwwE
.eEwwEddwEwEE.
..EEEEEEEEEE..
@shellfish
.rr........rr.
r1.r......r.rR
r1rr.w..w.rrrR
.rr..k..k..rR.
..r..r..r..R..
...r111rrrr...
.rr11rrrrrrRR.
r.r1rrrrrrrR.R
.rrrkrrrrkrRR.
r.rrrkkkkrrR.R
..rrrrrrrrRR..
.r..RRRRRR..R.
r............R
@herb
......ll......
.....llgg.....
.....lggG.....
.ll..lgG..gg..
.llgg.G.llgG..
..lggG.GlgG...
...gGG.GgG....
.ll...G.......
.llgg.G.lgg...
..lggGGllgG...
....gGGgGG....
......G.......
......G.......
.....GG.......
@spice
..........Ew..
.........Ewe..
.........we...
........we....
.aaaaaaweaaaa.
aorrorrooorroA
aAAAAAAAAAAAAA
.aWaaaaaaaaAA.
.aWaaaaaaaaAx.
..aaaaaaaaAx..
...aaaaaaAx...
....AAAAAx....
...aaaaaaAAx..
...AAAAAAAxx..
@oil
....ss........
....nN........
....lG........
....lG........
....lG........
...l3YG.......
..l3yYYG......
..l3yYYG......
..lwwwwGlll...
..lwggwlwggg..
..lwgGwlgggrg.
..lwwwwlgggrG.
..lyYYYGgggG..
..GGGGGG.GG...
@flour
...ee....ee...
..eEeeeeeeEe..
...EwwwwwwE...
....nnnnnn....
...eeeeeeeE...
..eweeeeeeeE..
.ewweeYeeeeeE.
.eweeYyYeeeeE.
.eweeYyYeeeEE.
.eweeYyYeeeEE.
.eeeeeYeeeeEE.
.eeeeeYeeeEEE.
..eeeeeeeEEE..
...EEEEEEEE...
@sugar
....wwwwww....
...wwwwwwA....
...WWWWWAA....
...WWWWWAA....
...WWWWWAA....
...WWWWWAA....
.wwkkkkkkwwwww
wwwwwwkwwwwwwA
WWWWWAkWWWWWAA
WWWWWAkWWWWWAA
WWWWWAkWWWWWAA
WWWWWAkWWWWWAA
WWWWWAkWWWWWA.
@pot
......yy......
.....oOOO.....
...oooooooOO..
.oo22ooooooOO.
OOOOOOOOOOOOOO
.o22ooooooooO.
oo2oooooooooOO
oo2oooooooooOO
.o2oooooooooO.
.oooooooooooO.
.ooooooooooOO.
..OOOOOOOOOO..
...xx....xx...
@heart
..rrr...rrr..
.r11rr.rrrrr.
r1ww1rrrrrrrR
r1w1rrrrrrrrR
r11rrrrrrrrrR
rrrrrrrrrrrRR
.rrrrrrrrrRR.
..rrrrrrrRR..
...rrrrrRR...
....rrrRR....
.....rRR.....
......R......
@star
......yy......
......yy......
.....y33y.....
.....y3yy.....
yyyyy33yyyyyyY
.y3333yyyyyyY.
..y33yyyyyyY..
...yyyyyyyY...
...y3yyyyyY...
..yy3yyyyyYY..
..y3yyyyyyYY..
..yyyyYYyyYY..
.yyyYY..YYyYY.
.yYY......YYY.
@clock
....nnnnnn....
..nnwwwwwwnn..
.nwwwwkwwwwwn.
.nwwwwkwwwwwN.
nwwwwwkwwwwwwN
nwwwwwkwwwwwwN
nwkwwwkkkkwkwN
nwwwwwwwwwwwwN
nwwwwwwwwwwwwN
.nwwwwwwwwwwN.
.nWwwwkwwwwWN.
..NNWWWWWWNN..
....NNNNNN....
@coin
....yyyyyy....
..yy3333yyYY..
.y33yyyyyyyYO.
.y3yyyyyyyyYO.
y3yyOOyOOyyyYO
y3yyOOOOOyyyYO
y3yyOOOOOyyyYO
y3yyyOOOyyyyYO
yyyyyyOyyyyyYO
.yyyyyyyyyyYO.
.YyyyyyyyyYYO.
..YYYYYYYYOO..
....OOOOOO....
@book
..RRRRRRRRRR..
.RrrrrrrrrrrR.
.Rr1111111rrR.
.RrrrrrrrrrrR.
.RrrryyyyrrrR.
.Rrry3yyyYrrR.
.RrrryyyyrrrR.
.RrrryYYYrrrR.
.RrrrrrrrrrrR.
.RrrrrrrrrrrR.
.RRRRRRRRRRRR.
.RwwwwwwwwwwE.
.RwEEEEEEEEE..
..RRRRRRRRRR..
@basket
....nnnnnn....
...nn....nn...
..nn..ll..nn..
..n.rrlggg.n..
.nn1rrgooo.nn.
.nrrrRg2ooOnn.
nssssssssssssN
nnnnnnnnnnnnnN
.snnssnnssnnN.
.nssnnssnnssN.
.snnssnnssnnN.
..ssnnssnnsN..
..NNNNNNNNNN..
@calendar
..A......A....
.rArrrrrrArrR.
.rArrrrrrArrR.
.rrrrrrrrrrrR.
.wwwwwwwwwwwE.
.wAAwAAwAAwwE.
.wwwwwwwwwwwE.
.wAAwrrwAAwwE.
.wwwwrrwwwwwE.
.wAAwAAwAAwwE.
.wwwwwwwwwwEE.
.wwwwwwwwwEE..
.EEEEEEEEEE...
@dice
......ww......
....wwwwww....
..wwwwrrwwww..
wwwwwwrrwwwwww
eewwwwwwwwwwEE
eeeewwwwwwEEEE
errEeewwEEErRE
erreeeeEEEErRE
eeeeeeeEEEEEEE
eeerreeEEEEEEE
eeerreeErREEEE
.eeeeeeErREEE.
...eeeeEEEE...
.....eeEE.....
@magnifier
...YYYYY......
..YcccccY.....
.YcwwccccY....
YcwwccccccO...
YcwccccccbO...
YccccccccbO...
YcccccccbbO...
.YccccccbO....
..YcbbbbOO....
...OOOOOnnn...
........nsnn..
.........nsnn.
..........nnnN
...........NN.
@plus
....llgg....
....lggG....
....lggG....
....lggG....
llllgggggggg
lggggggggggG
lggggggggggG
gGGGgggGGGGG
....lggG....
....lggG....
....lggG....
....gGGG....
@minus
111111111111
1rrrrrrrrrrR
1rrrrrrrrrrR
rRRRRRRRRRRR
@check
...........lg.
..........llgG
.........llgG.
........llgG..
.lg....llgG...
llgg..llgG....
.lgggllgG.....
..lggggG......
...lggG.......
....gG........
@cross
.1r......1r.
11rr....11rR
.1rrr..1rrR.
..1rrrrrrR..
...1rrrrR...
...1rrrrR...
..1rrrrrrR..
.1rrrR.rrrR.
1rrrR...rrrR
.rRR.....RR.
@arrow-left
.....oo.......
....ooO.......
...o2oO.......
..o2ooOOOOOO..
.o22oooooooooO
o2ooooooooooOO
.ooooooooooooO
..ooooOOOOOOO.
...oooO.......
....ooO.......
.....OO.......
@trophy
...yyyyyyyy...
.YYy33yyyyYYY.
Y..y3yyyyyY..O
Y..y3yyyyyY..O
Y..y3yyyyyY..O
.Y.yyyyyyyY.O.
..YYyyyyyYYO..
....yyyyyY....
.....yyYY.....
......YO......
......YO......
....nnnnnn....
...nssnnnnN...
...NNNNNNNN...
@leaf
..........lll.
.......llllgg.
.....lllllgGg.
...llllllgGgg.
..lllllggGggG.
..llllggGgggG.
.llgllgGggggG.
.lllggGgGgGG..
.llggGggggG...
.lggGgGggG....
.ggGggggG.....
..GGGGG.......
.G............
N.............
@flower
.....iii......
....i44ii.....
.iiii4iiiiii..
i44iiyyyiiiiI.
i4iiy33yYiiiI.
iiiiyyyyYiiII.
.iiIiyYYiIII..
..iiiiIiiiI...
..iiiI.iiiI...
...II.g.II....
.ll...g..ll...
.lggG.G.lgG...
..gGGGGGGG....
......G.......
@sun
......yy......
.y....yy....y.
..y........y..
....yyyyyy....
...y333yyyY...
...y3kyykyY...
yy.y3yyyyyY.yy
yy.yykyykyY.yy
...yyykkyyY...
...YyyyyyYY...
....YYYYYY....
..y........y..
.y....yy....y.
......yy......
@moon
.....3333.....
...333y.......
..33yy........
.33yy.....w...
.3yy.....www..
33yy......w...
3yyy..........
3yyy..........
3yyyy.......y.
.yyyyy....yyY.
.YyyyyyyyyyY..
..YyyyyyyyY...
...YYYYYYY....
.....YYY......
@snowflake
....bbbbbb....
..bbbbwwbbbb..
.bwwbwwwwbwwB.
.bwwwbwwbwwwB.
bbbwwwwwwwwbbB
bbwbwwccwwbwbB
bwwwwcwwcwwwwB
bwwwwcwwcwwwwB
bbwbwwccwwbwbB
bbbwwwwwwwwbbB
.bwwwbwwbwwwB.
.bwwbwwwwbwwB.
..BbbbwwbbBB..
....BBBBBB....
@flame
......r.......
......rr......
.....rrr..r...
....rrorr.rr..
...rroorrrrr..
..rrooorrorr..
..roo2oooorrr.
.rroo22ooooor.
.roo2yy22oorR.
.roo2y3yy2orR.
.Roo2y33y2oRR.
..Roo2332oRR..
..RRoo22oRR...
....RRRRR.....
@timer
.nnnnnnnnnn.
.NNNNNNNNNN.
..WccccccA..
..WyyyyyyA..
..WcyyyycA..
...WcyycA...
....WycA....
....WycA....
...WccycA...
..WcccyccA..
..WccyyycA..
..WyyyyyyA..
.nnnnnnnnnn.
.NNNNNNNNNN.
@note
.wwwwwwwwww...
.wwwwwwwwwE...
.wAAAAAAwwE.r.
.wwwwwwwwwErIr
.wAAAAAAAwyYr.
.wwwwwwwwyyY..
.wAAAAAwyyYE..
.wwwwwwyyYwE..
.wAAAwsyYwwE..
.wwwwwksswwE..
.wAAAAwwwwwE..
.wwwwwwwwwwE..
.eeeeeeeeeEE..
@chest
...nnnnnnnn...
.nnsssssssnnN.
.nsnnnnnnnnnN.
nYnnnnnnnnnnYN
nYnnnnnnnnnnYN
YYYYYYYYYYYYYY
mmmmmy3ymmmmmm
nYnnnyOynnnnYN
nYssnyyynssnYN
nYnnnnnnnnnnYN
nYnnnnnnnnnnYN
nYnNnnNnnNnnYN
NNNNNNNNNNNNNN
@chef-hat
....wwwww.....
..wwwwwwwwww..
.wwwwwwwwwwwW.
wwwwwwwwwwwwwW
wwwWwwwwwWwwwW
wwwWwwwwwWwwWW
.wwwWwwwWwwWW.
..wwWwwwWwWW..
...wwWwwWwW...
...wwwwwwwW...
...WWWWWWWA...
...rrrrrrrR...
...wwwwwwwW...
...WWWWWWWA...
@cat
.oo....oo.....
.oioOOoio.....
oooooooooo....
ookooookoo..o.
owkooookwo..oo
ooowiiwooo..oO
.oowwwwoo...oO
..ooooooo..ooO
..oowwooooooO.
..owwwwoooOO..
..owwwwooooO..
..oowwooOooO..
..oo.oooooOO..
..ww.wwoOOO...
@cat#1
.oo....oo.....
.oioOOoio.....
oooooooooo....
ookooookoo....
owkooookwo....
ooowiiwooo..oo
.oowwwwoo..ooO
..ooooooo..oO.
..oowwooooooO.
..owwwwoooOO..
..owwwwooooO..
..oowwooOooO..
..oo.oooooOO..
..ww.wwoOOO...
@cat#2
.oo....oo.....
.oioOOoio.....
oooooooooo....
ookooookoo.o..
owkooookwo.oo.
ooowiiwooo.ooO
.oowwwwoo...oO
..ooooooo..ooO
..oowwooooooO.
..owwwwoooOO..
..owwwwooooO..
..oowwooOooO..
..oo.oooooOO..
..ww.wwoOOO...
@cat#3
.oo....oo.....
.oioOOoio.....
oooooooooo....
oooooooooo..o.
oKKooooKKo..oo
ooowiiwooo..oO
.oowwwwoo...oO
..ooooooo..ooO
..oowwooooooO.
..owwwwoooOO..
..owwwwooooO..
..oowwooOooO..
..oo.oooooOO..
..ww.wwoOOO...
@hen
...rr.........
..rrrr........
..wwww......w.
.wkwww.....ww.
yyywww....www.
Y.rwwww..wwwE.
..rwwwwwwwwwE.
...wwwwwwwwwE.
...wwweeewwE..
...wwweEeewE..
....wwwEEeE...
.....wwwwE....
......Y.Y.....
.....YY.YY....
@hen#1
..............
............w.
...........ww.
..........www.
...rr....wwwE.
..rrrrwwwwwwE.
..wwwwwwwwwwE.
.wkwwwwwwwwwE.
yyywwweeewwE..
Y.rwwweEeewE..
..r.wwwEEeE...
.....wwwwE....
......Y.Y.....
.....YY.YY....
@hen#2
..............
..............
............w.
...........ww.
.....www..www.
...rrwwwwwwwE.
..rrwwwwwwwwE.
..rwwwwwwwwwE.
.wwkwwweeewE..
.ywwwwweEewE..
yyrwwwwwEEE...
Y.r..wwwwE....
......Y.Y.....
.....YY.YY....
@hen#3
...rr.........
..rrrr........
..wwww......w.
.wEwww.....ww.
yyywww....www.
Y.rwwww..wwwE.
..rwwwwwwwwwE.
...wwwwwwwwwE.
...wwweeewwE..
...wwweEeewE..
....wwwEEeE...
.....wwwwE....
......Y.Y.....
.....YY.YY....
@feel-cozy
NNNNNNNNNNNNNN
nssssssssssssn
.rrRrrrRrrrRr.
.RRRRRRRRRRRR.
.rRrkkkkkkrRr.
.rRkkkkokkkRr.
.RRkkkookkkRR.
.rRkkoookokRr.
.rRkko2oookRr.
.RRkoo2y2okRR.
.rRko2y3yokRr.
.rRkNNNNNNkRr.
aaaaaaaaaaaaaA
@feel-fresh
.........lll..
.gg....llllgg.
.llgg..llgggg.
.lllgg.lgggG..
..llggGggGG...
...ggGGG......
.....GG.......
.....G....c...
.....G...cwb..
..c..G...cbb..
.cwb.G...bbB..
.cbb.G....B...
.nnnnnnnnnnn..
nnNNNNNNNNNnn.
@feel-spicy
..........gG..
.........gG...
.......gggg...
......rrgggG..
.....r1rrrgG..
.....1rrrrrR..
....r1rrrrrR..
....rrrrrrR...
...rrrrrrRR...
..r1rrrrRR....
.r1rrrRRR.....
rrrrRRR.......
RRRR..........
@feel-indulgent
......rr......
.....r1rR.....
.....irRi.....
....i44iiI....
...i4iiiiiI...
..iiIIIIiiiI..
..i44iiiiiiI..
.iiiiIIIIiiiI.
.i4iiiiiiiiiI.
.IIIIIIIIIIII.
..sNssNssNsN..
..sNssNssNsN..
...sNsNsNsN...
...nNnNnNnN...
@feel-quick
......yyyyyy..
.....y33yyY...
....y33yyY....
....y3yyY.....
...y3yyY......
..y3yyyyyyyY..
..yyyyyyyyY...
..YYYyyyyY....
....yyyyY.....
....yyyY......
...yyyY.......
...yyY........
..yyY.........
..yY..........
@feel-hearty
...z...z...z..
....z...z.....
.xxxxxxxxxxxx.
xNonNNsnNNgNNX
xxxxxxxxxxxxXX
.AaAxxxxxxxXX.
.xAxxxxxxxxXX.
.xAxxxxxxxxXX.
.xxxxxxxxxXXX.
..xxxxxxxXXX..
...XXXXXXXX...
..o.oo.o..o...
.r2oo2yor2or..
..rooooorror..
@feel-sweet
...wwIII......
..wIIIIwww....
.wIIwwwIIIw...
.IIwIIIwwIII..
.IwwIwwIwIIw..
.IwIIwIIwIww..
.IIwIIIwwIwI..
.wIIwwwIIIwI..
..wwIIIIIww...
...wwwwww.....
.......eE.....
........eE....
.........eE...
..........eE..
@feel-light
...........ww.
.........wwwc.
.......wwwAc..
......wwwAwc..
....wwwwAwwc..
...wwwwAwwc...
..wwwwAwwwc...
..wwwAwwcc....
.wwwAwwc......
.wwAwwcc......
.wAwcc........
.Ac...........
A.............
@feel-comfort
....rrrr......
...r11rrr.....
..r1rrrrrR....
..r1rrrrrR.rr.
..r1rrrrrRr1rR
..rrrwwrwwRrrR
..rrrwwwwwrrrR
..rrrwwwwwrrR.
..rrrrwwwrrR..
..rrrrrwrrR...
..rrrrrrrR....
..wwwwwwww....
..wEwEwEwE....
..eeeeeeee....
@feel-fancy
......yy......
......yY......
....aaaaAA....
..aaWWaaaaAA..
.aaWWaaaaaaAA.
.aWWaaaaaaaAA.
aaWaaaaaaaaaAA
aWaaaaaaaaaaAx
aaaaaaaaaaaAAx
yyyyyyyyyyyyYY
.YYYYYYYYYYYY.
@feel-adventurous
.....YYYY.....
......YY......
....yyyyyY....
..yywwwwwwYY..
.ywwwwwwwrwwO.
.ywwwwwwrrwwO.
ywwwwwrrrwwwwO
ywwwwwrrwwwwwO
ywwwwbbwwwwwwO
ywwwbbbwwwwwwO
.ywwbbwwwwwwO.
.YwwbwwwwwwwO.
..YYwwwwwwOO..
....OOOOOO....
@feel-party
......yy......
.....y3yY.....
..b..yyyY..r..
......qq......
.....qqp....y.
.r...wwwp.....
....wwwwE.....
....qqppp..b..
...qqqpppP....
...wwwwwwE....
..wwwwwwwEE...
..qqqqppppP...
.qqqqqppppPP..
.YYyyyyyyYYY..
`;

  /* ---------- parse ---------- */
  var grids = {}, order = [];
  ART.split('@').slice(1).forEach(function (block) {
    var lines = block.split('\n'), id = lines.shift().trim().split('#');
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (!grids[id[0]]) { grids[id[0]] = []; order.push(id[0]); }
    grids[id[0]][+(id[1] || 0)] = lines.map(function (s) { return s.trim(); });
  });
  function derive(name, from, fn) {
    if (!grids[from]) return;
    grids[name] = grids[from].map(function (g) { return g.map(fn); });
    order.push(name);
  }
  function swap(map) { return function (row) { return row.replace(/./g, function (c) { return map[c] || c; }); }; }
  derive('heart-empty', 'heart', swap({ r: 'e', '1': 'w', R: 'E' }));
  derive('star-empty', 'star', swap({ y: 'e', '3': 'w', Y: 'E' }));
  derive('arrow-right', 'arrow-left', function (row) { return row.split('').reverse().join(''); });

  /* ---------- rasterise ---------- */
  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function raster(rows) {
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; })), h = rows.length;
    var ox = Math.floor((SIZE - w) / 2), oy = Math.floor((SIZE - h) / 2);
    var c = canvas(SIZE, SIZE), g = c.getContext('2d'), x, y;
    function at(x, y) {
      var ch = (rows[y - oy] || '')[x - ox];
      return ch && ch !== '.' ? ch : '';
    }
    function solid(x, y) { var ch = at(x, y); return ch && ch !== 'z'; }
    for (y = 0; y < SIZE; y++) for (x = 0; x < SIZE; x++) {
      var ch = at(x, y);
      if (ch) g.fillStyle = PAL[ch] || '#f0f';
      else if (solid(x - 1, y) || solid(x, y - 1)) g.fillStyle = OUT_DARK;
      else if (solid(x + 1, y) || solid(x, y + 1)) g.fillStyle = OUT_LIT;
      else continue;
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }
  function enlarge(src, scale) {
    var c = canvas(src.width * scale, src.height * scale), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  var tiles = {}, urls = {};
  function tile(name, frame) {
    if (!has(name)) name = 'pot';
    if (!grids[name][frame || 0]) frame = 0;
    var key = name + '#' + (frame || 0);
    return tiles[key] || (tiles[key] = raster(grids[name][frame || 0]));
  }
  function cachedUrl(key, make) { return urls[key] || (urls[key] = make().toDataURL('image/png')); }
  function cleanScale(s, d) { s = Math.round(+s); return s >= 1 && s <= 32 ? s : d; }

  function has(name) { return Object.prototype.hasOwnProperty.call(grids, name); }
  function names() { return order.slice(); }
  function draw(name, opts) {
    var c = enlarge(tile(name, opts && opts.frame), cleanScale(opts && opts.scale, 3));
    c.setAttribute('aria-hidden', 'true');
    c.className = 'px-sprite';
    c.style.imageRendering = 'pixelated';
    return c;
  }
  function url(name, scale) {
    scale = cleanScale(scale, 1);
    if (!has(name)) name = 'pot';
    return cachedUrl(name + '#0@' + scale, function () { return enlarge(tile(name), scale); });
  }
  function frames(name, scale) {
    scale = cleanScale(scale, 1);
    if (!has(name)) name = 'pot';
    return grids[name].map(function (_, i) {
      return cachedUrl(name + '#' + i + '@' + scale, function () { return enlarge(tile(name, i), scale); });
    });
  }

  /* ---------- nine-slice frames ---------- */
  var FRAMES = {
    wood: { size: 40, slice: 8, draw: drawWood },
    parchment: { size: 40, slice: 8, draw: drawParchment },
    slot: { size: 16, slice: 4, draw: function (p, n) { drawSlot(p, n, false); } },
    'slot-active': { size: 16, slice: 4, draw: function (p, n) { drawSlot(p, n, true); } },
    button: { size: 20, slice: 6, draw: function (p, n) { drawButton(p, n, false); } },
    'button-press': { size: 20, slice: 6, draw: function (p, n) { drawButton(p, n, true); } }
  };
  // rounded-corner ring test: distance in from the edge, or -1 outside the shape
  function ring(x, y, n, cut) {
    var dx = Math.min(x, n - 1 - x), dy = Math.min(y, n - 1 - y);
    if (dx + dy < cut) return -1;
    return Math.min(dx, dy, dx + dy - cut);
  }
  function drawWood(p, n) {
    var x, y, d;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      d = ring(x, y, n, 2);
      if (d < 0) continue;
      var lit = x + y < n - 1, c;
      if (d === 0) c = '#3a1d2e';
      else if (d === 1) c = lit ? '#eeb468' : '#8a4a2a';
      else if (d < 5) {
        c = '#c47a3e';
        // grain runs along each rail
        var along = (y < 8 || y >= n - 8) ? x : y;
        if (d === 3 && (along % 24) > 9 && (along % 24) < 19) c = '#a9612f';
        if (d === 2 && (along % 24) > 2 && (along % 24) < 8) c = '#d8924f';
      }
      else if (d === 5) c = lit ? '#8a4a2a' : '#dd9a55';
      else if (d === 6) c = '#4a2430';
      else {
        // inner boards, 8px tall; tile from 8 to 32
        var by = y % 8, bx = (x + 16) % 24, row = Math.floor(y / 8) % 3;
        c = '#a05a2f';
        if (by === 7) c = '#7d4226';
        else if (by === 0) c = '#ae6636';
        else if (by === 3 && bx > 3 + row * 5 && bx < 11 + row * 5) c = '#8f4e2a';
        else if (by === 5 && (bx + row * 9) % 24 > 15) c = '#8f4e2a';
      }
      p(x, y, c);
    }
    // corner pegs
    [[3, 3], [n - 5, 3], [3, n - 5], [n - 5, n - 5]].forEach(function (q) {
      p(q[0], q[1], '#ffe08a'); p(q[0] + 1, q[1], '#e5a32c'); p(q[0], q[1] + 1, '#e5a32c'); p(q[0] + 1, q[1] + 1, '#8a4a2a');
    });
  }
  function drawParchment(p, n) {
    var x, y, d;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      d = ring(x, y, n, 3);
      if (d < 0) continue;
      var lit = x + y < n - 1, c, tx = (x + 16) % 24, ty = (y + 16) % 24;
      if (d === 0) c = '#6b3a35';
      else if (d === 1) c = lit ? '#fffaf0' : '#d9b280';
      else if (d === 2) c = lit ? '#f5e0b4' : '#e6c592';
      else {
        c = '#fbecc8';
        // worn bite marks along the rim, then loose paper fibres
        if (d === 3 && ((tx + ty) % 7 === 0 || (tx * 3 + ty) % 11 === 0)) c = '#f1dab0';
        else if ((tx === 5 && ty === 3) || (tx === 6 && ty === 3) || (tx === 17 && ty === 9) || (tx === 10 && ty === 16) ||
                 (tx === 11 && ty === 16) || (tx === 21 && ty === 20) || (tx === 2 && ty === 12)) c = '#f4e0b6';
      }
      p(x, y, c);
    }
  }
  function drawSlot(p, n, on) {
    var x, y, d;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      d = ring(x, y, n, 1);
      if (d < 0) continue;
      var lit = x + y < n - 1, c;
      if (d === 0) c = on ? '#8e2a3c' : '#6b3a35';
      else if (d === 1) c = on ? (lit ? '#ffe58a' : '#f0a530') : (lit ? '#b98452' : '#f8dca4');
      else if (d === 2) c = on ? (lit ? '#f0a530' : '#ffe58a') : (lit ? '#d9ab70' : '#f1cf95');
      else c = on ? '#fff3cf' : '#ecc88e';
      p(x, y, c);
    }
  }
  function drawButton(p, n, down) {
    // 2px lip under the face; pressing moves the face down over it
    var x, y, top = down ? 2 : 0, h = n - top, faceY = down ? n - 2 : n - 4;
    for (y = top; y < n; y++) for (x = 0; x < n; x++) {
      var yy = y - top, dx = Math.min(x, n - 1 - x), dy = Math.min(yy, h - 1 - yy), c;
      if (dx + dy < 2) continue;
      if (dx === 0 || dy === 0 || dx + dy === 2) c = '#3a1d2e';
      else if (y >= faceY) c = '#a04a24';
      else if (yy === 1 || x === 1) c = down ? '#c9682c' : '#ffd07a';
      else if (x === n - 2 || y === faceY - 1) c = down ? '#ee9a44' : '#d9782f';
      else c = down ? '#df8236' : '#f5a64e';
      p(x, y, c);
    }
  }
  function frameInfo(kind, scale) {
    var f = FRAMES[kind] || FRAMES.parchment;
    scale = cleanScale(scale, 3);
    return { size: f.size * scale, slice: f.slice * scale, scale: scale };
  }
  function frame9(kind, scale) {
    if (!FRAMES[kind]) kind = 'parchment';
    scale = cleanScale(scale, 3);
    return cachedUrl('9:' + kind + '@' + scale, function () {
      var f = FRAMES[kind], c = canvas(f.size, f.size), g = c.getContext('2d');
      f.draw(function (x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }, f.size);
      return enlarge(c, scale);
    });
  }
  function frameCSS(kind, scale) {
    var i = frameInfo(kind, scale);
    return 'url("' + frame9(kind, scale) + '") ' + i.slice + ' fill / ' + i.slice + 'px repeat';
  }
  function installFrames(scale, el) {
    el = el || document.documentElement;
    Object.keys(FRAMES).forEach(function (k) { el.style.setProperty('--frame-' + k, frameCSS(k, scale)); });
  }

  CB.sprites = {
    draw: draw, url: url, has: has, names: names, frames: frames,
    frame9: frame9, frameInfo: frameInfo, frameCSS: frameCSS, installFrames: installFrames,
    palette: PAL
  };
})();
