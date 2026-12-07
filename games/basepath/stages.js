// [D38-01] 주루 한붓그리기 스테이지 100판 — dev/make_stages.js 가 만든 파일 (손으로 고치지 말고 다시 만들기)
//   m: 칸 n×n ('.' 길 · 'p' 물웅덩이 · 'c' 정비 카트 · 'x' 잔디=판 밖), s: 정답 길 출발 칸, d: 정답 길(U D L R), k: 풀이 수(3000 = 3000개 이상), w: 헤매는 정도
//   검증: node games/basepath/dev/verify_stages.js
window.BP_CH = [{"name":"새싹 리그","icon":"🌱","sub":"4×4 · 5×5 몸풀기"},{"name":"동네 리그","icon":"🏘️","sub":"5×5 장애물 · 6×6"},{"name":"학교 대항전","icon":"🏫","sub":"6×6 여러 모양"},{"name":"지역 대회","icon":"🏟️","sub":"7×7 다이아몬드 · 고리"},{"name":"전국 대회","icon":"🏆","sub":"7×7 · 8×8 최강 코스"}];
window.BP_STAGES = [
  { c: 0, n: 4, m: 'x..x.....c..x..x', s: 8, d: 'URURDRDLDL', k: 1, w: 1 },   // 1 corner1 장애물1
  { c: 0, n: 4, m: '.....p..........', s: 4, d: 'URRRDLDRDLLLUR', k: 1, w: 1 },   // 2 full 장애물1
  { c: 0, n: 4, m: 'x..x........x..x', s: 8, d: 'RDRURULULDL', k: 1, w: 2 },   // 3 corner1
  { c: 0, n: 4, m: '.c..............', s: 15, d: 'UUULDLDRDLLUUU', k: 2, w: 3 },   // 4 full 장애물1
  { c: 0, n: 4, m: '................', s: 15, d: 'UUULLLDDDRRULUR', k: 2, w: 4 },   // 5 full
  { c: 0, n: 4, m: '................', s: 1, d: 'LDRDLDRRRULURUL', k: 1, w: 6 },   // 6 full
  { c: 0, n: 5, m: '.........................', s: 12, d: 'RDLDRRUUUULDLULLDRDLDDRU', k: 9, w: 3 },   // 7 full
  { c: 0, n: 5, m: '.........................', s: 10, d: 'UURRRRDLLLDRDLLDRRRUURDD', k: 29, w: 5 },   // 8 full
  { c: 0, n: 5, m: '............x.c..........', s: 23, d: 'RULUURULLDLDDRDLLUUUUR', k: 1, w: 4 },   // 9 hole 장애물1
  { c: 0, n: 5, m: '........c................', s: 14, d: 'DDLUULDDLLURULUURDRURRD', k: 6, w: 7 },   // 10 full 장애물1
  { c: 0, n: 5, m: '..........c..............', s: 4, d: 'DDLULDDRRDLLLLURUULURRR', k: 6, w: 7 },   // 11 full 장애물1
  { c: 0, n: 5, m: '........c...x............', s: 9, d: 'ULLLLDDDDRRRRUULDLLUUR', k: 1, w: 6 },   // 12 hole 장애물1
  { c: 0, n: 5, m: '............x............', s: 1, d: 'DDDRRUULURRDDDDLLLLUUUU', k: 2, w: 7 },   // 13 hole
  { c: 0, n: 5, m: '..p......................', s: 11, d: 'RULULDDDDRURDRRUUUULDDD', k: 4, w: 8 },   // 14 full 장애물1
  { c: 0, n: 5, m: '......p..................', s: 9, d: 'ULLLLDDDDRRRRUULULDLDRR', k: 2, w: 8 },   // 15 full 장애물1
  { c: 0, n: 5, m: '............x............', s: 3, d: 'RDLLULLDRDLDDRURRURDDLL', k: 1, w: 8 },   // 16 hole
  { c: 0, n: 5, m: '............x............', s: 19, d: 'DLULDLLURULURRRDRUULLLL', k: 2, w: 9 },   // 17 hole
  { c: 0, n: 5, m: '...p........x............', s: 6, d: 'LURRDRDDLLULDDRRRRUUUU', k: 2, w: 10 },   // 18 hole 장애물1
  { c: 0, n: 5, m: '..........p.x............', s: 23, d: 'RULLDLLURUULURRDRURDDL', k: 1, w: 11 },   // 19 hole 장애물1
  { c: 0, n: 5, m: '..................p......', s: 17, d: 'DRRUUULDLULDDDLUUUURRRR', k: 5, w: 15 },   // 20 full 장애물1
  { c: 1, n: 5, m: '............x......c.....', s: 4, d: 'DDLUULDLULDDRDLDRRURDR', k: 8, w: 5 },   // 21 hole 장애물1
  { c: 1, n: 5, m: '..x.p..x.................', s: 16, d: 'DLUUUURDDRDDRRULURULU', k: 3, w: 5 },   // 22 notchU 장애물1
  { c: 1, n: 5, m: 'x..cx..............pxp..x', s: 1, d: 'DLDDRURDDRUURULLU', k: 1, w: 4 },   // 23 corner1 장애물3
  { c: 1, n: 5, m: 'x...x..p............xp.cx', s: 5, d: 'RURRDRDDLULLLDRRD', k: 1, w: 5 },   // 24 corner1 장애물3
  { c: 1, n: 5, m: '..xc...x......c...c......', s: 4, d: 'DLDLDLUUULDDDDRRRRU', k: 1, w: 6 },   // 25 notchU 장애물3
  { c: 1, n: 5, m: 'x...x..........c.c..x...x', s: 7, d: 'DRDRUULULLDLDRDDRR', k: 1, w: 8 },   // 26 corner1 장애물2
  { c: 1, n: 5, m: 'p....c...................', s: 16, d: 'DLUURUURDDDDRRULUUURDD', k: 4, w: 17 },   // 27 full 장애물2
  { c: 1, n: 5, m: '.............cp..........', s: 0, d: 'DDDDRUUUURRRDLLDDDRURD', k: 1, w: 36 },   // 28 full 장애물2
  { c: 1, n: 6, m: '.............p..c...................', s: 5, d: 'LLLDRRRDDDDLLURULULDDDLLURULUURUL', k: 146, w: 10 },   // 29 full 장애물2
  { c: 1, n: 6, m: '........................cp..........', s: 33, d: 'RRUUUUULDDDDLUULLURRULLLDDDRRDDLL', k: 108, w: 12 },   // 30 full 장애물2
  { c: 1, n: 6, m: '.......c......xx....xx..............', s: 8, d: 'ULLDDRDLDDRURRRUUULURRDDDDDLLL', k: 2, w: 7 },   // 31 hole 장애물1
  { c: 1, n: 6, m: '...........c..xx....xx...p..........', s: 19, d: 'LDDRRURDRRULURULULLLDLUURRRRR', k: 2, w: 9 },   // 32 hole 장애물2
  { c: 1, n: 6, m: '..............xx....xx..............', s: 7, d: 'DDDLUUUURRDRURRDLDRDLDRDLLULDLL', k: 8, w: 12 },   // 33 hole
  { c: 1, n: 6, m: '..............xx....xx..............', s: 3, d: 'LLLDDDRUURRRDDDLLLLDRRRRRUUUUUL', k: 5, w: 13 },   // 34 hole
  { c: 1, n: 6, m: '....................................', s: 29, d: 'DLUURULLDDDLLLURRUULDLUUURRRRRDLLLL', k: 154, w: 27 },   // 35 full
  { c: 1, n: 6, m: '....................................', s: 5, d: 'LLLLLDRRRRRDDDDLLLLLUUURRRDLLDRRRUU', k: 276, w: 36 },   // 36 full
  { c: 1, n: 6, m: '....................................', s: 2, d: 'DDDDRUUUURRDLDRDLDRDLLLLLURUUUULDDD', k: 425, w: 41 },   // 37 full
  { c: 1, n: 6, m: '....................................', s: 26, d: 'DLLURULURULURRDDDRDDRRULURUUULDDLUU', k: 164, w: 41 },   // 38 full
  { c: 1, n: 6, m: '....................................', s: 24, d: 'DRURRULURRULLLDDLUUURRRRRDDDLDRDLLL', k: 40, w: 37 },   // 39 full
  { c: 1, n: 6, m: '...........p..xx....xx..........p...', s: 33, d: 'RRUUULDDLLLDLUURULUURDRURDRUR', k: 1, w: 27 },   // 40 hole 장애물2
  { c: 2, n: 6, m: '.cxx.c..xx....xx.................c..', s: 0, d: 'DRDLDDDRRULURRDRDRUULURULU', k: 2, w: 6 },   // 41 notchU 장애물3
  { c: 2, n: 6, m: '.........p...cxx....xx..............', s: 11, d: 'ULDDRDLDRDLLULDLLURULUUURDRUR', k: 1, w: 6 },   // 42 hole 장애물2
  { c: 2, n: 6, m: 'x....x...............c........x.p..x', s: 31, d: 'ULUUURURDDLDRDRDRUUULUURDRDDD', k: 2, w: 8 },   // 43 corner1 장애물2
  { c: 2, n: 6, m: 'xxx..cxx...pxc................c.....', s: 8, d: 'DRUURDDRDLLDRRDLLLLURULLD', k: 14, w: 12 },   // 44 steps 장애물4
  { c: 2, n: 6, m: '...xxx...xxxc..xxx.........c.....p..', s: 18, d: 'DDRRULUUULURRDDDRRRDDLU', k: 1, w: 10 },   // 45 notchL 장애물3
  { c: 2, n: 6, m: 'xp...x..........p.....p.......x....x', s: 2, d: 'RDLLLDRRRDLLLDRDRURDRURUUULU', k: 15, w: 16 },   // 46 corner1 장애물3
  { c: 2, n: 6, m: 'x...px..c......c.....c........x....x', s: 3, d: 'LLDLDRRDLLDRDRURDRURULURULL', k: 1, w: 11 },   // 47 corner1 장애물4
  { c: 2, n: 6, m: 'x....xp..c............c.......x..c.x', s: 16, d: 'LDDLDLULUURDRUULURRRDRDDDLD', k: 1, w: 12 },   // 48 corner1 장애물4
  { c: 2, n: 6, m: 'xxx...xx....x..p.............p......', s: 35, d: 'LULDLLLUURURURURRDLDRDLLLDL', k: 2, w: 15 },   // 49 steps 장애물2
  { c: 2, n: 6, m: '...xxx.c.xxx...xxx..................', s: 8, d: 'ULLDDRRDRRRDDLULDLULDLUUR', k: 2, w: 19 },   // 50 notchL 장애물1
  { c: 2, n: 6, m: 'xxx...xx....x.........p.............', s: 10, d: 'RULLDLDLDLDRRURURRDDDLULDLLL', k: 1, w: 19 },   // 51 steps 장애물1
  { c: 2, n: 6, m: 'xxx...xx....x....cc.cc..............', s: 33, d: 'RRUULDLLDLLURUURRRURULLDL', k: 1, w: 21 },   // 52 steps 장애물4
  { c: 2, n: 6, m: 'xxx...xx....x....c..................', s: 3, d: 'RRDLDLULDLDLDDRURDRRRUULDLUL', k: 3, w: 27 },   // 53 steps 장애물1
  { c: 2, n: 6, m: 'xxx...xx....xc.p..c..p..............', s: 27, d: 'DRRULURULURULLDLDDDDLLURU', k: 1, w: 27 },   // 54 steps 장애물4
  { c: 2, n: 6, m: 'xxx...xx....x.......p...............', s: 22, d: 'LULURURRDLDRDDDLULDLULDLUURU', k: 3, w: 35 },   // 55 steps 장애물1
  { c: 2, n: 6, m: 'xxx...xx....x....c............p.....', s: 16, d: 'URULLDLDRDLDRRURDDLLLLULURU', k: 1, w: 40 },   // 56 steps 장애물2
  { c: 2, n: 6, m: 'p....p.....c.................p......', s: 32, d: 'LLUUUURURRRDLLDLDDRURURRDLDLDRR', k: 6, w: 68 },   // 57 full 장애물4
  { c: 2, n: 6, m: '....c.............c...............pc', s: 9, d: 'ULDLULDDRDDLDRRRULUURDRDRUULURU', k: 1, w: 84 },   // 58 full 장애물4
  { c: 2, n: 6, m: 'x....x...........c............x....x', s: 19, d: 'LDRDRUURDDRURULULLLLURURDRURDR', k: 4, w: 126 },   // 59 cross 장애물1
  { c: 2, n: 6, m: '.............p......................', s: 16, d: 'UURDDDLLULDDRRRDLLLLLURULUUURDRURD', k: 8, w: 297 },   // 60 full 장애물1
  { c: 3, n: 7, m: '..............p.xxx....xxx.p..xxx......pp........', s: 21, d: 'DRUUULURRDRURDRURDDLDDRDDLLLULDLULD', k: 3, w: 6 },   // 61 ring 장애물4
  { c: 3, n: 7, m: '...p..c.........xxx....xxx....xxx...p............', s: 41, d: 'DLLURURULURULULDLLULLDRDLDRDLDDRRRUL', k: 3, w: 8 },   // 62 ring 장애물3
  { c: 3, n: 7, m: '................xxx....xxx....xxx.....pp.........', s: 36, d: 'RDRRRRULURULURUULDLULDLULLDRDLDRDLDDR', k: 1, w: 8 },   // 63 ring 장애물2
  { c: 3, n: 7, m: '....xxx....xxx....xxx..................c.....pc..', s: 38, d: 'ULDDLLURULURRUULDLUURRRDDDRDRURDDDLU', k: 25, w: 14 },   // 64 notchL 장애물3
  { c: 3, n: 7, m: 'xxx....xx.....x...............cp.......p......p..', s: 29, d: 'DRRDLLLUUURURDRURRDLDRDDRUUUUUULDLULDL', k: 3, w: 16 },   // 65 steps 장애물4
  { c: 3, n: 7, m: '....xxx....xxx....xxx........c...................', s: 14, d: 'DDDDRURDRRRRUUULLLUUULLLDRRDLDRDRDRRUL', k: 6, w: 20 },   // 66 notchL 장애물1
  { c: 3, n: 7, m: '..p.....................x..p..c....p.............', s: 1, d: 'LDRRDDLULDDRDRRURUULUURDRURDDLDDRDDLULDLLLL', k: 3, w: 20 },   // 67 hole 장애물4
  { c: 3, n: 7, m: 'xx...xxxxcp.xx.....................xx...xxxx...xx', s: 38, d: 'RDLLUURRRRUULDLLLLDLUURRRRUULL', k: 4, w: 27 },   // 68 cross 장애물2
  { c: 3, n: 7, m: '.p..xxx....xxx....xxx...........cc......p........', s: 43, d: 'LUUURDDRDRURDRRUUULLLDLUURUULDLDLUU', k: 8, w: 33 },   // 69 notchL 장애물4
  { c: 3, n: 7, m: 'xxx....xx....cxp.....c........................c..', s: 44, d: 'RUULDLDLUURURRRDDRDRUULURULLLLURURDRUR', k: 12, w: 42 },   // 70 steps 장애물4
  { c: 3, n: 7, m: '...x......x.....px...............................', s: 18, d: 'UURDDDDDLUULDLULUURULLDDDDRDLDRRURDRRRUUUUUU', k: 158, w: 70 },   // 71 notchU 장애물1
  { c: 3, n: 7, m: '....xxx....xxx....xxx..........p..............p..', s: 14, d: 'UURDDDLDRDLDRRUUUUUURDDDRDRURDDDLULLD', k: 24, w: 64 },   // 72 notchL 장애물2
  { c: 3, n: 7, m: '...x......x.....px...............................', s: 34, d: 'UUUULLDRDLDRDLLULDDRRRRDLLLLLLUUUUUURRDLDDDD', k: 64, w: 76 },   // 73 notchU 장애물1
  { c: 3, n: 7, m: '...pc...c...............x..............p.........', s: 34, d: 'UUUULDDDDDRDLLLLLLURRRURUUULDLUULLDDRDLDRRU', k: 68, w: 92 },   // 74 hole 장애물4
  { c: 3, n: 7, m: '................p................................', s: 7, d: 'URDDLDRDLDRRUURURDDLDRRUUUULLLURRRRDDDDDDLLLLLL', k: 627, w: 144 },   // 75 full 장애물1
  { c: 3, n: 7, m: 'x.....x........p.......................c..xc.p..x', s: 44, d: 'URULULDDLUUUURURRRRDRDDLULULLDRDRDRRDLDL', k: 2, w: 75 },   // 76 corner1 장애물4
  { c: 3, n: 7, m: '..........c.............x..............pp....c...', s: 17, d: 'LDDRDLDLLURULURULUURDRURRDDDDRUUUURDDDDDDLL', k: 16, w: 125 },   // 77 hole 장애물4
  { c: 3, n: 7, m: 'x.....xc.c...c.....c......................x.....x', s: 14, d: 'DDDRDRRULULURULUURRRRDLLDRDLDRDDRURULURU', k: 8, w: 193 },   // 78 corner1 장애물4
  { c: 3, n: 7, m: 'x....cx..................................cxp....x', s: 11, d: 'ULLLDLDDRURURDRRURDDDLDDLULDLULLURRURDRUR', k: 32, w: 292 },   // 79 corner1 장애물3
  { c: 3, n: 7, m: '....c..............................c.............', s: 16, d: 'RRDDRRULURUULDLLULDLULDDRDLDRDRUURDDRRRDLLLLLL', k: 208, w: 450 },   // 80 full 장애물2
  { c: 4, n: 7, m: '....xxx....xxx....xxxpc.........pp..p............', s: 9, d: 'LDLUURRRDDLDRRRRDDDLULDLUULLLDDRRU', k: 3, w: 33 },   // 81 notchL 장애물5
  { c: 4, n: 7, m: '...pxxx....xxx..p.xxxp......c.........pc.........', s: 2, d: 'LLDDRURRDDDRURRDLDRDLLLLUUULDDLDR', k: 1, w: 44 },   // 82 notchL 장애물6
  { c: 4, n: 7, m: '...cxxx...cxxx....xxx.........pc.......p.........', s: 22, d: 'RRULLURULLDDDDRDLDRRURDRRRULURULLD', k: 2, w: 77 },   // 83 notchL 장애물5
  { c: 4, n: 7, m: 'x.....x........c...c..pp..................x.....x', s: 21, d: 'UURURDDRUURRDRDDLDRDLDLLLLULURRDRRULURUU', k: 2, w: 115 },   // 84 corner1 장애물4
  { c: 4, n: 7, m: '.........c..........p....c..p.....p.............c', s: 27, d: 'LDLDLUULURURDRURULLLLLLDRDLDRDRDLLDRRRRRUR', k: 4, w: 150 },   // 85 full 장애물6
  { c: 4, n: 7, m: '....p..............................p........cp...', s: 2, d: 'RDRRURDDLLLLULULDDRDLDRRURRRRDLDRDLLUULDLLDL', k: 24, w: 285 },   // 86 full 장애물4
  { c: 4, n: 7, m: 'x....px..............p...........pp..c....x.....x', s: 18, d: 'RDRUULLULLLDLDRDRUURDDRDLLLLDRDRRURDRUR', k: 4, w: 353 },   // 87 corner1 장애물5
  { c: 4, n: 7, m: '...........p............x.........p...p..c......p', s: 25, d: 'ULUURRRDLDRDLDDDLLLULDLUURULURULURRDDDDRRD', k: 9, w: 899 },   // 88 hole 장애물5
  { c: 4, n: 8, m: 'xxx..xxxxx....xxx......x...........p....x......xxx....xxxxxc.xxx', s: 34, d: 'URURDRDLDLDLULULURURURURDRDRDRDLDLDLD', k: 1, w: 57 },   // 89 diamond 장애물2
  { c: 4, n: 8, m: '...p.......................xx...c..xx............cc..........p..', s: 58, d: 'LLUURRRRRUUULLLDDLULURULURRDRRURDRURDDLDRDLDRDDLULLDLU', k: 12, w: 96 },   // 90 hole 장애물5
  { c: 4, n: 8, m: '..p.xxxx....xxxx....xxxx.p..xxxx............cp..........p.......', s: 17, d: 'UULDDDDDDRDRURDRURDRRULURULLLLDLLURURULURU', k: 8, w: 126 },   // 91 notchL 장애물5
  { c: 4, n: 8, m: 'xxx..xxxxx....xxxc.....x........c.......x......xxx....xxxxx..xxx', s: 24, d: 'RDDRRRURULULDDLUUURURDRDRDRDLDLDLDLUL', k: 4, w: 162 },   // 92 diamond 장애물2
  { c: 4, n: 8, m: 'xxxx....xxx.....xxc...c.x.........p..p........p..........c......', s: 45, d: 'LULDLLDRDRURDRURDRUUULURUUULDLULDLDRRDLLLLDLDDD', k: 7, w: 205 },   // 93 steps 장애물6
  { c: 4, n: 8, m: '..c...............p.......................c..c............p...p.', s: 3, d: 'RRDLLLLULDDRDLDRDLDDRURRDRRULULULURURRDLDRRUUUURDDDDDLDRD', k: 39, w: 278 },   // 94 full 장애물6
  { c: 4, n: 8, m: '....c.........p.............c.........p............c..c.........', s: 34, d: 'DRRULULURRRDDDRRDDLLULDLLULDLUURULURULUURDRURDRRURRDDLDRD', k: 846, w: 483 },   // 95 full 장애물6
  { c: 4, n: 8, m: '.............p.....pp............c...................c.........p', s: 32, d: 'DDDRUURUUUULDDLUUURRRDRURRRDLDLDRDDLULULDDRDLLDRRRRURUUUU', k: 36, w: 773 },   // 96 full 장애물6
  { c: 4, n: 8, m: '...................p.......xx......xx........................p..', s: 42, d: 'UUULDLUUURRRRRRRDDDDDDDLULLDLLLLUUURDDRRURRRULURUULDLULLL', k: 114, w: 1520 },   // 97 hole 장애물2
  { c: 4, n: 8, m: 'xx....xxxx....xx.................c..............xx..p.xxxxp...xx', s: 36, d: 'DLDLULLUUURDRDRURULLUURDRURDDDDRUURDDDLLDDLL', k: 10, w: 1591 },   // 98 cross 장애물3
  { c: 4, n: 8, m: 'x.c....x..................p..............pp.............x......x', s: 52, d: 'DLULDLULUURRRDRUULURRDDDDDRURULURULURULULDLULDLDLDLUURU', k: 68, w: 2876 },   // 99 corner1 장애물4
  { c: 4, n: 8, m: 'x...p..x.................c....................p.........x......x', s: 60, d: 'RRURUUUUULULDLDLDLDRRURURDDLDDLULLDRDLLULURULUUURURRDLDL', k: 3, w: 2689 },   // 100 corner1 장애물3
];
