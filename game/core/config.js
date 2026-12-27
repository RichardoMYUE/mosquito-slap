// 全部规则和手感数值都在这一个对象里。坐标用 720×1560 的设计画布（像素，y 向下），时间用秒。
export const CONFIG = {
  // —— 命中规则 ——
  hit: {
    radiusScale: 1.8,                 // 点在“蚊子大小 × 1.8”的圈里才算有效拍击
    chance: [0, 0, 0, 0, 0, 0.05, 0.10, 0.15, 0.22, 0.30, 0.40, 0.50, 0.65, 0.80, 1],   // 第 1–15 次有效拍击的命中率
  },
  // —— 一拍的节奏（从点下去算起）——
  slap: {
    dodgeAt: 0.040,                   // 蚊子开始闪
    impact: 0.110,                    // 手掌落到东西上
    lift: 0.170,                      // 手掌开始收
    cycle: 0.360,                     // 可以接下一拍（要求 ≤ 0.4）
    palm: 84,                         // 手掌半径（画出来的大小）
    clear: 104,                       // 蚊子躲闪时离手掌中心多远
    skid: 112,                        // 拍空以后手掌顺势往旁边滑多远，撞坏旁边那样东西
    assist: 0.5,                      // 手掌往蚊子方向偏一点，中与不中都一样，不会露馅
  },
  // —— 蚊子 ——
  mosquito: {
    size: 108,                        // 720 宽的 15%
    region: { left: 60, right: 590, top: 236, bottom: 1200 },   // 只在中间活动：宽 74%，避开右侧按钮、顶部标签、底部文案
    flight: 0.33,                     // 每次飞行时长（要求 ≤ 0.35）
    maxHop: 360,                      // 每次飞行距离上限：屏宽的一半
    minHop: 120,
    stay: [1.1, 2.1],                 // 没人拍时，在一个地方停多久
    start: 'center',
  },
  // —— 躲法、嘲讽 ——
  dodges: ['side', 'flip', 'slide', 'hop', 'orbit', 'squeeze'],
  taunts: [                           // from：躲过几掌以后才会出现。越往后越嚣张
    { id: 'rub', from: 0 }, { id: 'look', from: 0 }, { id: 'butt', from: 1 }, { id: 'laugh', from: 4 }, { id: 'dance', from: 6 }, { id: 'lounge', from: 8 },
  ],
  tauntPlace: { broken: 0.34, nose: 0.16 },   // 躲开后落在刚砸坏的东西上、自己鼻尖上的机会
  flyby: 0.30,                        // 平时换地方时，贴着屏幕飞过的机会
  // —— 损失 ——
  first: 'lamp',                      // 第一次有效拍击必定砸碎
  unlock: [0, 1, 1, 3, 6],            // 第 tier 级的东西，拍空几次以后才轮得到（tier 1、2、3、4）
  tierPull: 46,                       // 同样远近时，优先坏更夸张的（像素）
  items: {                            // at：离落点远近按这些点算
    lamp:    { name: '台灯',   tier: 1, at: [[175, 745]] },
    cup:     { name: '水杯',   tier: 2, at: [[262, 893]] },
    clock:   { name: '闹钟',   tier: 2, at: [[75, 880]] },
    frame:   { name: '相框',   tier: 2, at: [[385, 545]] },
    pot:     { name: '花盆',   tier: 2, at: [[545, 650]] },
    phone:   { name: '手机',   tier: 2, at: [[530, 1175]] },
    shelf:   { name: '书架',   tier: 3, at: [[160, 520], [250, 520]] },
    curtain: { name: '窗帘',   tier: 3, at: [[510, 440], [500, 300]] },
    pillow:  { name: '枕头',   tier: 3, at: [[590, 930], [330, 930]] },
    face:    { name: '自己的脸', tier: 3, at: [[450, 1000]] },
    bed:     { name: '床',     tier: 4, at: [[360, 820], [540, 820], [400, 1190]] },
    wall:    { name: '墙',     tier: 4, at: [[300, 640], [440, 690], [240, 430]] },
    ceiling: { name: '天花板', tier: 4, at: [[200, 250], [440, 250]] },
    pendant: { name: '吊灯',   tier: 4, at: [[310, 380], [310, 300]] },
  },
  // 停留点：蚊子身体中心的位置；z 是深度（越大越靠近屏幕）；by：踩在哪样东西上；bed：跟着床一起歪；br：那样东西坏了以后改停这里（刚砸坏的残骸上）
  perches: {
    center:   { x: 365, y: 730, z: -1.0, by: 'bed', bed: true, how: 'stand' },
    board2:   { x: 520, y: 730, z: 0.4, by: 'bed', bed: true, how: 'stand' },
    wallA:    { x: 290, y: 640, z: -1.1, by: 'wall', how: 'cling' },
    wallB:    { x: 440, y: 680, z: -1.0, by: 'wall', how: 'cling' },
    wallC:    { x: 235, y: 385, z: -1.1, by: 'wall', how: 'cling' },
    frame:    { x: 385, y: 380, z: -1.1, by: 'frame', how: 'stand', br: [372, 556, -1.1] },
    shelf:    { x: 130, y: 384, z: -0.9, by: 'shelf', how: 'stand', br: [176, 542, -0.9] },
    pendant:  { x: 310, y: 244, z: 0.3, by: 'pendant', how: 'stand', br: [456, 676, 0.45], tilt: true },
    rod:      { x: 500, y: 246, z: -0.8, by: 'curtain', how: 'cling', br: [496, 596, -0.6] },
    curtain:  { x: 505, y: 440, z: -0.8, by: 'curtain', how: 'cling' },
    pot:      { x: 545, y: 470, z: -0.6, by: 'pot', how: 'stand', br: [545, 610, -0.5] },
    lamp:     { x: 176, y: 585, z: 0.1, by: 'lamp', how: 'stand', br: [192, 686, 0.6] },
    cup:      { x: 227, y: 770, z: 1.0, by: 'cup', how: 'stand', br: [212, 780, 1.1] },
    clock:    { x: 80, y: 700, z: 0.75, by: 'clock', how: 'stand', br: [84, 738, 0.85] },
    pillow:   { x: 572, y: 754, z: 0.5, by: 'pillow', bed: true, how: 'stand', br: [564, 800, 0.5] },
    nose:     { x: 455, y: 880, z: 1.55, by: 'face', bed: true, how: 'stand' },
    arm:      { x: 250, y: 1016, z: 1.8, by: 'arm', bed: true, how: 'stand' },
    phone:    { x: 540, y: 970, z: 2.0, by: 'phone', bed: true, how: 'stand' },
    knee:     { x: 385, y: 1070, z: 2.6, by: 'bed', bed: true, how: 'stand' },
  },
  bedTilt: { angle: 0.105, px: 250, py: 900 },   // 床塌一角：绕左上角歪 6 度
  // —— 拍中 ——
  caught: { freeze: 0.30, lift: 0.62, text: 0.90, peel: 2.35, hang: 3.75, card: 4.45 },
  shake: { px: 6, time: 0.12 },
  hintAfter: 3,
  titles: [[7, '运气不错'], [10, '拆迁队'], [13, '蚊子没事，家没了'], [15, '跟它耗上了']],
  listMax: 4,                         // 损失清单最多列几样
  // —— 性能 ——
  perf: { dprMax: 2, dprMin: 1, dprStep: 0.25, lowFps: 50, lowTime: 1.0 },
};
