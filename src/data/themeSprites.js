// The pixel art behind themed profile headers. A sprite is rows of letters, one letter a pixel and '.' empty; COLORS says what each
// letter is painted. C, D and E are the cape (cloth, shaded cloth, emblem), so a figure wears whichever cape the theme is about.
// X is a stand-in that a scene swaps for another letter: the ore in a rock, the potion in a bottle.
export const COLORS = {
  k: '#15100b', w: '#ece6da', g: '#8f8a80', G: '#59554b', m: '#c2cad3', M: '#7b8490',
  b: '#8a5a32', B: '#573619', n: '#c89a62', s: '#e0a57a', h: '#4a2f1d',
  l: '#5f9a4a', L: '#35602c', e: '#97cc68', r: '#cc4630', R: '#832619',
  o: '#ec882a', y: '#f6c844', Y: '#fff2ae', u: '#4f88cc', U: '#2c568e', c: '#a4d6f2', p: '#9060bc', P: '#553579', x: '#cf80ae', t: '#4d4a56',
  C: 'var(--cape)', D: 'var(--cape-dark)', E: 'var(--cape-trim)', X: '#ece6da',
}

/* ---------- people ---------- */

export const HERO = [
  '...hhhh...',
  '..hhhhhh..',
  '..hsssss..',
  '..hssksk..',
  '..hsssss..',
  '...sss....',
  '.CCEtttE..',
  'CCCtttttt.',
  'CCCtttttss',
  'CCDtBBBt..',
  'CDDGGGG...',
  'CDD.GG.G..',
  'DD..G..G..',
  'D...G..G..',
  '....kk.kk.',
]

export const HERO_LEAP = [
  '......hhhh....',
  '.....hhhhhh...',
  '.....hsssss...',
  '.....hssksk.s.',
  'CC...hsssss.s.',
  '.CCC..sss..tt.',
  '..CCCEtttttt..',
  '...DCCtttt....',
  '....DDtttt....',
  '.....GGGGGG...',
  '...GGG....GG..',
  '..GG.......GG.',
  '.kk.........kk',
]

export const HERO_CROUCH = [
  '....hhhh....',
  '...hhhhhh...',
  '...hsssss...',
  '...hssksk...',
  '...hsssss...',
  '..CCEsss....',
  '.CCCtttttss.',
  'CCCDtttt....',
  'CCDGGGGG....',
  'CD.GG..GG...',
  '...kk...kk..',
]

/** The crouch again with the face covered, for those who would rather not be known. */
export const HERO_MASKED = HERO_CROUCH.map((row, i) => (i === 3 ? '...hkkkkk...' : row))

export const HERO_FRONT = [
  '...hhhh...',
  '..hhhhhh..',
  '..hsssss..',
  '..skssks..',
  '..ssssss..',
  '...ssss...',
  'CCEttttECC',
  'CCttttttCC',
  'CC.tttt.CC',
  'DD.BBBB.DD',
  'D..GGGG..D',
  '...G..G...',
  '..GG..GG..',
  '..kk..kk..',
]

export const HERO_SIT = [
  '...hhhh......',
  '..hhhhhh.....',
  '..hsssss.....',
  '..hssksk.....',
  '..hsssss.....',
  '...sss.......',
  '.CCEtttttss..',
  'CCCtttt......',
  'CCCtttt......',
  'CCDtGGGGGG...',
  'CDDGGGGGGG...',
  'bbbbbbbbGG...',
  'BbbbBbbBGkk..',
]

/* ---------- tools, each drawn from the hand ---------- */

