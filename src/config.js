// All balance numbers and colours live here.
const DEG = Math.PI / 180;

export const config = {
  canvas: { w: 960, h: 540 },

  arena: {
    wall: 24,
    stumps: [
      { x: 240, y: 150, r: 24 },
      { x: 720, y: 150, r: 24 },
      { x: 240, y: 390, r: 24 },
      { x: 720, y: 390, r: 24 },
      { x: 480, y: 92, r: 22 },
      { x: 480, y: 448, r: 22 },
    ],
  },

  game: { winTime: 180, maxDt: 0.05 },

  player: {
    hp: 100,
    speed: 210,
    radius: 12,
    hitInvuln: 0.8,
    fireInterval: 0.6,
    bulletDamage: 10,
    tripleSpread: 12 * DEG,
    muzzle: 18,
    pickupRadius: 70,
    killHeal: { every: 5, amount: 5 },
    dash: { time: 0.18, speed: 640, invuln: 0.35, cooldown: 2.0 },
  },

  bullet: {
    speed: 420,
    radius: 5,
    life: 6,
    maxBounces: 3,
    maxLive: 150,
    maxStep: 4,
    maxSubsteps: 64,
    selfSafeTime: 0.05,
    trailLen: 8,
    pushEpsilon: 0.5,
  },

  // index = bounce count
  bounce: [
    { color: '#ffffff', dmgMult: 1, pipDamage: 0 },
    { color: '#ffe14a', dmgMult: 2, pipDamage: 5 },
    { color: '#ff9a2e', dmgMult: 3, pipDamage: 10 },
    { color: '#ff3b30', dmgMult: 5, pipDamage: 20 },
  ],

  shockwave: { absorbsNeeded: 10, radius: 420, time: 0.5, damage: 25, knockback: 260 },

  enemies: {
    sproutling: { name: 'Sproutling', hp: 20, speed: 70, r: 13, dmg: 8, xp: 1, color: '#9b4fd1', weight: 10, unlock: 0 },
    puffball: { name: 'Puffball', hp: 8, speed: 140, r: 10, dmg: 5, xp: 1, color: '#2fbfb0', weight: 5, unlock: 20 },
    boulder: { name: 'Boulder Cap', hp: 90, speed: 38, r: 22, dmg: 15, xp: 4, color: '#8a5a33', weight: 2.5, unlock: 45 },
    shellcap: { name: 'Shellcap', hp: 35, speed: 60, r: 16, dmg: 10, xp: 3, color: '#2a9a8a', weight: 4, unlock: 60 },
  },

  shellcap: {
    startTime: 60,
    hintTime: 5,
    deflectCooldown: 0.15,
    hint: 'Shellcaps! Their shells deflect fresh bullets. Bank a shot off a wall first.',
  },

  enemy: { separationCell: 48, separationPush: 60, contactKnock: 130, knockDecay: 6, flashTime: 0.08, spawnInset: 20, minSpawnDistFromPip: 60 },

  spawn: {
    warnTime: 1.0,
    startInterval: 1.6,
    minInterval: 0.35,
    ramp: 0.005,
    maxAlive: 120,
    groupGrowthPerMin: 1,
    hpRampPerMin: 0.25,
    firstDelay: 1.0,
    rerolls: 5,
  },

  xp: { base: 5, growth: 1.35, gemMax: 300, magnetSpeed: 360, collectRadius: 16, gemRadius: 6 },

  cards: {
    tripleExtraBullets: 2,
    tripleBulletScale: 1.4,
    rapidFireRate: 1.35,
    rapidBulletSpeed: 1.25,
    heavyDamage: 1.5,
    heavyMaxHp: -20,
    minMaxHp: 20,
    splitAngle: 25 * DEG,
    splitDamageTaken: 1.25,
    magnetRadius: 1.75,
    magnetDashCd: 0.5,
    bootsSpeed: 1.2,
    bootsFireRate: 0.85,
    offerCount: 3,
  },

  fx: {
    maxParticles: 400,
    flashTime: 0.3,
    flashAlpha: 0.3,
    hurtShake: { mag: 8, dur: 0.25 },
    killShake: { mag: 1.5, dur: 0.08 },
    shockShake: { mag: 10, dur: 0.4 },
    hintFade: 0.5,
  },

  audio: { master: 0.5, minGap: 0.04 },

  storageKey: 'spore-siege-best-v1',

  palette: {
    grassA: '#7ccf5a',
    grassB: '#6fc14f',
    wall: '#8b5a2b',
    wallTop: '#a9743c',
    stump: '#a8723a',
    stumpRing: '#7a4f24',
    stem: '#f3e6c8',
    pipSkin: '#f2c9a0',
    pipHat: '#e8c35a',
    pipGoggle: '#5ad2ff',
    gem: '#4af0a0',
    green: '#4cd964',
    red: '#ff4d4d',
  },
};