export const AXE_UP = ['...mmm.', '..mmmmw', '..mnmmw', '...n.m.', '..n....', '..n....', '.n.....', 'n......']
export const AXE_DOWN = ['nn.......', '..nn.....', '....nnmm.', '.....mnmm', '......mmw', '.......mw']
export const PICK_UP = ['.mmmmm..', 'mm..nmm.', 'm...n.mm', '...n...m', '..n.....', '..n.....', '.n......', 'n.......']
export const PICK_DOWN = ['nn......', '..nn.mm.', '....nmmm', '.....nm.', '....mm..', '...mm...']
export const HAMMER_UP = ['..MMMMm', '..MMMMm', '...n...', '..n....', '..n....', '.n.....', 'n......']
export const HAMMER_DOWN = ['nn.....', '..nn...', '....nMM', '....MMM', '....MMM', '....mmm']
export const SWORD_UP = ['......ww', '.....wwm', '....wwm.', '...wwm..', 'y.wwm...', '.ywm....', '.by.....', 'b..y....']
export const SWORD_OUT = ['.y.........', 'bywwwwwwwww', 'bymmmmmmmm.', '.y.........']
export const BOW = ['wb....', 'w.b...', 'w..b..', 'w...b.', 'w...b.', 'w...b.', 'wnnnbm', 'w...b.', 'w...b.', 'w..b..', 'w.b...', 'wb....']
export const ARROW = ['r.........', 'rrnnnnnnmm', 'r.........']
export const STAFF = ['.cc.', 'cYYc', 'cYYc', '.cc.', '.bn.', '..b.', '..b.', '..b.', '..b.', '..b.', '..b.', '..b.', '..b.']
export const ORB = ['.cccc.', 'cYYYYc', 'cYwwYc', 'cYwwYc', 'cYYYYc', '.cccc.']
export const ROD = ['..............nn', '............nn..', '..........nn....', '........nn......', '......nn........', '....nn..........', '..bb............', 'bb..............']
export const SHIELD = ['mmmmmmmmm', 'muuuwuuum', 'muuuwuuum', 'mwwwwwwwm', 'muuuwuuum', 'muuuwuuum', '.muuwuum.', '..muwum..', '...mmm...']
export const BARBELL = ['kk................kk', 'kkk..............kkk', 'kkkmmmmmmmmmmmmmmkkk', 'kkk..............kkk', 'kk................kk']
export const ARMS_UP = ['s........s', 's........s', 's........s', 's........s', 't........t', 't........t', '.t......t.']
export const KNIFE = ['..mm', '.mm.', 'bm..', 'b...']
export const PAN = ['.....oooo.', 'bbbMMMMMMM', '.....MMMM.']
export const CAN = ['..gggg....', '.g....g...', '.mmmmmm..m', 'bmmmmmmmm.', '.mmmmmm...', '.MMMMMM...']
export const DROP = ['u', 'c']

/* ---------- woods and fields ---------- */

export const TREE = [
  '......llll......', '....lleeelll....', '...leeeellllL...', '..lleellllllLL..', '.leelllllleelLL.', '.llllllllleellLL', 'lelllLllllllllLL',
  'llllllllllLllLLL', '.lLLlllllllLLLL.', '..LLLLlLLLLLLL..', '...LLLLbBLLLL...', '.......bB.......', '.......bBB......', '......bbBB......',
  '......bbBB......', '.....bbbBBB.....', '....bbbBBBBB....',
]
export const PINE = ['.....l.....', '....lll....', '...llllL...', '....llL....', '...llllL...', '..llllLLL..', '...lllLL...', '..llllLLL..', '.llllllLLL.', '..lllllLL..', '.lllllLLLL.', 'lllllllLLLL', '.....bB....', '.....bB....']
export const STUMP = ['.nnnnnn.', 'bnnBBnnb', 'bbnnnnbb', 'bbbbbbbB', 'BbBbbBBB']
export const LOG = ['.bbbbbbbbbbnn.', 'bbbBbbbbBbnBBn', 'BbbbbBbbbbnBBn', '.BBBBBBBBBBnn.']
export const LEAF = ['.e', 'el', 'l.']
export const TUFT = ['l...l..', '.l.l.l.', '.lllll.', '..lll..']
export const CROP = ['..l..e..', '.ll.lll.', 'llrllell', '.lllrll.', '..lLLl..', '...LL...']
export const SPROUT = ['e...e', '.e.e.', '..l..', '..l..']
export const SUN = ['.....y.....', '..y..y..y..', '...y...y...', '....yyy....', '...yYYYy...', 'yy.yYYYy.yy', '...yYYYy...', '....yyy....', '...y...y...', '..y..y..y..', '.....y.....']
export const SCARECROW = ['....nnnn....', '..nnnnnnnn..', '....sksk....', '....ssss....', 'bbbbrrrrbbbb', 'n..rrrrrr..n', '....rRRr....', '....rrrr....', '.....bb.....', '.....bb.....', '.....bb.....']
export const FENCE = ['.n......n......', 'nnnnnnnnnnnnnnn', '.b......b......', 'nnnnnnnnnnnnnnn', '.b......b......', '.b......b......']
export const BOXTRAP = ['.............n', '............n.', 'nnnnnnnnnn.n..', 'b.b.b.b.bbn...', 'b.b.b.b.bb....', 'b.b.b.b.bb....', 'nnnnnnnnnn....']
export const CHIN = ['.......g.g..', '.......ggg..', '.rr...ggkgg.', 'rrrr.gggggxx', '.rrggggggg..', '..gggwwwg...', '..k....k....']
export const PRINTS = ['b.b....b.b', '.b......b.', 'bbb....bbb', 'bbb....bbb']

/* ---------- rock, fire and forge ---------- */

export const ROCK = ['.....gggg.....', '...ggggggg....', '..ggXggggGgg..', '.ggXXgggggGGg.', '.ggggggXXgGGG.', 'ggXggggXXXGGGG', 'gXXXgggggGGGGG', 'ggggggXgGGGGGG', '.GGGGGGGGGGGG.']
export const STALACTITE = ['GGGGGGG', '.gGGGG.', '.gGGG..', '..gGG..', '..gG...', '..gG...', '...G...']
export const CRYSTAL = ['..X..', '.XXw.', '.XwX.', 'XXXXX', 'XXXwX', '.XXX.']
export const ANVIL = ['mmmmmmmmmmmmm.', '.mmmmmmmmMMMMM', '..mMMMMMMMMM..', '....MMMMMM....', '....MMMMMM....', '...MMMMMMMM...', '..mMMMMMMMMM..']
export const HOTBAR = ['ooyYYyoo']
export const FURNACE = [
  '.....gggg.....', '.....gGGg.....', '.....gGGg.....', '..gggggggggg..', '.ggGGGGGGGGgg.', 'ggGGkkkkkkGGgg', 'gGGkoyyyyokGGg', 'gGGkoyYYyokGGg',
  'gGGkooyyookGGg', 'gGGkrooorrkGGg', 'gGGGGGGGGGGGGg', 'ggggggggggggg.',
]
export const SPARK = ['y.', '.Y']
export const EMBER = ['o']
export const FLAME_A = [
  '......r......', '......rr.....', '.....rrr.....', '....rrorr..r.', '.r..rooor.rr.', '.rr.rooorrr..', '..rrooyoorrr.', '.rroooyyoorr.',
  '.rooyyyyyoorr', 'rrooyyYYyyorr', 'rooyyYYYYyoor', 'rooyYYwwYyoor', '.rooyYwwYyor.', '..rooyYYyor..', '...rrooorr...',
]
export const FLAME_B = [
  '.....r.......', '....rr.......', '....rrr...r..', '...rorr..rr..', '...roorr.r...', '..rroooorr.r.', '.rroooyoorrr.', '.rooyyyooorr.',
  'rrooyyyyyoor.', 'rooyyYYyyyorr', 'rooyYYYYyyoor', 'rooyYwwYYyoor', '.rooYwwYyoor.', '..rooYYyoor..', '...rrooorr...',
]
export const FLAME_C = [
  '.......r.....', '......rr..r..', '..r..rrr..r..', '..rr.rorr....', '...rrooorr...', '..rrooooorr..', '.rrooyyoorrr.', 'rroooyyyyoor.',
  'rooyyyYyyoorr', 'rooyyYYYyyorr', 'rooyYYwYYyoor', 'roooyYwwYyoor', '.rooyYwwyor..', '..rooyYYyor..', '...rrooorr...',
]
export const FLICKER_A = ['..r..', '..rr.', '.roo.', 'royor', 'royYr', '.ryo.']
export const FLICKER_B = ['.r...', '.rr..', '.oor.', 'royor', 'rYyor', '.oyr.']
export const LOGS = ['bn...........nb', '.bbn.......nbb.', '...BbbnnnbbB...', '..nbbBBBBBbbn..', 'bbbB.......Bbbb']
export const STONES = ['.gg..gg..gg..gg..gg.', 'gGGggGGggGGggGGggGGg']
export const TORCH = ['bnnb', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.', '.bb.']
export const TENT = [
  '...........b...........', '..........CCD..........', '.........CCCDD.........', '........CCCCDDD........', '.......CCCCkDDDD.......', '......CCCCkkkDDDD......',
  '.....CCCCkkkkkDDDD.....', '....CCCCkkkkkkkDDDD....', '...CCCCkkkkkkkkkDDDD...', '..CCCCkkkkkkkkkkkDDDD..', '.EEEEkkkkkkkkkkkkkEEEE.',
]
export const PHOENIX_UP = [
  'rr.....................rr', '.rrr.................rrr.', '.rooor.......r.....rooor.', '..roooor....ryr...roooor.', '..rrooyyr...yYy..ryyoorr.',
  '...rrooyyr..YkYy.ryyoorr.', '....rrooyyr.yYYooyyoorr..', '.....rrooyyyyYYyyyoorr...', '.......rroooyYYyoorr.....', '..........rooyyor........',
  '..........ro.oo.or.......', '.........ro..o...or......',
]
export const PHOENIX_DOWN = [
  '............r............',
  '...........ryr...........',
  '...........yYy...........',
  '...........YkYy..........',
  '........ooryyYyroo.......',
  '....rrooyyyyYYYyyyyoorr..',
  '..rrooyyrrooYYYoorryyoorr',
  '.rooyrr...rooyoor...rryoo',
  'rooyr.....ro.oo.r....ryoo',
  'ror.......ro..o.r......ro',
  'r.......................r',
]

/* ---------- training grounds ---------- */

export const DUMMY = ['...nnnn...', '..nnnnnn..', '..nkbbkn..', '..nnnnnn..', '...nnnn...', 'bbbbBBbbbb', '...rrrr...', '..nrwwrn..', '..nrwwrn..', '..nnrrnn..', '...nnnn...', '....BB....', '....BB....', '..BBBBBB..']
export const TARGET = ['....wwwww....', '..wwrrrrrww..', '.wrrruuurrrw.', '.wrruyyyurrw.', 'wrruuyYyuurrw', 'wrruyYYYyurrw', 'wrruuyYyuurrw', '.wrruyyyurrw.', '.wrrruuurrrw.', '..wwrrrrrww..', '...bwwwwwb...', '..b.......b..', '.b.........b.', 'b...........b']
export const RACK = ['b..............b', 'b.MM..gg..MM...b', 'MMMM.gggg.MMMM.b', 'bbbbbbbbbbbbbbbb', 'b..............b', 'b...gg....MM...b', 'b..gggg..MMMM..b', 'bbbbbbbbbbbbbbbb', 'b..............b']
export const HEART = ['.rr...rr.', 'rxxr.rrrr', 'rxrrrrrrr', 'rrrrrrrrR', '.rrrrrrR.', '..rrrrR..', '...rrR...', '....R....']
export const BONE = ['ww...ww', '.wwwww.', 'ww...ww']
export const ALTAR = ['wwwwwwwwwwwwwwwwwww', '.gggggggggggggggg..', '..gggggggyggggggg..', '..ggggggyyyggggg...', '..gggggggyggggggg..', '..gggggggyggggggg..', '.GGGGGGGGGGGGGGGGG.', 'GGGGGGGGGGGGGGGGGGG']
export const CANDLE_A = ['..y..', '.yY..', '..o..', '.www.', '.www.', '.www.', '.www.', 'ggggg']
export const CANDLE_B = ['.y...', '.Yy..', '..o..', '.www.', '.www.', '.www.', '.www.', 'ggggg']
export const WINDOW = ['....ggg....', '..ggupugg..', '.gupuYupug.', '.gpuyYyupg.', 'guyyYYYyyug', 'gpuuyYyuupg', 'gurpuYupreg', 'gpurpyprupg', 'gurpuyuprug', 'gpurpyprupg', 'gurpuyuprug', 'ggggggggggg']
export const TOWER = [
  '.......y.......', '.......p.......', '......ppP......', '.....pppPP.....', '....ppppPPP....', '...pppppPPPP...', '..ppppppPPPPP..', '...gggggGGGG...',
  '...ggyggGyGG...', '...ggyggGyGG...', '...gggggGGGG...', '...gggggGGGG...', '...ggkkgGGGG...', '...gkkkkGGGG...', '...gkkkkGGGG...',
]
export const STAR = ['..y..', '..y..', 'yyYyy', '..y..', '..y..']
export const DOT_STAR = ['Y']
export const RUNE = ['..gggg..', '.gggggg.', 'gggXXggg', 'ggXggXgg', 'gggXXggg', 'ggggXggg', '.gggXgG.', '..GGGG..']
export const PILLAR = ['gggggggg', '.gggGGG.', '.ggwGGG.', '.ggwGGG.', '.ggggGG.', '.ggwGGG.', '.ggwGGG.', '.ggggGG.', '.ggwGGG.', '.ggggGG.', 'gggggGGG']
export const RANGE = [
  '.......GG.......', '.......GG.......', '.......GG.......', '..MMMMMMMMMMMM..', '..mMMMMMMMMMMm..', '..MMkkkkkkkkMM..', '..MMkoyyyyokMM..',
  '..MMkyYYYYykMM..', '..MMkooyyookMM..', '..MMMMMMMMMMMM..', '..MM........MM..',
]
export const CAULDRON = ['..XXXXXXXXXX..', '.MXXXXXXXXXXM.', '.kMMMMMMMMMMk.', 'kkMkkkkkkkkkkk', 'kkMkkkkkkkkkkk', 'kkkkkkkkkkkkkk', '.kkkkkkkkkkkk.', '..kk......kk..']
export const STEAM = ['.ww.', 'ww..', '.ww.', '..ww']
export const BUBBLE = ['.c.', 'c.c', '.c.']
export const FISH = ['...uuuu....u', '.uucccuu..uu', 'ukuccccuuuu.', 'ccccccuuuuu.', '.wwwwcu...uu', '...wwww....u']
export const MEAT = ['..rrrr..', '.rrnnrr.', 'rrnnnrrR', '.rrrrRR.', '...RR.ww', '.......w']
export const SHELF = ['nnnnnnnnnnnnnnnnnnnnnnnn', '.b....................b.']
export const POTION = ['.nn.', '.ww.', '.ww.', 'wXXw', 'XXXX', 'XwXX', 'XXXX', '.XX.']
export const TABLE = ['nnnnnnnnnnnnnnnnnnnnnn', 'bbbbbbbbbbbbbbbbbbbbbb', '.bB................Bb.', '.bB................Bb.', '.bB................Bb.', '.bB................Bb.']
export const BOWS = ['.n.....n.....', '..b.....b....', 'w..b.w...b...', 'w...bw....b..', 'w...bw....b..', 'w..b.w...b...', 'w.b..w..b....', '.n.....n.....']
export const ARROWS = ['m..m..m..m', 'm..m..m..m', 'n..n..n..n', 'n..n..n..n', 'n..n..n..n', 'n..n..n..n', 'r..y..u..r', 'bbbbbbbbbb', 'bbbbbbbbbb']
export const FEATHER = ['....ww', '..wwww', '.wwgw.', 'wwgw..', 'ggw...', 'b.....']
export const GEM = ['.XXXXX.', 'XwwXXXX', 'XwXXXXX', '.XXXXX.', '..XXX..', '...X...']
export const WHEEL = [
  '....bbbbb.......', '..bb..n..bb.....', '.b....n....b....', '.b....n....b....', 'b.....n.....b...', 'bnnnnnBnnnnnbwww', 'b.....n.....b..w',
  '.b....n....b...w', '.b....n....b....', '..bb..n..bb.....', '....bbbbb....nn.', '...b.....b...nn.', '.bbbbbbbbbbbbbbb',
]
export const FRAME = [
  '..............bb..............', '...........bbb..bbb...........', '........bbb...bb...bbb........', '.....bbb......bb......bbb.....',
  '..bbb.........bb.........bbb..', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '..n......n....nn....n......n..', '..n......n...n..n...n......n..', '..n......n..n....n..n......n..',
  '..n......n.n......n.n......n..', '..n......nn........nn......n..', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
]
export const PLANKS = ['nnnnnnnnnnnnnnnn..', 'bbbbbbbbbbbbbbbb..', '..nnnnnnnnnnnnnnnn', '..bbbbbbbbbbbbbbbb', '.nnnnnnnnnnnnnnnn.', '.bbbbbbbbbbbbbbbb.']
export const SAW = ['bbb.........', 'b.bmmmmmmmmm', 'bbbmmmmmmmm.', '..bm.m.m.m..']
export const STALL = [
  'rrrwwwrrrwwwrrrwwwrrrwww', 'rrrwwwrrrwwwrrrwwwrrrwww', '.r.w.w.r.r.w.w.r.r.w.w.w', '.b....................b.', '.b....................b.', '.b.yy..rr..ll..uu..yy.b.',
  '.byyyyrrrrllllxxuuyyyyb.', '.bnnnnnnnnnnnnnnnnnnnnb.', '.bbbbbbbbbbbbbbbbbbbbbb.', '.bB..................Bb.', '.bB..................Bb.', '.bB..................Bb.',
]
export const COINS = ['....yy....', '...yYYy...', '..yyyyyy..', '.yYyyyyYy.', 'yyyyYyyyyy', 'yYyyyyyyYy']
export const COIN = ['.yy.', 'yYyy', '.yy.']
export const MOON = ['...www....', '.wwgg.....', '.wwg......', 'wwg.......', 'wwg.......', 'wwgg......', '.wwgg...w.', '.wwwwwwww.', '...wwww...']
export const LANTERN = ['..G..', '.GGG.', 'GYyYG', 'GyYyG', 'GYyYG', '.GGG.']
export const DEMON = [
  'k..............k', 'kk............kk', '.kk.PPPPPPPP.kk.', '..kPPPPPPPPPPk..', '...PPrrPPrrPP...', '...PPPPPPPPPP...', 'PP.PkwkwkwkPP.PP', 'PPPPPPPPPPPPPPPP',
  'PP.PPPPPPPPPP.PP', 'w..PPPPPPPPPP..w', '....PPPPPPPP....', '....PPP..PPP....', '...PPP....PPP...', '..kkk......kkk..',
]
export const EYES = ['rr....rr', 'rY....Yr']
export const SKULL = ['.wwwww.', 'wwwwwww', 'wkkwkkw', 'wwwkwww', '.wwwww.', '.wkwkw.']
export const SHIP = [
  '..............rrrr............', '..............b...............', '..........wwwwbwwwww..........', '........wwwwwwbwwwwwwww.......', '.......wwwwwwwbwwwwwwwww......',
  '.......wwwwCCCbCCCwwwwww......', '.......wwwwCEEbEECwwwwww......', '........wwwwCCbCCwwwwww.......', '..........wwwwbwwwwww.........', '..............b...............',
  'nn............b.............nn', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '.bbbbbbbbbbbbbbbbbbbbbbbbbbbb.', '..BBBBwBBBBBwBBBBBwBBBBBBBB...', '....BBBBBBBBBBBBBBBBBBBBB.....',
]
export const GULL = ['w.....w', '.ww.ww.', '...w...']
export const GULL_B = ['.......', 'www.www', '...w...']
export const CLOUD = ['.....wwww.......', '...wwwwwwww.....', '.wwwwwwwwwwwww..', 'wwwwwwwwwwwwwwww', '.gggggggggggggg.']
export const BANNER = ['bbbbbbbbb', 'bCCCCCCCb', '.CCEEECC.', '.CCEEECC.', '.CCCECCC.', '.CCCCCCC.', '.CCC.CCC.', '.CC...CC.']
export const FLAG = ['bCCCCCC..', 'bCCEECCCC', 'bCCEECCC.', 'bCCCCCCCC', 'b........', 'b........', 'b........', 'b........', 'b........', 'b........']
export const FIREWORK = ['....X....', '.X..X..X.', '..X...X..', '....w....', 'XX.wXw.XX', '....w....', '..X...X..', '.X..X..X.', '....X....']
