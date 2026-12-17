(() => {
"use strict";
const $ = id => document.getElementById(id);
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('is-touch');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const r2 = v => Math.round(v * 100) / 100;

/* ---------- persistence ---------- */
const FRESH_SAVE = (() => { try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('dl-')) return false; } return true; } catch (e) { return false; } })();
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
const store = {
  get(k, d) { try { const v = localStorage.getItem('dl-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { if (store.frozen) return; try { localStorage.setItem('dl-' + k, JSON.stringify(v)); } catch (e) {} },
  frozen: false, // v127: set right after loading a save, so nothing on the old page can overwrite it before the reload
};
const DEF = { voice: 'off', haptics: true, assistStr: isTouch ? 0.6 : 0, music: 0.7, botDiff: 'adaptive', sens: 1.2, adsSens: 0.8, invertY: false, assist: isTouch, auto: isTouch, holdAds: true, lefty: false,
  quality: isTouch ? 'smooth' : 'high', fov: 72, motion: true, fps: false, uncap: false, volume: 0.8, steps: true, xhColor: 'white', xhSize: 1, radar: true };
const S = Object.assign({}, DEF, store.get('settings', {}));
if (!store.get('musicUp', false)) { if (S.music === 0.45) { S.music = 0.7; const sv = store.get('settings', null); if (sv) { sv.music = 0.7; store.set('settings', sv); } } store.set('musicUp', true); } // old default -> new louder default
{ const raw = store.get('settings', {}) || {}; if (raw.assistStr == null && raw.assist === false) S.assistStr = 0; } // keep old 'off' choice
const AIM_NERF = 0.8; // v101: aim assist is 20% weaker at every slider setting
const aimA = () => clamp(+S.assistStr || 0, 0, 1) * AIM_NERF;
const saveS = () => store.set('settings', S);
const C = Object.assign({ matches: 0, wins: 0, kills: 0, deaths: 0, heads: 0, bestWave: 0, bestScore: 0, bestStreak: 0, ggWins: 0, maps: {}, bestRound: 0, zKills: 0, nadeKills: 0, mvps: 0, crates: 0 }, store.get('career', {}));
const saveC = () => store.set('career', C);
// player level 1-55 from lifetime XP, then Prestige (up to 10)
const LV_XP = 4000, MAX_LV = 55, MAX_PRESTIGE = 10;
const plLevel = () => Math.min(MAX_LV, 1 + Math.floor((C.xpTotal || 0) / LV_XP));
const prestigeTag = () => (C.prestige ? '★' + C.prestige + ' ' : '');
if (C.xpTotal == null) { C.xpTotal = Math.min((MAX_LV - 1) * LV_XP, (C.kills || 0) * 50 + (C.matches || 0) * 80 + (C.wins || 0) * 150 + (C.zKills || 0) * 12); saveC(); } // existing players start at a level that matches their career
const LB = Object.assign({ battles: [], holdout: [] }, store.get('lb', {}));
function lbAdd(list, row, cmp) { LB[list] = (Array.isArray(LB[list]) ? LB[list] : []).concat([row]).sort(cmp).slice(0, 10); store.set('lb', LB); }
const SKINS = {
  std:    { name: 'Standard', vest: 0x2d2f28, helm: null, tint: null },
  desert: { name: 'Sandstorm', vest: 0x8a7650, helm: 0xb59a6a, tint: 0xf0dcb4 },
  forest: { name: 'Woodland', vest: 0x2f3d24, helm: 0x3f5230, tint: 0xa6c48e },
  urban:  { name: 'Urban', vest: 0x3a3d42, helm: 0x60656c, tint: 0xbcc0c8 },
  arctic: { name: 'Whiteout', vest: 0xc9d0d6, helm: 0xe6ebef, solid: 0xb7c0c8 },
  crimson:{ name: 'Crimson', vest: 0x5a1a17, helm: 0x7a2420, tint: 0xd88a84 },
  toxic:  { name: 'Toxic', vest: 0x26340e, helm: 0x8fd12a, tint: 0xb8d878, glow: 0x3b6b00 },
  shadow: { name: 'Ghost', vest: 0x141519, helm: 0x1d1f25, tint: 0x55565e },
  gold:   { name: 'Gold Rush', vest: 0x5e4718, helm: 0xd4a640, tint: 0xe8c878, metal: true },
  pghost: { name: 'Prestige Ghost', vest: 0x0c0c0e, helm: 0xd8aa48, solid: 0x16161a, metal: true, pshop: 2 },
  pcrimson: { name: 'Prestige Crimson', vest: 0x1a0606, helm: 0xc02020, solid: 0x4a0a0a, metal: true, glow: 0x6a0808, pshop: 3 },
  neonrunner: { name: 'Neon Runner', vest: 0x101820, helm: 0x2ee6c8, solid: 0x0e1418, glow: 0x0a4a40, pass: 3 },
  snowstalker: { name: 'Snow Stalker', vest: 0xdfe8f0, helm: 0xf4f8ff, solid: 0xc8d4e0, glow: 0x4a7aa0, pass: 4 },
  duskblade: { name: 'Duskblade', vest: 0x14102a, helm: 0x8a5aff, solid: 0x1a1430, glow: 0x3a1a8a, pass: 5 },
  nebula: { name: 'Nebula', vest: 0x0a0618, helm: 0xc0a0ff, solid: 0x16102a, glow: 0x6a2aff, metal: true, pass: 5 },
  elfops: { name: 'Elf Ops', vest: 0x1a5a2a, helm: 0xd02a2a, solid: 0x1a4a24, glow: 0x0a3a14, pass: 6 },
  krampus: { name: 'Krampus', vest: 0x1a0a06, helm: 0x3a1a10, solid: 0x2a0e08, glow: 0x8a1a08, metal: true, pass: 6 },
  confetti: { name: 'Confetti', vest: 0x1a1a24, helm: 0xffd24a, solid: 0x22222e, glow: 0xff3ad0, pass: 7 },
  midnightgala: { name: 'Midnight Gala', vest: 0x0a0a0e, helm: 0xffe9a0, solid: 0x141418, glow: 0xa08a3a, metal: true, pass: 7 },
  ny27: { name: 'Happy 2027', vest: 0x101018, helm: 0xffc93c, solid: 0x18181f, glow: 0xffb020, metal: true, ny: true },
  glacier: { name: 'Glacier', vest: 0x1a3550, helm: 0x9ad8ff, solid: 0x16283a, glow: 0x2a6a9a, metal: true, pass: 4 },
  gridghost: { name: 'Grid Ghost', vest: 0x0a0a12, helm: 0xff3ad0, solid: 0x14101c, glow: 0x4a0a3a, metal: true, pass: 3 },
  obsidian: { name: 'Obsidian', vest: 0x0d0e12, helm: 0x20222b, solid: 0x15161d },
  prism:  { name: 'Prism', vest: 0x1a2b4a, helm: 0x3fd0e0, tint: 0x9fe8ff, glow: 0x1f6fa0, metal: true },
  // shop crate skins
  sandviper: { name: 'Sand Viper', vest: 0x6a5a2a, helm: 0x8a7a40, tint: 0xe8d090, crate: 'common' },
  midnight:  { name: 'Midnight', vest: 0x0c0f1c, helm: 0x1c2440, tint: 0x6a78a8, crate: 'rare' },
  royal:     { name: 'Royal Guard', vest: 0x1c2a5a, helm: 0xd8aa48, tint: 0x9fb0ff, metal: true, crate: 'rare' },
  neon:      { name: 'Neon Runner', vest: 0x101820, helm: 0x22ff88, tint: 0x9cffc8, glow: 0x0a8f4a, crate: 'epic' },
  copper:    { name: 'Copperhead', vest: 0x5a3a20, helm: 0xb8673a, tint: 0xd8a070, crate: 'common' },
  nightraid: { name: 'Night Raid', vest: 0x141a14, helm: 0x2a3a2a, tint: 0x5a7a5a, crate: 'rare' },
  tundra:    { name: 'Tundra Wolf', vest: 0xc8d0d8, helm: 0x8a9aaa, tint: 0xe8eef4, crate: 'rare' },
  hazmat:    { name: 'Hazmat', vest: 0xc8c020, helm: 0xe8e040, tint: 0xf0f080, glow: 0x6a6a00, crate: 'epic' },
  specter:   { name: 'Specter', vest: 0x0a0a10, helm: 0x6a8aff, tint: 0x9ab0ff, glow: 0x2a3aa0, crate: 'epic' },
  infernal:  { name: 'Inferno King', vest: 0x2a0a04, helm: 0xffb030, tint: 0xff7a3a, glow: 0xa02000, metal: true, crate: 'legendary' },
  voidwalker:{ name: 'Voidwalker', vest: 0x05030a, helm: 0x3a0a6a, tint: 0x8a4aff, glow: 0x5a00c0, metal: true, crate: 'legendary', only: 'vault' },
  magma:     { name: 'Magma', vest: 0x2a0c06, helm: 0xff5a1a, tint: 0xff9a6a, glow: 0x8a2000, crate: 'legendary' },
  phantom:   { name: 'Phantom', vest: 0x08080e, helm: 0x2a2440, tint: 0xc0b0ff, glow: 0x5a2aff, metal: true, crate: 'legendary', only: 'vault' },
  sakura:    { name: 'Sakura', vest: 0x3a2028, helm: 0xffb0c8, tint: 0xffd8e4, crate: 'common' },
  circuit:   { name: 'Circuit', vest: 0x0c1a14, helm: 0x2aff8a, tint: 0x8affc0, glow: 0x0a6a3a, crate: 'rare' },
  aurora:    { name: 'Aurora', vest: 0x101a3a, helm: 0x6affd8, tint: 0xb08aff, glow: 0x2a6aa0, metal: true, crate: 'epic' },
  solar:     { name: 'Solar Flare', vest: 0x3a1a04, helm: 0xffd23f, tint: 0xffa23a, glow: 0xc06a00, metal: true, crate: 'legendary' },
  // playtime rewards: free once you've played this long (seconds)
  recruit:   { name: 'Recruit Stripes', vest: 0x3a4a2a, helm: 0xd8c070, tint: 0xc0d0a0, play: 1800 },
  veteran:   { name: 'Veteran', vest: 0x2a2620, helm: 0x8a6a3a, tint: 0xd0b890, play: 7200 },
  eliteops:  { name: 'Elite Ops', vest: 0x101418, helm: 0x3a8aff, tint: 0x9ac0ff, glow: 0x1a3a7a, play: 18000 },
  warlord:   { name: 'Warlord', vest: 0x1a0a06, helm: 0xc0302a, tint: 0xffb070, glow: 0x7a1a08, metal: true, play: 43200 },
  immortal:  { name: 'Immortal', vest: 0x0a0806, helm: 0xffe9a0, tint: 0xfff4d0, glow: 0xa08a3a, metal: true, play: 90000 },
};
const CAMOS = {
  none:   { name: 'Factory', c: [0xffffff, 0xffffff, 0xffffff] },
  sand:   { name: 'Dune', c: [0xd9bf8c, 0xa8875a, 0x6e5a3c] },
  jungle: { name: 'Jungle', c: [0x5a7a3a, 0x2e4220, 0x8aa860] },
  arctic: { name: 'Frost', c: [0xeef4fa, 0xb8c8d8, 0x7a8ea4] },
  blood:  { name: 'Blood', c: [0x8a1c18, 0x3a0806, 0xc8463a] },
  cobalt: { name: 'Cobalt', c: [0x2a4aa8, 0x101c48, 0x6a8ce8] },
  gold:   { name: 'Gold', c: [0xe0b850, 0x8a6418, 0xfff0a0], metal: true, pat: 'facets' },
  // weapon mastery camos: unlocked separately on each gun by levelling that gun
  tiger:   { name: 'Tiger', c: [0xe0902a, 0x2a1a0c, 0xf4c070], lvl: 3, pat: 'stripes' },
  digital: { name: 'Digital', c: [0x6c7c8c, 0x2e3a46, 0x9aa8b6], lvl: 5, pat: 'pixel' },
  carbon:  { name: 'Carbon', c: [0x5a5f68, 0x24262b, 0x7a808a], lvl: 7, pat: 'carbon' },
  dragon:  { name: 'Dragon', c: [0xc8341c, 0x3a0a06, 0xe86a2a], lvl: 9, pat: 'cracks' },
  diamond: { name: 'Diamond', c: [0xc8ecff, 0x6aa8d0, 0xf0faff], lvl: 10, metal: true, pat: 'facets' },
  platinum: { name: 'Platinum', c: [0xd8dde4, 0x8a929c, 0xffffff], lvl: 25, metal: true, pat: 'facets' },
  obsidian2: { name: 'Obsidian Flame', c: [0x14121a, 0x05040a, 0xff5a2a], lvl: 50, metal: true, pat: 'cracks' },
  damascus: { name: 'Damascus', c: [0x9aa0a8, 0x3a3e46, 0xd0d4da], lvl: 75, metal: true, pat: 'stripes' },
  inferno: { name: 'Inferno', c: [0xff5a0a, 0x2a0602, 0xffd24a], kills: 100, metal: true, pat: 'cracks', anim: 'flow' },
  prismatic: { name: 'Prismatic', c: [0xff6ad0, 0x2a2a6a, 0x6afff0], kills: 250, metal: true, pat: 'facets', anim: 'hue' },
  singularity: { name: 'Singularity', c: [0x0a0418, 0x000000, 0x9a6aff], kills: 'all', metal: true, pat: 'stars', anim: 'flow' },
  darkmatter: { name: 'Dark Matter', c: [0x2a0a5a, 0x05020c, 0xc04aff], lvl: 100, metal: true, pat: 'stars' },
  // shop crate camos (work on every gun)
  olive:   { name: 'Olive Drab', c: [0x6a7040, 0x3a4020, 0x8a9058], crate: 'common' },
  rust:    { name: 'Rust', c: [0x9a4a20, 0x3a1a08, 0xc8743a], crate: 'common' },
  zebra:   { name: 'Zebra', c: [0xe8e8e8, 0x141414, 0xf4f4f4], crate: 'rare', pat: 'stripes' },
  bubble:  { name: 'Bubblegum', c: [0xff8ac8, 0x8a2a6a, 0xffc0e0], crate: 'rare' },
  neonc:   { name: 'Neon', c: [0x22ff88, 0x062a14, 0x9cffc8], crate: 'epic', pat: 'pixel' },
  galaxy:  { name: 'Galaxy', c: [0x5a2aa0, 0x0a0618, 0x9a6aff], crate: 'epic', pat: 'stars' },
  autumn:  { name: 'Autumn', c: [0xb8642a, 0x5a3010, 0xe0a040], crate: 'common' },
  urbangrid: { name: 'Urban Grid', c: [0x8a8e92, 0x3a3e44, 0xc8ccd0], crate: 'common', pat: 'pixel' },
  ocean:   { name: 'Ocean', c: [0x1a6aa0, 0x0a2a4a, 0x6ac8f0], crate: 'rare', pat: 'stripes' },
  toxicw:  { name: 'Toxic Waste', c: [0x6aff2a, 0x0a1a04, 0xc8ff6a], crate: 'rare', pat: 'cracks' },
  ruby:    { name: 'Ruby', c: [0xe0204a, 0x5a0a1a, 0xff8aa0], crate: 'epic', pat: 'facets', metal: true },
  nebula:  { name: 'Nebula', c: [0xff4ac8, 0x0a0620, 0x4ac8ff], crate: 'epic', pat: 'stars' },
  moltengold: { name: 'Molten Gold', c: [0xffc02a, 0x2a1a02, 0xfff0a0], crate: 'legendary', pat: 'cracks', metal: true },
  lava:    { name: 'Lava', c: [0xff6a1a, 0x2a0802, 0xffb040], crate: 'legendary', metal: true, pat: 'cracks' },
  pstar: { name: 'Prestige Star', c: [0x101a3a, 0x05081a, 0xffd24a], metal: true, pat: 'stars', pshop: 1 },
  proyal: { name: 'Prestige Royal', c: [0x4a1a7a, 0x1a0a2a, 0xffc04a], metal: true, pat: 'facets', pshop: 2 },
  aurora:  { name: 'Aurora', c: [0x2affc0, 0x1a0a3a, 0xa06aff], crate: 'legendary', metal: true, only: 'vault', pat: 'stars' },
};
const SW = v => '#' + ((v == null ? 0x4d5a68 : v) >>> 0).toString(16).padStart(6, '0');
const BP_S1 = { 2: ['title', 'Recruit'], 3: ['camo', 'sand'], 5: ['title', 'Marksman'], 8: ['camo', 'jungle'], 10: ['title', 'Veteran'],
  12: ['title', 'Hardened'], 14: ['camo', 'arctic'], 17: ['title', 'Breacher'], 20: ['title', 'Ghost Walker'], 21: ['camo', 'blood'], 25: ['title', 'Warlord'],
  28: ['title', 'Vanguard'], 30: ['camo', 'cobalt'], 33: ['title', 'Reaper'], 36: ['title', 'Juggernaut'], 40: ['title', 'Apex Operator'],
  42: ['camo', 'gold'], 45: ['title', 'Iron Phantom'], 48: ['title', 'Dust Legend'], 50: ['title', 'Season 1 Champion'] };
// Premium pass: unlocked with a code you hand out. Change this string to whatever code you sell.
// A new Premium code every season. Change these strings to whatever codes you sell.
const PREMIUM_CODES = { 1: 'DUSTVIP', 2: 'SCYTHE26', 3: 'NEON26', 4: 'FROST26', 5: 'VIOLET26', 6: 'JINGLE26', 7: 'NEWYEAR27' };
const premiumCode = n => PREMIUM_CODES[n] || ('DUSTVIP' + n);
const PREMIUM_SKINS = new Set(['gold', 'obsidian', 'prism']);
const WEAPONS_PREMIUM = { vx: 1, sc7: 2, nx3: 3, ic4: 4, ns5: 5, kr6: 6, fw7: 7 }; // premium weapon -> the season whose Premium pass awards it at the final tier
// ---- weekly seasons: Season 1 runs until 20 Nov 2026; Season 2 starts then, and a new one every 7 days (UTC midnight) ----
// To add a season: add an entry below. Seasons without an entry reuse an older theme.
const SEASON2_START = Date.UTC(2026, 10, 16, 6), SEASON_START = Date.UTC(2026, 10, 27, 6), WEEK_MS = 7 * 864e5; // seasons flip at midnight Central time (Omaha) // Season 2: 16-26 Nov; Season 3 starts 27 Nov, then a new season every 7 days
const SEASONS = {
  1: { name: 'Dust Storm', accent: '#f2a93b' },
  2: { name: 'Harvest', accent: '#ee5a30', camoName: 'Harvest', camo: [0xc8782a, 0x3a2410, 0xe8c060], deco: 'harvest', light: 0xffa040 },
  3: { name: 'Neon Grid', accent: '#2ee6c8', camoName: 'Neon Grid', camo: [0x2ee6c8, 0x081a20, 0xff3ad0], deco: 'neon', light: 0x2ee6c8 },
  4: { name: 'Frostbite', accent: '#7cc8ff', camoName: 'Frostbite', camo: [0x9ad8ff, 0x1a3550, 0xeaf6ff], deco: 'crystals', light: 0x8ad0ff, snowfall: true },
  5: { name: 'Midnight', accent: '#a07aff', camoName: 'Midnight Violet', camo: [0x7a4aff, 0x0c0820, 0xc8b0ff], deco: 'orbs', light: 0xa07aff },
  6: { name: 'Christmas', accent: '#e8443a', camoName: 'Candy Cane', camo: [0xd02a2a, 0xf2f2f2, 0x0e5a2a], deco: 'christmas', light: 0xffd060, snowfall: true, snowGround: true },
  7: { name: 'Christmas & New Year', accent: '#ffd24a', camoName: 'Golden Tinsel', camo: [0xffd24a, 0x14141c, 0xc0c8d8], deco: 'christmas', light: 0xffd24a, snowfall: true, snowGround: true, metal: true },
};
// themes reused for any season that has no entry yet
const THEME_ROTATION = [{ name: 'Ember Ops', accent: '#ff7a3a', camoName: 'Ember', camo: [0xff6a2a, 0x2a0f06, 0xffb070], deco: 'lanterns', light: 0xff8a3a }, SEASONS[3], SEASONS[4], SEASONS[5], SEASONS[2]];
const seasonNum = () => Date.now() < SEASON2_START ? 1 : Date.now() < SEASON_START ? 2 : 3 + Math.floor((Date.now() - SEASON_START) / WEEK_MS);
const seasonEnd = n => n <= 1 ? SEASON2_START : SEASON_START + (n - 2) * WEEK_MS;
function seasonTheme(n) {
  if (SEASONS[n]) return SEASONS[n];
  const base = THEME_ROTATION[Math.max(0, n - 8) % THEME_ROTATION.length];
  return Object.assign({}, base, { name: base.name + ' ' + n, camoName: base.camoName + ' ' + n });
}
const SEASON = seasonNum(), THEME = seasonTheme(SEASON); let ACC_RGB = '242,169,59';
const seasonXP = n => n <= 1 ? 1000 : 599; // XP per battle-pass tier: Season 1 = 1000, Season 2 and later = 599
const BP_XP = seasonXP(SEASON);
for (const n of new Set([...Object.keys(SEASONS).map(Number), SEASON])) { const t = seasonTheme(n); if (!t.camo) continue; CAMOS['s' + n] = { name: t.camoName, c: t.camo, metal: !!t.metal, season: n }; }
function seasonRewards(n) {
  if (n <= 1) return BP_S1;
  const th = seasonTheme(n);
  const r = { 2: ['title', 'Recruit'], 3: ['camo', 'sand'], 5: ['title', 'Marksman'], 8: ['camo', 'jungle'], 10: ['title', 'Veteran'], 12: ['title', 'Hardened'],
    15: ['camo', 'arctic'], 17: ['title', 'Breacher'], 20: ['title', 'Ghost Walker'], 21: ['camo', 'blood'], 25: ['title', 'Warlord'], 28: ['title', 'Vanguard'],
    30: ['camo', 'cobalt'], 33: ['title', 'Reaper'], 36: ['title', 'Juggernaut'], 40: ['title', 'Apex Operator'], 42: ['camo', 'gold'], 45: ['title', 'Iron Phantom'],
    48: ['title', 'Dust Legend'], 52: ['title', 'Elite Operator'], 57: ['title', 'Warmaster'], 60: ['camo', 's' + n], 66: ['title', 'Unbreakable'],
    70: ['title', th.name + ' Ace'], 75: ['title', 'Season ' + n + ' Champion'] };
  if (n === 3) { r[35] = ['skin', 'neonrunner']; r[65] = ['skin', 'gridghost']; }
  if (n === 4) { r[35] = ['skin', 'snowstalker']; r[65] = ['skin', 'glacier']; }
  if (n === 5) { r[35] = ['skin', 'duskblade']; r[65] = ['skin', 'nebula']; }
  if (n === 6) { r[35] = ['skin', 'elfops']; r[65] = ['skin', 'krampus']; }
  if (n === 7) { r[35] = ['skin', 'confetti']; r[65] = ['skin', 'midnightgala']; }
  for (let t = 4; t < 75; t += 5) if (!r[t]) r[t] = ['coins', t >= 50 ? 200 : 100];
  return r;
}
const seasonTiers = n => n <= 1 ? 50 : 75;
const BP_TIERS = seasonTiers(SEASON), BP_REWARDS = seasonRewards(SEASON);
const BP = Object.assign({ xp: 0, premium: false, season: 1, owned: [] }, store.get('pass', {}));
if (!Array.isArray(BP.owned)) BP.owned = [];
if (BP.season !== SEASON) {
  // new season: keep everything earned last season, then reset the pass
  const oS = +BP.season || 1, oT = Math.min(seasonTiers(oS), 1 + Math.floor((+BP.xp || 0) / seasonXP(oS)));
  for (const [t, r] of Object.entries(seasonRewards(oS))) if (+t <= oT && r[0] !== 'coins') { const k = r[0] + ':' + r[1]; if (!BP.owned.includes(k)) BP.owned.push(k); }
  if (BP.premium && oT >= seasonTiers(oS)) for (const [k, w] of Object.entries(WEAPONS_PREMIUM)) if (w === oS && !BP.owned.includes('weapon:' + k)) BP.owned.push('weapon:' + k);
  if (BP.premium) { if (!BP.owned.includes('premium:' + oS)) BP.owned.push('premium:' + oS); BP.premium = false; } // each season needs its own Premium code
  if (BP.xp > 0) BP.last = { s: oS, tier: oT };
  if (!BP.hist || typeof BP.hist !== 'object') BP.hist = {};
  BP.hist[oS] = Math.max(BP.hist[oS] || 0, oT);
  BP.xp = 0; BP.season = SEASON; store.set('pass', BP);
}
// level safety net: the highest XP reached this season is kept in its own save slot, so a glitch can't send the pass back to tier 1
const PBEST = Object.assign({ s: SEASON, xp: 0 }, store.get('passBest', {}));
if (PBEST.s === SEASON && PBEST.xp > (+BP.xp || 0)) { BP.xp = PBEST.xp; store.set('pass', BP); }
const savePassBest = force => { if (PBEST.s !== SEASON) { PBEST.s = SEASON; PBEST.xp = 0; } PBEST.xp = force ? BP.xp : Math.max(PBEST.xp, BP.xp); store.set('passBest', PBEST); };
savePassBest();
if (!BP.hist || typeof BP.hist !== 'object') BP.hist = {};
if (BP.last && BP.hist[BP.last.s] == null) { BP.hist[BP.last.s] = BP.last.tier; store.set('pass', BP); }
// Season 2 started early, so anyone who finished Season 1 at tier 49+ gets the Season 1 reward rifle
if (((BP.last && BP.last.s === 1 && BP.last.tier >= 49) || BP.hist[1] >= 49 || BP.owned.includes('title:Dust Legend')) && !BP.owned.includes('weapon:vx')) { BP.owned.push('weapon:vx'); BP.vxGift = 1; store.set('pass', BP); }
const giftTempest = () => { if (!BP.owned.includes('weapon:vx')) BP.owned.push('weapon:vx'); BP.vxGift = 1; store.set('pass', BP); };
// coins (10 per elimination) and items won from shop crates
const WALLET = Object.assign({ coins: 0, skins: [], camos: [] }, store.get('wallet', {}));
if (!Array.isArray(WALLET.skins)) WALLET.skins = []; if (!Array.isArray(WALLET.camos)) WALLET.camos = [];
if (!WALLET.pity || typeof WALLET.pity !== 'object') WALLET.pity = {};
const saveWallet = () => store.set('wallet', WALLET);
// ---- calling cards: a banner + an emblem shown with your name (unlocked with coins) ----
const BANNERS = {
  basic:   { n: 'Field Gray', p: 0, css: 'linear-gradient(120deg,#3a3f44,#23272b)' },
  dusk:    { n: 'Dusk', p: 150, css: 'linear-gradient(120deg,#f2a93b,#7a2a4a 60%,#2a1a3a)' },
  ocean:   { n: 'Deep Ocean', p: 150, css: 'linear-gradient(120deg,#0a3a6a,#062038 60%,#04101c)' },
  forest:  { n: 'Woodland', p: 250, css: 'radial-gradient(circle at 20% 40%,#5a7a3a 0 12%,transparent 13%),radial-gradient(circle at 70% 70%,#2e4220 0 16%,transparent 17%),radial-gradient(circle at 55% 25%,#3a5a2a 0 10%,transparent 11%),#44602e' },
  tiger:   { n: 'Tiger', p: 400, css: 'repeating-linear-gradient(115deg,#e0902a 0 18px,#2a1a0c 18px 26px,#e0902a 26px 40px)' },
  carbon:  { n: 'Carbon', p: 400, css: 'repeating-linear-gradient(45deg,#2a2c30 0 6px,#16181b 6px 12px),#202226' },
  arctic:  { n: 'Arctic', p: 400, css: 'linear-gradient(120deg,#eaf4ff,#9ac8e8 50%,#5a8ab0)' },
  neon:    { n: 'Neon Grid', p: 700, css: 'linear-gradient(#0000 95%,#2ee6c8 95%) 0 0/22px 22px,linear-gradient(90deg,#0000 95%,#ff3ad0 95%) 0 0/22px 22px,#0a0a1a' },
  flames:  { n: 'Flames', p: 700, css: 'radial-gradient(ellipse at 30% 120%,#ffd040,#ff6a1a 35%,#a01a08 60%,#2a0604 85%)' },
  blood:   { n: 'Blood Moon', p: 700, css: 'radial-gradient(circle at 80% 30%,#ff4a3a 0 14%,#6a0a08 15% 40%,#1a0404 80%)' },
  galaxy:  { n: 'Galaxy', p: 1200, css: 'radial-gradient(circle at 25% 40%,#9a6aff55,transparent 35%),radial-gradient(circle at 75% 60%,#ff4ac855,transparent 35%),radial-gradient(1px 1px at 10% 20%,#fff,transparent),radial-gradient(1px 1px at 60% 80%,#fff,transparent),radial-gradient(1px 1px at 85% 15%,#fff,transparent),#0a0618' },
  gold:    { n: 'Gold Rush', p: 1500, css: 'linear-gradient(120deg,#8a6418,#f2d070 35%,#c8962a 55%,#fff0a0 75%,#8a6418)' },
  diamond: { n: 'Diamond', p: 2000, css: 'conic-gradient(from 30deg at 30% 50%,#c8ecff,#6aa8d0,#f0faff,#9ac8e8,#c8ecff)' },
  inferno: { n: 'Inferno', p: 2500, css: 'repeating-radial-gradient(circle at 50% 140%,#ff5a1a 0 8px,#2a0602 8px 16px)' },
  sakura:  { n: 'Sakura', p: 900, css: 'radial-gradient(circle at 20% 30%,#ffd8e4 0 6%,transparent 7%),radial-gradient(circle at 70% 60%,#ffb0c8 0 8%,transparent 9%),linear-gradient(120deg,#5a2a3a,#2a1018)' },
  circuit: { n: 'Circuit', p: 1100, css: 'linear-gradient(90deg,#0000 48%,#2aff8a 48% 52%,#0000 52%) 0 0/34px 34px,linear-gradient(#0000 48%,#2aff8a55 48% 52%,#0000 52%) 0 0/34px 34px,#06120c' },
  aurora:  { n: 'Aurora', p: 1800, css: 'linear-gradient(170deg,#06102a 20%,#2a6aa0 45%,#6affd8 60%,#b08aff 75%,#06102a 95%)' },
  storm:   { n: 'Storm', p: 2200, css: 'linear-gradient(115deg,#0000 46%,#ffe36a 47% 49%,#0000 50%),linear-gradient(160deg,#2a3040,#0a0c12)' },
  royal:   { n: 'Royal', p: 3500, css: 'repeating-linear-gradient(45deg,#3a1a6a 0 14px,#2a1050 14px 28px),linear-gradient(#f2c84b,#f2c84b)' },
  champion:{ n: 'Champion', p: 3000, css: 'linear-gradient(120deg,#2a1a00,#f2c84b 30%,#2a1a00 31%,#2a1a00 60%,#f2c84b 61%,#2a1a00 90%)' } };
const EMBLEMS = { star: { n: 'Star', p: 0, e: '⭐' }, ghost: { n: 'Ghost', p: 450, e: '👻' }, rocket: { n: 'Rocket', p: 500, e: '🚀' }, alien: { n: 'Alien', p: 650, e: '👽' }, gem: { n: 'Gem', p: 900, e: '💎' }, ninja: { n: 'Ninja', p: 1100, e: '🥷' }, robot: { n: 'Robot', p: 1300, e: '🤖' }, skull: { n: 'Skull', p: 150, e: '💀' }, wolf: { n: 'Wolf', p: 250, e: '🐺' }, eagle: { n: 'Eagle', p: 250, e: '🦅' }, snake: { n: 'Viper', p: 300, e: '🐍' },
  bolt: { n: 'Lightning', p: 300, e: '⚡' }, fire: { n: 'Fire', p: 400, e: '🔥' }, target: { n: 'Bullseye', p: 400, e: '🎯' }, shield: { n: 'Shield', p: 500, e: '🛡️' }, scorpion: { n: 'Scorpion', p: 600, e: '🦂' },
  joker: { n: 'Joker', p: 800, e: '🃏' }, nuke: { n: 'Hazard', p: 1000, e: '☢️' }, dragon: { n: 'Dragon', p: 1500, e: '🐉' }, gem: { n: 'Gem', p: 2000, e: '💎' }, crown: { n: 'Crown', p: 3000, e: '👑' } };
if (!Array.isArray(WALLET.banners)) WALLET.banners = []; if (!Array.isArray(WALLET.emblems)) WALLET.emblems = [];
const IDN = Object.assign({ bn: 'basic', em: 'star' }, store.get('ident', {}));
if (!BANNERS[IDN.bn]) IDN.bn = 'basic'; if (!EMBLEMS[IDN.em]) IDN.em = 'star';
const ownsBanner = k => BANNERS[k] && (BANNERS[k].p === 0 || WALLET.banners.includes(k)), ownsEmblem = k => EMBLEMS[k] && (EMBLEMS[k].p === 0 || WALLET.emblems.includes(k));
function hashPick(str, obj) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) | 0; const k = Object.keys(obj); return k[Math.abs(h) % k.length]; }
function cardEl(name, bn, em, sub, cls = '') {
  const d = document.createElement('div'); d.className = 'ccard ' + cls; d.style.background = (BANNERS[bn] || BANNERS.basic).css;
  d.innerHTML = '<span class="cem"></span><div class="cnm"><small></small><b></b></div>';
  d.querySelector('.cem').textContent = (EMBLEMS[em] || EMBLEMS.star).e; d.querySelector('small').textContent = sub || ''; d.querySelector('b').textContent = name; return d;
}const FRIENDS = (Array.isArray(store.get('friends', [])) ? store.get('friends', []) : []).filter(x => typeof x === 'string').slice(0, 30);
// ---- ranked: rank points (RP) go up when you win a ranked match and down when you lose ----
// 8 rank tiers, each split into divisions I-III (Champion is one top rank): 22 ranks in all
const RANK_TIERS = [{ n: 'Bronze', i: '🥉', min: 0, c: '#c8844a' }, { n: 'Silver', i: '🥈', min: 300, c: '#c8ccd4' }, { n: 'Gold', i: '🥇', min: 700, c: '#f2c84b' }, { n: 'Platinum', i: '💠', min: 1200, c: '#5fe3d0' },
  { n: 'Diamond', i: '💎', min: 1800, c: '#8ab8ff' }, { n: 'Crimson', i: '🔥', min: 2500, c: '#ff4a5a' }, { n: 'Iridescent', i: '🌈', min: 3300, c: '#d49bff' }, { n: 'Champion', i: '👑', min: 4200, c: '#ffd24a' }];
const RANKS = []; RANK_TIERS.forEach((t, ti) => { const nx = RANK_TIERS[ti + 1]; if (!nx) { RANKS.push(Object.assign({ t: ti, tier: t.n }, t)); return; } const step = (nx.min - t.min) / 3; ['I', 'II', 'III'].forEach((d, k) => RANKS.push({ n: t.n + ' ' + d, tier: t.n, t: ti, i: t.i, c: t.c, min: Math.round(t.min + step * k) })); });
const RANK = Object.assign({ rp: 0, best: 0, w: 0, l: 0 }, store.get('rank', {}));
// one-time reset of everyone's coins and rank (bump ECON to do it again)
const ECON = 1;
if ((+store.get('econ', 0) || 0) < ECON) { WALLET.coins = 0; saveWallet(); Object.assign(RANK, { rp: 0, best: 0, w: 0, l: 0 }); store.set('rank', RANK); store.set('econ', ECON); }
const rankIdx = (rp = RANK.rp) => { let i = 0; RANKS.forEach((r, k) => { if (rp >= r.min) i = k; }); return i; };
const rankBadge = i => RANKS[Math.max(0, Math.min(RANKS.length - 1, i | 0))].i;
// ---- perks (3 slots) and wildcards ----
const PERKS = [
  { id: 'salvager', t: 1, i: '🦅', n: 'Salvager', d: 'Enemies you eliminate drop a supply box. Walk over it to refill your magazine and get a grenade.' },
  { id: 'toughskin', t: 1, i: '💗', n: 'Tough Skin', d: 'Health starts coming back after 4.5 seconds instead of 7, and heals faster.' },
  { id: 'quickdraw', t: 1, i: '⚡', n: 'Quickdraw', d: 'Aim down sights 40% faster.' },
  { id: 'fleetfoot', t: 2, i: '👟', n: 'Fleetfoot', d: 'Move 8% faster and sprint longer.' },
  { id: 'fasthands', t: 2, i: '🔄', n: 'Fast Hands', d: 'Reload 25% faster.' },
  { id: 'steady', t: 2, i: '🎯', n: 'Steady Aim', d: '30% tighter spread when firing from the hip.' },
  { id: 'tracker', t: 3, i: '👁️', n: 'Tracker', d: 'Enemies you hit show on your minimap for 4 seconds.' },
  { id: 'hardline', t: 3, i: '📶', n: 'Hardline', d: 'Kill streaks need 2–3 fewer eliminations (Map Scan at 8, Missile at 27).' },
  { id: 'demo', t: 3, i: '💥', n: 'Demolitions', d: '+1 grenade every life and a bigger blast.' } ];
const WILDCARDS = [
  { id: 'none', i: '—', n: 'None', d: 'No wildcard.' },
  { id: 'hoarder', i: '🎒', n: 'Perk Hoarder', d: 'Equip 2 perks in every perk slot (6 perks).' },
  { id: 'rulebreaker', i: '🔓', n: 'Rule Breaker', d: 'Pick any 3 perks, from any slot.' },
  { id: 'deeppockets', i: '📦', n: 'Deep Pockets', d: '50% bigger magazines on every gun.' },
  { id: 'demoexpert', i: '🧨', n: 'Demo Expert', d: '+2 grenades every life.' } ];
const PK = Object.assign({ wc: 'none', sel: ['salvager', 'fleetfoot', 'tracker'] }, store.get('perks', {}));
if (!WILDCARDS.some(w => w.id === PK.wc)) PK.wc = 'none';
if (!Array.isArray(PK.sel)) PK.sel = ['salvager', 'fleetfoot', 'tracker'];
PK.sel = PK.sel.filter(id => PERKS.some(p => p.id === id));
const perkTier = id => PERKS.find(p => p.id === id).t;
function normalizePerks() {
  if (PK.wc === 'rulebreaker') { PK.sel = PK.sel.slice(-3); return; }
  const max = PK.wc === 'hoarder' ? 2 : 1;
  for (const t of [1, 2, 3]) { let inT = PK.sel.filter(id => perkTier(id) === t); while (inT.length > max) { PK.sel.splice(PK.sel.indexOf(inT[0]), 1); inT.shift(); } if (!inT.length) PK.sel.push(PERKS.find(p => p.t === t).id); }
}
normalizePerks();
const hasPerk = id => PK.sel.includes(id), hasWild = id => PK.wc === id;
const nadesPerLife = () => 2 + (hasPerk('demo') ? 1 : 0) + (hasWild('demoexpert') ? 2 : 0);
// ---- weapon attachments: unlocked by levelling each gun, up to 2 on a gun ----
const ATTS = [
  { id: 'extmag', lvl: 2, i: '🔋', n: 'Extended Mag', d: '+30% magazine size.' },
  { id: 'grip', lvl: 4, i: '✊', n: 'Grip', d: '25% less recoil.' },
  { id: 'laser', lvl: 6, i: '🔴', n: 'Laser', d: '25% tighter hip-fire spread.' },
  { id: 'supp', lvl: 8, i: '🔇', n: 'Suppressor', d: 'No muzzle flash, and bots take longer to react to you.' } ];
const WATT = Object.assign({}, store.get('watt', {}));
const hasAtt = (w, id) => Array.isArray(WATT[w]) && WATT[w].includes(id);
const magOf = k => Math.round(WEAPONS[k].mag * (hasWild('deeppockets') ? 1.5 : 1) * (hasAtt(k, 'extmag') ? 1.3 : 1) * (isForged(k) && WEAPONS[k].mag > 1 ? 1.5 : 1));
function isForged(k) { try { return !!(zmb && P.forged && P.forged[k]); } catch (e) { return false; } }
// ---- daily login reward + daily challenges ----
const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const DAILY = Object.assign({ day: '', streak: 0, claimed: '', ch: [] }, store.get('daily', {}));
if (!Array.isArray(DAILY.ch)) DAILY.ch = [];
const DAILY_COINS = [50, 75, 100, 150, 200, 250, 400];
const CH_XP = [
  { k: 'kills', n: 15, t: 'Get 15 eliminations', xp: 1500 }, { k: 'kills', n: 30, t: 'Get 30 eliminations', xp: 2500 },
  { k: 'heads', n: 5, t: 'Get 5 headshot eliminations', xp: 1500 }, { k: 'wins', n: 1, t: 'Win a Team Battle or Duel', xp: 2000 },
  { k: 'matches', n: 2, t: 'Finish 2 Team Battles or Duels', xp: 1500 }, { k: 'waves', n: 6, t: 'Clear 6 Holdout waves', xp: 1500 },
  { k: 'streak', n: 5, t: 'Get a 5-elimination streak', xp: 1800 }, { k: 'scan', n: 1, t: 'Earn a Map Scan (10 streak)', xp: 3000 } ];
const CH_COIN = [ { k: 'kills', n: 20, t: 'Get 20 eliminations', coins: 250 }, { k: 'wins', n: 2, t: 'Win 2 Team Battles or Duels', coins: 300 }, { k: 'heads', n: 8, t: 'Get 8 headshot eliminations', coins: 300 } ];
function dailyRoll() {
  const today = dayKey();
  if (DAILY.day === today && DAILY.ch.length === 3) return;
  let h = 7; for (const c of today) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pick = (arr, n) => { const a = arr.slice(), out = []; while (out.length < n && a.length) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; out.push(a.splice((h >>> 8) % a.length, 1)[0]); } return out; };
  DAILY.day = today; DAILY.ch = [...pick(CH_XP, 2), ...pick(CH_COIN, 1)].map(c => Object.assign({ p: 0, done: false }, c));
  store.set('daily', DAILY);
}
dailyRoll();
const bpTier = () => Math.min(BP_TIERS, 1 + Math.floor(BP.xp / BP_XP));
const everPremium = () => !!BP.premium || BP.owned.some(k => k.startsWith('premium:'));
function bpOwned(kind, id) { if (kind === 'skin' && SKINS[id] && SKINS[id].ny) return !!C.ny27; if (kind === 'skin' && SKINS[id] && SKINS[id].play) return (C.playT || 0) >= SKINS[id].play; if (kind === 'skin' && SKINS[id] && SKINS[id].pass) { if (BP.owned.includes('skin:' + id)) return true; for (const [t, r] of Object.entries(BP_REWARDS)) if (r[0] === 'skin' && r[1] === id) return bpTier() >= +t; return false; } if (kind === 'skin' && SKINS[id] && SKINS[id].pshop) return WALLET.skins.includes(id); if (kind === 'camo' && CAMOS[id] && CAMOS[id].pshop) return WALLET.camos.includes(id); if (kind === 'skin') return SKINS[id] && SKINS[id].crate ? WALLET.skins.includes(id) : PREMIUM_SKINS.has(id) ? everPremium() : true; if (kind === 'camo' && CAMOS[id] && CAMOS[id].crate) return WALLET.camos.includes(id); if (kind === 'camo' && id === 'none') return true; if (BP.owned.includes(kind + ':' + id)) return true; for (const [t, r] of Object.entries(BP_REWARDS)) if (r[0] === kind && r[1] === id) return bpTier() >= +t; return false; }
function rewardName(r) { return r[0] === 'coins' ? '◎ ' + r[1] + ' coins' : r[0] === 'skin' ? SKINS[r[1]].name + ' skin' : r[0] === 'camo' ? CAMOS[r[1]].name + ' camo' : '“' + r[1] + '” title'; }
let mySkin = SKINS[store.get('skin', 'std')] ? store.get('skin', 'std') : 'std';
let myCamo = CAMOS[store.get('camo', 'none')] ? store.get('camo', 'none') : 'none';
// weapon levels: kills per gun -> level 1..10; each gun remembers its own camo
const WL = Object.assign({}, store.get('wlv', {}));
const WCAMO = Object.assign({}, store.get('wcamo', {}));
// kills needed for each weapon level (level 1..100); the first 10 are unchanged, then each level takes a little longer
const WLV_KILLS = [0, 5, 12, 20, 30, 42, 56, 72, 90, 110];
for (let L = 11; L <= 100; L++) WLV_KILLS.push(WLV_KILLS[L - 2] + 20 + Math.floor((L - 10) * 1.2));
const WLV_MAX = WLV_KILLS.length;
function wLevel(w) { const n = WL[w] || 0; let l = 1; for (let i = 1; i < WLV_MAX; i++) if (n >= WLV_KILLS[i]) l = i + 1; return l; }
function camoOwned(k, w) { const d = CAMOS[k]; if (!d) return false; if (d.kills) return d.kills === 'all' ? masteredAll() : (WL[w] || 0) >= d.kills; return d.lvl ? wLevel(w) >= d.lvl : bpOwned('camo', k); }
// v140: mastery camos: Inferno (100 kills with a gun), Prismatic (250), Singularity (100 kills with every standard gun)
function masteredAll() { return Object.keys(WEAPONS).filter(k => !WEAPONS[k].premium).every(k => (WL[k] || 0) >= 100); }
function camoOf(w) { const k = WCAMO[w] !== undefined ? WCAMO[w] : myCamo; return CAMOS[k] && camoOwned(k, w) ? k : 'none'; }
let myTitle = String(store.get('title', '') || '');
let party = String(store.get('party', '') || '').replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase();
let proom = null, partyPeers = [];
let playerName = String(store.get('name', '') || '').slice(0, 16) || ('Op-' + Math.floor(100 + Math.random() * 900));
let myClan = String(store.get('clan', '') || '').replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase();
let matchCode = (location.hash || '').replace(/[^a-z0-9-]/gi, '').slice(0, 20).toLowerCase();

/* ---------- weapons ---------- */
const WEAPONS = {
  ar:  { name: 'M7 Rifle', cls: 'Assault rifle', mag: 30, rate: 0.1, dmg: 24, head: 2, r0: 25, r1: 60, fall: 0.6, spread: 0.007, move: 0.02, recoil: 0.011, reload: 2.0, zoom: 1.5, mob: 1, snd: 'ar', stats: [0.55, 0.65, 0.65, 0.6] },
  smg: { name: 'K9 SMG', cls: 'Submachine gun', mag: 32, rate: 0.068, dmg: 17, head: 1.8, r0: 12, r1: 35, fall: 0.5, spread: 0.011, move: 0.012, recoil: 0.008, reload: 1.6, zoom: 1.3, mob: 1.06, snd: 'smg', stats: [0.38, 0.95, 0.35, 0.9] },
  sg:  { name: 'H12 Breacher', cls: 'Shotgun', mag: 7, rate: 0.75, dmg: 15, pellets: 8, head: 1.5, r0: 7, r1: 24, fall: 0.15, spread: 0.055, move: 0.01, recoil: 0.04, reload: 2.8, zoom: 1.2, mob: 1, snd: 'sg', stats: [0.9, 0.2, 0.15, 0.6] },
  lmg: { name: 'B60 LMG', cls: 'Light machine gun', mag: 100, rate: 0.07, dmg: 26, head: 1.9, r0: 34, r1: 72, fall: 0.68, spread: 0.008, move: 0.025, recoil: 0.0075, reload: 3.4, zoom: 1.4, mob: 0.92, snd: 'ar', stats: [0.6, 0.85, 0.78, 0.42] },
  dmr: { name: 'R4 Marksman', cls: 'Marksman rifle', mag: 10, rate: 0.3, dmg: 58, head: 2, r0: 45, r1: 90, fall: 0.8, spread: 0.002, move: 0.03, recoil: 0.03, reload: 2.4, zoom: 3, mob: 0.95, snd: 'dmr', stats: [0.8, 0.3, 0.9, 0.4] },
  snp: { name: 'Kestrel .338', cls: 'Sniper rifle', mag: 5, rate: 1.25, dmg: 92, head: 2.5, r0: 80, r1: 140, fall: 0.85, spread: 0.0012, hip: 0.05, move: 0.06, recoil: 0.05, reload: 3.0, zoom: 4, mob: 0.9, snd: 'snp', stats: [1, 0.1, 1, 0.2] },
  pst: { name: 'P9 Sidearm', cls: 'Pistol', mag: 15, rate: 0.15, dmg: 28, head: 2, r0: 15, r1: 40, fall: 0.55, spread: 0.008, move: 0.01, recoil: 0.016, reload: 1.3, zoom: 1.25, mob: 1.1, snd: 'pst', stats: [0.45, 0.5, 0.4, 1] },
  br:  { name: 'MK17 Battle Rifle', cls: 'Battle rifle', mag: 20, rate: 0.16, dmg: 42, head: 2, r0: 35, r1: 78, fall: 0.72, spread: 0.006, move: 0.022, recoil: 0.021, reload: 2.2, zoom: 1.8, mob: 0.95, snd: 'ar', stats: [0.78, 0.4, 0.82, 0.5] },
  xbow: { name: 'Talon Crossbow', cls: 'Crossbow', mag: 1, rate: 0.6, dmg: 105, head: 2, r0: 60, r1: 120, fall: 0.9, spread: 0.002, hip: 0.02, move: 0.02, recoil: 0.035, reload: 1.5, zoom: 2.2, mob: 1, snd: 'dmr', stats: [0.95, 0.15, 0.85, 0.7] },
  rpg: { name: 'M3 Launcher', cls: 'Rocket launcher', mag: 1, rate: 1, dmg: 0, head: 1, r0: 100, r1: 150, fall: 1, spread: 0.004, move: 0.02, recoil: 0.06, reload: 3.2, zoom: 1.4, mob: 0.9, snd: 'snp', rocket: true, stats: [1, 0.05, 0.7, 0.3] },
  pdw: { name: 'Vektor PDW', cls: 'Machine pistol', mag: 40, rate: 0.055, dmg: 14, head: 1.6, r0: 10, r1: 28, fall: 0.45, spread: 0.014, move: 0.01, recoil: 0.006, reload: 1.5, zoom: 1.25, mob: 1.14, snd: 'smg', stats: [0.3, 1.0, 0.28, 0.95] },
  nx3: { name: 'NX-3 Voltline', cls: 'Premium battle rifle', mag: 24, rate: 0.14, dmg: 40, head: 2, r0: 38, r1: 82, fall: 0.74, spread: 0.0055, move: 0.02, recoil: 0.018, reload: 2.1, zoom: 1.8, mob: 0.97, snd: 'ar', stats: [0.8, 0.5, 0.86, 0.56], premium: 3 },
  sc7: { name: 'SC-7 Scythe', cls: 'Premium SMG', mag: 42, rate: 0.058, dmg: 20, head: 1.9, r0: 16, r1: 42, fall: 0.55, spread: 0.009, move: 0.009, recoil: 0.0065, reload: 1.6, zoom: 1.35, mob: 1.12, snd: 'smg', stats: [0.48, 0.96, 0.5, 0.94], premium: 2 },
  ns5: { name: 'NS-5 Nightshade', cls: 'Premium shotgun', mag: 8, rate: 0.62, dmg: 16, pellets: 9, head: 1.55, r0: 8, r1: 26, fall: 0.18, spread: 0.05, move: 0.01, recoil: 0.036, reload: 2.5, zoom: 1.2, mob: 1.03, snd: 'sg', stats: [0.92, 0.26, 0.18, 0.66], premium: 5 },
  kr6: { name: 'KR-6 Krampus', cls: 'Premium light machine gun', mag: 90, rate: 0.066, dmg: 27, head: 1.9, r0: 35, r1: 74, fall: 0.7, spread: 0.0075, move: 0.024, recoil: 0.0072, reload: 3.1, zoom: 1.45, mob: 0.94, snd: 'ar', stats: [0.62, 0.88, 0.8, 0.46], premium: 6 },
  fw7: { name: 'FW-7 Firecracker', cls: 'Premium hand cannon', mag: 7, rate: 0.42, dmg: 74, head: 2.25, r0: 24, r1: 55, fall: 0.62, spread: 0.0038, move: 0.018, recoil: 0.055, reload: 2.2, zoom: 1.35, mob: 1.07, snd: 'snp', stats: [0.98, 0.22, 0.66, 0.72], premium: 7 },
  ic4: { name: 'IC-4 Permafrost', cls: 'Premium marksman rifle', mag: 14, rate: 0.24, dmg: 56, head: 2.1, r0: 44, r1: 92, fall: 0.8, spread: 0.0022, move: 0.026, recoil: 0.024, reload: 2.2, zoom: 2.6, mob: 0.97, snd: 'dmr', stats: [0.82, 0.38, 0.92, 0.5], premium: 4 },
  vx:  { name: 'VX-9 Tempest', cls: 'Premium rifle', mag: 36, rate: 0.085, dmg: 27, head: 2.1, r0: 36, r1: 75, fall: 0.7, spread: 0.006, move: 0.016, recoil: 0.0085, reload: 1.9, zoom: 1.6, mob: 1.03, snd: 'ar', stats: [0.72, 0.74, 0.84, 0.8], premium: 1 },
  rev: { name: 'D50 Hand Cannon', cls: 'Revolver', mag: 6, rate: 0.5, dmg: 72, head: 2.2, r0: 22, r1: 52, fall: 0.6, spread: 0.004, move: 0.02, recoil: 0.06, reload: 2.5, zoom: 1.3, mob: 1.05, snd: 'snp', stats: [0.96, 0.18, 0.62, 0.68] },
};
// optic per weapon: holo/reddot keep the gun up with a centred reticle; scope/sniper magnify and hide the gun
Object.assign(WEAPONS.ar,{optic:'holo',zoom:1.6}); Object.assign(WEAPONS.vx,{optic:'holo'}); Object.assign(WEAPONS.sc7,{optic:'holo'}); Object.assign(WEAPONS.nx3,{optic:'holo'}); Object.assign(WEAPONS.ic4,{optic:'scope',zoom:2.6}); Object.assign(WEAPONS.ns5,{optic:'irons'}); Object.assign(WEAPONS.kr6,{optic:'reddot'}); Object.assign(WEAPONS.fw7,{optic:'irons'}); Object.assign(WEAPONS.smg,{optic:'holo'}); Object.assign(WEAPONS.sg,{optic:'irons'}); Object.assign(WEAPONS.lmg,{optic:'reddot'}); Object.assign(WEAPONS.dmr,{optic:'scope',zoom:3}); Object.assign(WEAPONS.snp,{optic:'sniper',zoom:4.5}); Object.assign(WEAPONS.pst,{optic:'reddot'}); Object.assign(WEAPONS.br,{optic:'holo'}); Object.assign(WEAPONS.pdw,{optic:'reddot'}); Object.assign(WEAPONS.rev,{optic:'irons'});
let loadout = store.get('loadout', 'ar');
if (!WEAPONS[loadout]) loadout = 'ar';
// the VX-9 Tempest is the reward for reaching the last tier with the Premium pass
function weaponOwned(k) { const w = WEAPONS[k]; if (!w || !w.premium) return true; return BP.owned.includes('weapon:' + k) || (!!BP.premium && w.premium === SEASON && bpTier() >= BP_TIERS); }
const PREM_W = Object.keys(WEAPONS).find(k => WEAPONS[k].premium === SEASON) || null;
if (!weaponOwned(loadout)) loadout = 'ar';
let selMap = store.get('map', 'outpost');

/* seeded random so every player sees the same map textures */
let seed = 2024;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- renderer & scene ---------- */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// v125: iPads sometimes drop the 3D view when memory runs low, which used to leave a frozen picture.
// Progress is saved all the time, so just restart the game cleanly (at most twice a minute, so it can never loop).
canvas.addEventListener('webglcontextlost', ev => {
  ev.preventDefault();
  let n = []; try { n = JSON.parse(sessionStorage.getItem('dl-glr') || '[]').filter(t => Date.now() - t < 60000); } catch (e) {}
  if (n.length >= 2) return; n.push(Date.now()); try { sessionStorage.setItem('dl-glr', JSON.stringify(n)); } catch (e) {}
  try { const d = document.createElement('div'); d.textContent = 'Graphics reset · restarting…'; d.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#0b0c0d;color:#efe8d6;font:700 18px sans-serif;letter-spacing:.1em;z-index:99999'; document.body.appendChild(d); } catch (e) {}
  setTimeout(() => location.reload(), 900);
}, false);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc9d6df);
scene.fog = new THREE.Fog(0xd3cbb6, 50, 175);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 900);
camera.rotation.order = 'YXZ';
// 🎆 New Year event: Dec 31 – Jan 2 (Central). ?ny=1 / ?ny=0 to force.
const NY = (() => { try { const q = new URLSearchParams(location.search).get('ny'); if (q) return q === '1'; } catch (e) {} const d = new Date(Date.now() - 6 * 3600e3), m = d.getUTCMonth(), day = d.getUTCDate(); return (m === 11 && day === 31) || (m === 0 && day <= 2); })();
const FW = (() => {
  const MAX = 1800, rp = new Float32Array(MAX * 3), pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), vel = new Float32Array(MAX * 3), base = new Float32Array(MAX * 3), life = new Float32Array(MAX), life0 = new Float32Array(MAX);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -1e5;
  const PAL = [[1, 0.12, 0.22], [1, 0.72, 0.05], [0.15, 0.65, 1], [0.2, 1, 0.3], [0.75, 0.25, 1], [1, 0.4, 0.05], [1, 0.2, 0.75]];
  let pts = null, geo = null, head = 0, next = 0.6, R = 60, H = 40, S = 1, rockets = [], el = null, elT = 0, ctx = null;
  const take = () => { const i = head; head = (head + 1) % MAX; return i; };
  function spawn(x, y, z, vx, vy, vz, c, l) { const i = take(), j = i * 3; rp[j] = x; rp[j + 1] = y; rp[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; base[j] = c[0]; base[j + 1] = c[1]; base[j + 2] = c[2]; life[i] = life0[i] = l; return i; }
  function boom(x, y, z) {
    const c = PAL[Math.random() * PAL.length | 0], c2 = Math.random() < 0.35 ? PAL[Math.random() * PAL.length | 0] : c, n = 60 + (Math.random() * 40 | 0), sp = (9 + Math.random() * 6) * S, ring = Math.random() < 0.25;
    for (let k = 0; k < n; k++) { let u = Math.random() * 2 - 1, a = Math.random() * 6.283; if (ring) u = (Math.random() - 0.5) * 0.12; const r = Math.sqrt(1 - u * u), s = sp * (ring ? 1 : 0.6 + Math.random() * 0.4); spawn(x, y, z, Math.cos(a) * r * s, u * s, Math.sin(a) * r * s, k % 2 ? c : c2, 1.3 + Math.random() * 0.9); }
    pop(0.05 + Math.random() * 0.03);
  }
  function pop(v) { try { if (!ctx) return; if (ctx.state !== 'running') return; const len = 0.35, b = ctx.createBuffer(1, ctx.sampleRate * len | 0, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4); const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = v; s.buffer = b; s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(); } catch (e) {} }
  const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3();
  function launch(cam) { const d = R * (0.8 + Math.random() * 0.5); let x, y, z; if (cam && cam.isPerspectiveCamera) { cam.getWorldDirection(_f); _u.set(0, 1, 0).applyQuaternion(cam.quaternion); _r.crossVectors(_f, _u).normalize(); const vh = 2 * d * Math.tan(cam.fov * Math.PI / 360), vw = vh * (cam.aspect || 1.6), up = vh * (0.08 + Math.random() * 0.3), sd = vw * (Math.random() - 0.5) * 0.8; x = cam.position.x + _f.x * d + _u.x * up + _r.x * sd; y = cam.position.y + _f.y * d + _u.y * up + _r.y * sd; z = cam.position.z + _f.z * d + _u.z * up + _r.z * sd; } else { const a = Math.random() * 6.283; x = Math.cos(a) * d; z = Math.sin(a) * d; y = H; } const t = 0.9 + Math.random() * 0.2, rise = H * 0.6, vy = rise / t, i = spawn(x, y - rise, z, (Math.random() - 0.5) * 2 * S, vy, (Math.random() - 0.5) * 2 * S, [1, 0.85, 0.6], t + 0.3); rockets.push({ i, t, vy }); }
  function target() { const d = new Date(Date.now() - 6 * 3600e3), y = d.getUTCFullYear(), ny = d.getUTCMonth() === 11 ? y + 1 : y; return { ny, ms: Date.UTC(ny, 0, 1) + 6 * 3600e3 - Date.now() }; }
  function label() { if (!el) return; const { ny, ms } = target(); if (ms > 0) { const s = Math.ceil(ms / 1000), d = s / 86400 | 0, h = s % 86400 / 3600 | 0, m = s % 3600 / 60 | 0, ss = s % 60, p = n => String(n).padStart(2, '0'); el.textContent = '🎆 ' + ny + ' in ' + (d ? d + 'd ' : '') + (d || h ? h + 'h ' : '') + p(m) + 'm ' + p(ss) + 's'; el.classList.toggle('nyBig', s <= 60); } else { el.textContent = ms > -600e3 ? '🎉 HAPPY NEW YEAR ' + ny + '! 🎉' : '🎆 Happy New Year ' + ny + '!'; el.classList.toggle('nyBig', ms > -600e3); } }
  function init(scene, o = {}) {
    if (pts) return; R = o.r || R; H = o.h || H; S = o.s || S;
    geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
    const mat = new THREE.PointsMaterial({ size: o.size || 1.2, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, fog: false });
    pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
    try { const st = document.createElement('style'); st.textContent = '#nyPill{position:fixed;left:50%;top:' + (o.top || 'calc(env(safe-area-inset-top,0px) + 6px)') + ';transform:translateX(-50%);z-index:60;pointer-events:none;padding:4px 12px;border-radius:999px;background:rgba(10,10,20,.62);color:#ffe08a;font:700 12px/1.3 system-ui,sans-serif;letter-spacing:.02em;white-space:nowrap;box-shadow:0 0 14px rgba(255,200,80,.35);transition:font-size .3s}#nyPill.nyBig{font-size:20px;padding:8px 18px;top:18%;color:#fff;background:rgba(40,20,60,.7);box-shadow:0 0 30px rgba(255,90,200,.6)}'; document.head.appendChild(st); el = document.createElement('div'); el.id = 'nyPill'; document.body.appendChild(el); label(); addEventListener('pointerdown', () => { try { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); } if (ctx && ctx.state !== 'running') ctx.resume(); } catch (e) {} }, { passive: true }); } catch (e) {}
  }
  function tick(dt, cam) {
    if (!pts) return; dt = Math.min(dt, 0.05);
    if ((elT -= dt) <= 0) { elT = 0.25; label(); }
    const ms = target().ms, fin = ms <= 0 && ms > -600e3 || ms > 0 && ms < 10e3;
    if ((next -= dt) <= 0) { launch(cam); if (fin || Math.random() < 0.2) launch(cam); next = fin ? 0.15 + Math.random() * 0.2 : 0.5 + Math.random() * 1.1; }
    for (let k = rockets.length - 1; k >= 0; k--) { const r = rockets[k]; vel[r.i * 3 + 1] = r.vy / Math.pow(0.35, dt) + 5 * S * dt; if ((r.t -= dt) <= 0) { const j = r.i * 3; boom(rp[j], rp[j + 1], rp[j + 2]); life[r.i] = 0; pos[j + 1] = -1e5; rockets.splice(k, 1); } }
    const g = 5 * S * dt, drag = Math.pow(0.35, dt);
    for (let i = 0; i < MAX; i++) { const j = i * 3; if (life[i] <= 0) { if (pos[j + 1] > -1e4) pos[j + 1] = -1e5; continue; } life[i] -= dt; vel[j] *= drag; vel[j + 1] = vel[j + 1] * drag - g; vel[j + 2] *= drag; rp[j] += vel[j] * dt; rp[j + 1] += vel[j + 1] * dt; rp[j + 2] += vel[j + 2] * dt; const f = life[i] / life0[i]; if (life[i] <= 0 || f < 0.4 && Math.random() < 0.5) { pos[j + 1] = -1e5; continue; } pos[j] = rp[j]; pos[j + 1] = rp[j + 1]; pos[j + 2] = rp[j + 2]; col[j] = base[j]; col[j + 1] = base[j + 1]; col[j + 2] = base[j + 2]; }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  }
  return { init, tick, boom, get live() { let n = 0; for (let i = 0; i < MAX; i++) if (life[i] > 0) n++; return n; } };
})();
try { window.__fw = FW; } catch (e) {}
if (NY) FW.init(scene, { r: 80, h: 50, size: 2.6, s: 1.2, top: 'calc(env(safe-area-inset-top,0px) + 4px)' });
if (NY && !C.ny27) { C.ny27 = true; try { saveC(); } catch (e) {} setTimeout(() => { try { banner('HAPPY NEW YEAR', 'Free Happy 2027 skin · check Loadout', 3.5); } catch (e) {} }, 2500); }
scene.add(camera);
let baseFov = 72, DPR_MAX = 1.5, dpr = 1.5;
function appH() { const vv = window.visualViewport; return Math.round(Math.min(window.innerHeight, vv ? vv.height : window.innerHeight)); }
let lastAppH = 0, lastAppW = 0;
function setAppH() { lastAppH = appH(); lastAppW = window.innerWidth; document.documentElement.style.setProperty('--app-h', lastAppH + 'px'); }
function resize() {
  setAppH();
  const w = window.innerWidth, h = appH();
  renderer.setSize(w, h, false);
  camera.aspect = w / h; baseFov = S.fov + (w < h ? 12 : 0);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(resize, 100); });
['scroll', 'touchend'].forEach(ev => document.getElementById('menu').addEventListener(ev, () => setTimeout(() => { if (appH() !== lastAppH) resize(); }, 120), { passive: true }));
setAppH();

const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x8a7458, 0.85);
scene.add(hemi);
scene.add(new THREE.AmbientLight(0xffffff, 0.12));
const sun = new THREE.DirectionalLight(0xfff0d6, 2.1);
sun.position.set(30, 55, 22); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 1, far: 260 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);

let perfLvl = 0; // 60 FPS guard: 0 = full quality, 1 = smaller shadow map, 2 = no shadows
const fogMul = () => S.quality === 'ultra' ? 1.35 : 1;
const lowQ = () => S.quality === 'low' || S.quality === 'smooth'; // v128: Smooth = lightest mode for iPads
function applyQuality() {
  const q = S.quality;
  DPR_MAX = Math.min(window.devicePixelRatio || 1, q === 'ultra' ? 2.5 : q === 'high' ? 2 : q === 'medium' ? 1.5 : q === 'smooth' ? 0.8 : 1);
  dpr = DPR_MAX; renderer.setPixelRatio(dpr); perfLvl = 0;
  applyShadows();
  if (curMap && MAPS[curMap]) scene.fog.far = MAPS[curMap].fogF * fogMul();
  resize();
}
function applyShadows() {
  const q = S.quality, sh = !lowQ() && perfLvl < 2;
  let size = q === 'ultra' ? 4096 : q === 'high' ? 2048 : 1024; if (perfLvl >= 1) size = Math.max(512, size / 2);
  sun.shadow.radius = q === 'ultra' ? 3 : 1;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (renderer.shadowMap.enabled !== sh) {
    renderer.shadowMap.enabled = sh;
    scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
  }
}

/* ---------- procedural textures ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.encoding = THREE.sRGBEncoding;
  return t;
}
function grain(g, w, h, n, a) {
  for (let i = 0; i < n; i++) { g.fillStyle = (rnd() < 0.5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + (rnd() * a).toFixed(3) + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}
// soft blob drawn with wrap-around so the texture tiles seamlessly
function blob(g, w, h, x, y, r, col) {
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
    const cx = x + ox, cy = y + oy;
    if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}
// Sand: 6 m tile with mottling, wind ripples and grit
const sandTex = canvasTex(512, 512, (g, s) => {
  g.fillStyle = '#bea47a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 220; i++) blob(g, s, s, rnd() * s, rnd() * s, 12 + rnd() * 60, rnd() < 0.5 ? 'rgba(232,212,172,0.2)' : 'rgba(118,92,58,0.16)');
  for (let k = 0; k < 34; k++) {
    const y0 = k * s / 34;
    g.strokeStyle = 'rgba(255,240,210,0.07)'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= s; x += 8) { const y = y0 + Math.sin(x / s * Math.PI * 6 + k) * 4; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.strokeStyle = 'rgba(90,66,40,0.07)'; g.beginPath();
    for (let x = 0; x <= s; x += 8) { const y = y0 + 3 + Math.sin(x / s * Math.PI * 6 + k) * 4; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  }
  for (let i = 0; i < 1600; i++) { g.fillStyle = rnd() < 0.6 ? 'rgba(85,64,40,0.4)' : 'rgba(240,226,196,0.45)'; const r = 0.6 + rnd() * 1.8; g.beginPath(); g.arc(rnd() * s, rnd() * s, r, 0, 7); g.fill(); }
  grain(g, s, s, 22000, 0.08);
});
sandTex.repeat.set(12, 12);
// Concrete: 4 m tile with formwork seams, tie holes, drips, cracks and dusty base
const concTex = canvasTex(512, 512, (g, s) => {
  g.fillStyle = '#a7a193'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 160; i++) blob(g, s, s, rnd() * s, rnd() * s, 10 + rnd() * 50, rnd() < 0.5 ? 'rgba(200,195,180,0.18)' : 'rgba(80,74,62,0.14)');
  grain(g, s, s, 18000, 0.1);
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, s / 2 - 1, s, 2); g.fillRect(s / 2 - 1, 0, 2, s);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, s / 2 + 1, s, 1); g.fillRect(s / 2 + 1, 0, 1, s);
  for (let y = 64; y < s; y += 128) for (let x = 64; x < s; x += 128) {
    g.fillStyle = 'rgba(30,26,22,0.6)'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
    const st = g.createLinearGradient(0, y, 0, y + 50); st.addColorStop(0, 'rgba(110,70,40,0.25)'); st.addColorStop(1, 'rgba(110,70,40,0)'); g.fillStyle = st; g.fillRect(x - 2, y, 4, 50);
  }
  for (let i = 0; i < 40; i++) { const x = rnd() * s, l = 30 + rnd() * 200, st = g.createLinearGradient(0, 0, 0, l); st.addColorStop(0, 'rgba(50,44,36,0.16)'); st.addColorStop(1, 'rgba(50,44,36,0)'); g.fillStyle = st; g.fillRect(x, 0, 2 + rnd() * 5, l); }
  g.strokeStyle = 'rgba(40,36,30,0.35)'; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) { let x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 30; y += rnd() * 22; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 1400; i++) { const x = rnd() * s, y = rnd() * s, r = 0.4 + rnd() * rnd() * 1.1; g.fillStyle = `rgba(55,50,42,${(0.12 + rnd() * 0.18).toFixed(2)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,250,235,0.08)'; g.beginPath(); g.arc(x + r * 0.5, y + r * 0.5, r * 0.6, 0, 7); g.fill(); } // air pores
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '150,140,125' : '95,88,78'},0.35)`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2.5, 1 + rnd() * 2); } // aggregate
  const dirt = g.createLinearGradient(0, s * 0.78, 0, s); dirt.addColorStop(0, 'rgba(160,128,84,0)'); dirt.addColorStop(1, 'rgba(160,128,84,0.45)'); g.fillStyle = dirt; g.fillRect(0, s * 0.78, s, s * 0.22);
});
// Shipping containers: corrugated steel, rust and stencils (one tile per 6.1 m side)
function containerTex(base, code) {
  return canvasTex(1024, 448, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) { const gr = g.createLinearGradient(x, 0, x + 24, 0); gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0.05)'); g.fillStyle = gr; g.fillRect(x, 0, 24, h); }
    g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(0, 0, w, 24); g.fillRect(0, h - 28, w, 28); g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);
    for (let i = 0; i < 70; i++) blob(g, w, h, rnd() * w, rnd() < 0.6 ? h - rnd() * 90 : rnd() * h, 8 + rnd() * 34, 'rgba(118,58,24,0.32)');
    for (let i = 0; i < 40; i++) { const x = rnd() * w, l = 40 + rnd() * 160, st = g.createLinearGradient(0, 24, 0, 24 + l); st.addColorStop(0, 'rgba(110,52,22,0.35)'); st.addColorStop(1, 'rgba(110,52,22,0)'); g.fillStyle = st; g.fillRect(x, 24, 2 + rnd() * 4, l); }
    g.fillStyle = 'rgba(240,236,224,0.78)'; g.font = '700 54px sans-serif'; g.fillText('DLX', 70, 110);
    g.font = '600 24px monospace'; g.fillText(code, 70, 146); g.font = '600 16px monospace'; g.fillText('MAX GROSS 30,480 KG', 70, 176);
    g.strokeStyle = 'rgba(240,236,224,0.6)'; g.lineWidth = 3; g.strokeRect(w - 210, 60, 140, 80);
    grain(g, w, h, 12000, 0.1);
  });
}
const contTex = [containerTex('#8a3a28', 'DLXU 402871 4'), containerTex('#3f5a3c', 'DLXU 118034 2'), containerTex('#31506e', 'DLXU 776120 9')];
// Sandbags: four staggered rows per 1.1 m wall
const bagTex = canvasTex(256, 176, (g, w, h) => {
  g.fillStyle = '#6f5c3c'; g.fillRect(0, 0, w, h);
  const rh = h / 4;
  for (let r = 0; r < 4; r++) for (let x = (r % 2 ? -32 : 0); x < w; x += 64) {
    const cx = x + 32, cy = r * rh + rh / 2;
    const gr = g.createRadialGradient(cx - 10, cy - 8, 2, cx, cy, 36); gr.addColorStop(0, '#c2a675'); gr.addColorStop(0.7, '#9c8257'); gr.addColorStop(1, '#6d5838');
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, 31, rh / 2 - 1, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,46,26,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 24, cy + 2); g.lineTo(cx + 24, cy + 2); g.stroke();
  }
  for (let i = 0; i < w; i += 2) { g.fillStyle = `rgba(255,236,190,${i % 4 ? 0.05 : 0.09})`; g.fillRect(i, 0, 1, h); } for (let j = 0; j < h; j += 2) { g.fillStyle = `rgba(40,28,14,${j % 4 ? 0.06 : 0.1})`; g.fillRect(0, j, w, 1); } // burlap weave
  for (let i = 0; i < 120; i++) { g.strokeStyle = 'rgba(50,36,18,0.25)'; g.lineWidth = 0.8; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + (rnd() - 0.5) * 8, x + 10 + rnd() * 14, y + (rnd() - 0.5) * 6); g.stroke(); } // creases
  grain(g, w, h, 3000, 0.12);
});
// Wooden supply crate: weathered planks with grain, knots, gaps, nails and worn edges
const crateTex = canvasTex(512, 512, (g, s) => {
  const planks = 6, ph = s / planks;
  for (let k = 0; k < planks; k++) {
    const v = 118 + rnd() * 34 | 0, y0 = k * ph;
    const base = g.createLinearGradient(0, y0, 0, y0 + ph); base.addColorStop(0, `rgb(${v + 8},${(v * 0.74 + 6) | 0},${(v * 0.47) | 0})`); base.addColorStop(1, `rgb(${v - 14},${(v * 0.7 - 10) | 0},${(v * 0.44 - 8) | 0})`);
    g.fillStyle = base; g.fillRect(0, y0, s, ph);
    for (let i = 0; i < 46; i++) { const yy = y0 + 4 + rnd() * (ph - 8), amp = 1 + rnd() * 2.5, fr = 40 + rnd() * 60, ph2 = rnd() * 9; g.strokeStyle = `rgba(${rnd() < 0.7 ? '60,38,18' : '200,160,110'},${(0.08 + rnd() * 0.16).toFixed(2)})`; g.lineWidth = 0.6 + rnd() * 1.2; g.beginPath(); for (let x = 0; x <= s; x += 8) { const y = yy + Math.sin(x / fr + ph2) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    for (let n = 0; n < (rnd() < 0.6 ? 1 : 0); n++) { const kx = 60 + rnd() * (s - 120), ky = y0 + ph * (0.3 + rnd() * 0.4); for (let r = 14; r > 2; r -= 3) { g.strokeStyle = `rgba(55,32,14,${(0.12 + (14 - r) * 0.03).toFixed(2)})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(kx, ky, r * 1.6, r * 0.7, 0, 0, 7); g.stroke(); } g.fillStyle = 'rgba(45,25,10,0.7)'; g.beginPath(); g.ellipse(kx, ky, 4, 2.4, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(20,12,6,0.75)'; g.fillRect(0, y0, s, 3); g.fillStyle = 'rgba(255,220,170,0.12)'; g.fillRect(0, y0 + 3, s, 1);
  }
  // frame and diagonal brace (darker, separate boards with their own grain)
  const board = (draw) => { g.save(); draw(); g.restore(); };
  g.strokeStyle = '#4e3519'; g.lineWidth = 40; g.strokeRect(20, 20, s - 40, s - 40);
  g.strokeStyle = 'rgba(25,14,6,0.6)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2); g.strokeRect(40, 40, s - 80, s - 80);
  g.lineWidth = 30; g.strokeStyle = '#563a1c'; g.beginPath(); g.moveTo(44, s - 44); g.lineTo(s - 44, 44); g.stroke();
  for (let i = 0; i < 90; i++) { const t = rnd(); g.strokeStyle = `rgba(30,18,8,${(0.1 + rnd() * 0.2).toFixed(2)})`; g.lineWidth = 0.8; g.beginPath(); const o = (rnd() - 0.5) * 24; g.moveTo(44 + o * 0.7, s - 44 + o * 0.7); g.lineTo(s - 44 + o * 0.7, 44 + o * 0.7); g.stroke(); }
  for (let i = 0; i < 70; i++) { const side = rnd() * 4 | 0, t = 20 + rnd() * (s - 40), o = 4 + rnd() * 32; g.fillStyle = `rgba(30,18,8,${(0.15 + rnd() * 0.25).toFixed(2)})`; if (side < 2) g.fillRect(t, side ? s - o : o, 30 + rnd() * 80, 1); else g.fillRect(side === 2 ? o : s - o, t, 1, 30 + rnd() * 80); }
  // nails with rust streaks
  [[22, 22], [s - 22, 22], [22, s - 22], [s - 22, s - 22], [s / 2, 22], [s / 2, s - 22], [22, s / 2], [s - 22, s / 2]].forEach(([a, b]) => { const st = g.createLinearGradient(0, b, 0, b + 26); st.addColorStop(0, 'rgba(110,55,20,0.4)'); st.addColorStop(1, 'rgba(110,55,20,0)'); g.fillStyle = st; g.fillRect(a - 2, b, 4, 26); g.fillStyle = '#3a3836'; g.beginPath(); g.arc(a, b, 4.5, 0, 7); g.fill(); g.fillStyle = 'rgba(200,200,190,0.35)'; g.beginPath(); g.arc(a - 1.2, b - 1.2, 1.6, 0, 7); g.fill(); });
  // worn, lighter edges and dirt at the bottom
  g.strokeStyle = 'rgba(220,190,140,0.18)'; g.lineWidth = 3; g.strokeRect(3, 3, s - 6, s - 6);
  const dirt = g.createLinearGradient(0, s * 0.8, 0, s); dirt.addColorStop(0, 'rgba(60,45,25,0)'); dirt.addColorStop(1, 'rgba(60,45,25,0.35)'); g.fillStyle = dirt; g.fillRect(0, s * 0.8, s, s * 0.2);
  g.fillStyle = 'rgba(20,16,12,0.55)'; g.font = '700 40px monospace'; g.textAlign = 'center'; g.fillText('SUPPLY 07', s / 2, s / 2 + 96); g.font = '600 18px monospace'; g.fillText('THIS SIDE UP  ↑', s / 2, s / 2 + 126);
  grain(g, s, s, 9000, 0.08);
});
// Asphalt: 8 m tile with aggregate, oil stains and a faded lane line
const asphaltTex = canvasTex(512, 512, (g, s) => {
  g.fillStyle = '#46484b'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 180; i++) blob(g, s, s, rnd() * s, rnd() * s, 10 + rnd() * 50, rnd() < 0.5 ? 'rgba(120,122,126,0.16)' : 'rgba(20,20,22,0.18)');
  for (let i = 0; i < 3500; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(170,170,165,0.5)' : 'rgba(20,20,20,0.5)'; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 1.5, 1 + rnd() * 1.5); }
  for (let i = 0; i < 6; i++) blob(g, s, s, rnd() * s, rnd() * s, 20 + rnd() * 40, 'rgba(8,8,10,0.35)');
  g.fillStyle = 'rgba(214,170,40,0.7)'; for (let y = 0; y < s; y += 128) g.fillRect(s / 2 - 5, y + 20, 10, 64);
  g.strokeStyle = 'rgba(15,15,15,0.5)'; g.lineWidth = 1;
  for (let i = 0; i < 5; i++) { let x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (rnd() - .5) * 40; y += (rnd() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
  grain(g, s, s, 24000, 0.1);
});
asphaltTex.repeat.set(260 / 8, 260 / 8);
// Snow: soft drifts, blue shadows and sparkle
const snowTex = canvasTex(512, 512, (g, s) => {
  g.fillStyle = '#e8edf3'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 200; i++) blob(g, s, s, rnd() * s, rnd() * s, 14 + rnd() * 60, rnd() < 0.5 ? 'rgba(160,182,210,0.22)' : 'rgba(255,255,255,0.45)');
  for (let k = 0; k < 20; k++) { const y0 = k * s / 20; g.strokeStyle = 'rgba(150,170,200,0.1)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= s; x += 8) { const y = y0 + Math.sin(x / s * Math.PI * 4 + k) * 6; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${(0.5 + rnd() * 0.5).toFixed(2)})`; g.fillRect(rnd() * s, rnd() * s, 1, 1); }
  grain(g, s, s, 8000, 0.04);
});
snowTex.repeat.set(260 / 6, 260 / 6);
// v119: jungle grass, glacier ice, rooftop concrete and lit skyscraper windows
const grassTex = canvasTex(512, 512, (g, s) => {
  g.fillStyle = '#3f5a2a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) blob(g, s, s, rnd() * s, rnd() * s, 10 + rnd() * 50, rnd() < 0.5 ? 'rgba(110,140,60,0.22)' : 'rgba(30,40,18,0.22)');
  for (let i = 0; i < 40; i++) blob(g, s, s, rnd() * s, rnd() * s, 12 + rnd() * 30, 'rgba(92,70,42,0.25)');
  for (let i = 0; i < 9000; i++) { g.strokeStyle = rnd() < 0.5 ? 'rgba(140,180,80,0.35)' : 'rgba(24,36,14,0.35)'; const x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 3, y - 2 - rnd() * 4); g.stroke(); }
  grain(g, s, s, 6000, 0.08);
});
grassTex.repeat.set(260 / 6, 260 / 6);
const iceTex = canvasTex(512, 512, (g, s) => {
  g.fillStyle = '#b9d3e2'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 160; i++) blob(g, s, s, rnd() * s, rnd() * s, 20 + rnd() * 70, rnd() < 0.5 ? 'rgba(235,246,255,0.3)' : 'rgba(90,130,160,0.18)');
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1;
  for (let i = 0; i < 26; i++) { let x = rnd() * s, y = rnd() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (rnd() - .5) * 70; y += (rnd() - .5) * 70; g.lineTo(x, y); } g.stroke(); }
  grain(g, s, s, 5000, 0.05);
});
iceTex.repeat.set(260 / 8, 260 / 8);
const roofTex = canvasTex(512, 512, (g, s) => {
  g.fillStyle = '#55575a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 160; i++) blob(g, s, s, rnd() * s, rnd() * s, 10 + rnd() * 50, rnd() < 0.5 ? 'rgba(130,132,134,0.16)' : 'rgba(25,25,28,0.18)');
  g.strokeStyle = 'rgba(20,20,22,0.55)'; g.lineWidth = 2; for (let k = 0; k <= s; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, s); g.moveTo(0, k); g.lineTo(s, k); g.stroke(); }
  for (let i = 0; i < 8; i++) blob(g, s, s, rnd() * s, rnd() * s, 20 + rnd() * 40, 'rgba(10,10,12,0.3)');
  grain(g, s, s, 20000, 0.1);
});
roofTex.repeat.set(260 / 8, 260 / 8);
const winTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#0c1018'; g.fillRect(0, 0, w, h);
  for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 16) { const r = rnd(); g.fillStyle = r < 0.32 ? `rgba(255,${200 + (rnd() * 40 | 0)},${120 + (rnd() * 60 | 0)},${(0.6 + rnd() * 0.4).toFixed(2)})` : r < 0.4 ? 'rgba(140,200,255,0.7)' : 'rgba(30,38,52,1)'; g.fillRect(x, y, 9, 10); }
});
// Camouflage cloth for each team
function camo(base, cols) {
  return canvasTex(256, 256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    cols.forEach(c => { for (let i = 0; i < 26; i++) { const x = rnd() * s, y = rnd() * s; for (let k = 0; k < 4; k++) { const r = 8 + rnd() * 16; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { g.fillStyle = c; g.beginPath(); g.ellipse(x + ox + (rnd() - .5) * 26, y + oy + (rnd() - .5) * 26, r, r * 0.7, rnd() * 3, 0, 7); g.fill(); } } } });
    grain(g, s, s, 4000, 0.12);
  });
}
const camoTex = { b: camo('#4c5764', ['#38424d', '#5f6b78', '#2c343d']), r: camo('#9a8360', ['#7b6446', '#b39c76', '#5d4a33']) };
// Weapon finishes: anodized gunmetal with machined seams, stippled polymer and parkerized barrels
const metalTex = canvasTex(256, 256, (g, s) => {
  g.fillStyle = '#2c2f33'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) { const y = rnd() * s, x = rnd() * s; g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${(rnd() * 0.05).toFixed(3)})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + rnd() * 80, y); g.stroke(); }
  const seam = (x1, y1, x2, y2) => { g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x1 + 1.5, y1 + 1.5); g.lineTo(x2 + 1.5, y2 + 1.5); g.stroke(); };
  seam(0, 64, s, 64); seam(0, 192, s, 192); seam(96, 64, 96, 192); seam(200, 0, 200, 64);
  [[20, 40], [236, 40], [20, 216], [236, 216], [80, 128]].forEach(([x, y]) => { g.fillStyle = '#16181b'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = '#4d535a'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.strokeStyle = '#121416'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.stroke(); });
  g.font = '700 13px monospace'; g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText('ASHFALL ARMS', 104, 110); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillText('ASHFALL ARMS', 105, 111);
  g.font = '500 10px monospace'; g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillText('SAFE  SEMI  AUTO', 104, 150);
  for (let i = 0; i < 900; i++) { const e = rnd() * 4 | 0, t = rnd() * s, d = rnd() * rnd() * 12; const x = e === 0 ? d : e === 1 ? s - d : t, y = e === 2 ? d : e === 3 ? s - d : t; g.fillStyle = `rgba(175,180,186,${(rnd() * 0.16).toFixed(2)})`; g.fillRect(x, y, 1.5, 1.5); }
  grain(g, s, s, 1500, 0.035);
});
const stipple = base => canvasTex(128, 128, (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 7000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.11)' : 'rgba(255,255,255,0.035)'; g.beginPath(); g.arc(rnd() * s, rnd() * s, 0.35 + rnd() * 0.5, 0, 7); g.fill(); } // fine, subtle texture like real gun polymer
  grain(g, s, s, 600, 0.05);
});
const polyTex = stipple('#24251f'), fdeTex = stipple('#8b7a5a');
const barrelTex = canvasTex(128, 128, (g, s) => {
  g.fillStyle = '#1c1d1e'; g.fillRect(0, 0, s, s); grain(g, s, s, 6000, 0.14);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(120,90,60,${(rnd() * 0.06).toFixed(3)})`; g.fillRect(rnd() * s, rnd() * s, 6 + rnd() * 20, 2); }
});
// Sky: daylight gradient, sun glow, clouds and distant ridgelines
const skyTex = canvasTex(2048, 1024, (g, w, h) => {
  const sk = g.createLinearGradient(0, 0, 0, h);
  sk.addColorStop(0, '#3f78bb'); sk.addColorStop(0.3, '#7fa9d6'); sk.addColorStop(0.46, '#cddce6'); sk.addColorStop(0.5, '#e3d9c4'); sk.addColorStop(0.53, '#cdbb98'); sk.addColorStop(1, '#a8916b');
  g.fillStyle = sk; g.fillRect(0, 0, w, h);
  blob(g, w, h, w * 0.18, h * 0.25, 260, 'rgba(255,248,226,0.55)'); blob(g, w, h, w * 0.18, h * 0.25, 40, 'rgba(255,255,250,1)');
  for (let i = 0; i < 70; i++) { const x = rnd() * w, y = h * (0.14 + rnd() * 0.28); for (let k = 0; k < 6; k++) blob(g, w, h, x + (rnd() - .5) * 120, y + (rnd() - .5) * 20, 30 + rnd() * 50, `rgba(255,255,255,${(0.06 + rnd() * 0.1).toFixed(2)})`); }
  const ridge = (base, amp, col, seedA) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) { const t = x / w * Math.PI * 2; const y = base - amp * (0.5 * Math.sin(t * 3 + seedA) + 0.3 * Math.sin(t * 7 + seedA * 2) + 0.2 * Math.sin(t * 17 + seedA * 3) + 0.6); g.lineTo(x, y); } g.lineTo(w, h); g.fill(); };
  ridge(h * 0.5, 46, 'rgba(150,164,176,0.85)', 1.3); ridge(h * 0.505, 26, 'rgba(160,146,118,0.95)', 4.1);
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false }));
scene.add(sky);
// sky reflections on metal and every other surface
try { scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(skyTex).texture; } catch (e) {}

/* ---------- the outpost ---------- */
let HALF = 70; const MS = 2.0; let builtHalf = 0; // MS spreads every map's outer cover out to fill the bigger arena
const solids = [], boxes = [];
const mapGroup = new THREE.Group(); scene.add(mapGroup);
function boxGeo(w, h, d, su, sv) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / su, uv.getY(k) * dims[f][1] / sv); }
  uv.needsUpdate = true; return g;
}
const std = (map, o) => new THREE.MeshStandardMaterial(Object.assign({ map, bumpMap: map, bumpScale: 0.02, roughness: 0.9, metalness: 0.05, envMapIntensity: 0.35 }, o));
const M = {
  grass: std(grassTex, { color: 0xa8b49a, roughness: 1, bumpScale: 0.05 }),
  ice: std(iceTex, { roughness: 0.25, metalness: 0.1, envMapIntensity: 0.9, bumpScale: 0.01 }),
  roof: std(roofTex, { roughness: 0.95 }),
  stone: std(concTex, { color: 0x9aa58a, bumpScale: 0.06, roughness: 1 }),
  icecube: new THREE.MeshStandardMaterial({ color: 0xbfe6f7, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.82, envMapIntensity: 1.2 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x5c6168, roughness: 0.45, metalness: 0.7, envMapIntensity: 0.6 }),
  tower: new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.6, fog: true }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x2f5a22, roughness: 0.9, envMapIntensity: 0.15 }),
  vine: new THREE.MeshStandardMaterial({ color: 0x3e6a2a, roughness: 1 }),
  sand: std(sandTex, { bumpScale: 0.03, roughness: 1 }),
  asphalt: std(asphaltTex, { roughness: 0.95 }),
  snow: std(snowTex, { roughness: 0.8, bumpScale: 0.04 }),
  conc: std(concTex, { bumpScale: 0.045, roughness: 0.92 }),
  bag: std(bagTex, { bumpScale: 0.07, roughness: 0.97 }),
  crate: std(crateTex, { roughness: 0.85 }),
  cont: contTex.map(t => std(t, { roughness: 0.6, metalness: 0.35, bumpScale: 0.03 })),
  pine: new THREE.MeshStandardMaterial({ color: 0x163020, roughness: 0.95, envMapIntensity: 0.1 }),
  snowcap: new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 0.8, envMapIntensity: 0.4 }),
  bark: new THREE.MeshStandardMaterial({ color: 0x4a3725, roughness: 1, envMapIntensity: 0.2 }),
};
const AO_LIST = []; let aoDirty = false, aoMesh = null;
function addBox(x, z, w, d, h, mat, su, sv, opt = {}) {
  if (!opt.y && h > 0.25 && w < 60 && d < 60) { AO_LIST.push(x, z, w, d); aoDirty = true; }
  const m = new THREE.Mesh(boxGeo(w, h, d, su, sv), mat);
  m.position.set(x, (opt.y || 0) + h / 2, z); m.castShadow = true; m.receiveShadow = true;
  mapGroup.add(m); solids.push(m);
  if (opt.collide !== false) boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
  return m;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), M.sand);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
sandTex.repeat.set(260 / 6, 260 / 6);
const wall = (x, z, w, d, h = 4) => addBox(x, z, w, d, h, M.conc, 4, 4);
const sym = list => list.flatMap(a0 => { const a = [a0[0] * MS, a0[1] * MS, ...a0.slice(2)]; return [a, [-a[0], -a[1], ...a.slice(2)]]; }); // point-symmetric so both teams get the same map
const crate = ([x, z]) => addBox(x, z, 1.4, 1.4, 1.4, M.crate, 1.4, 1.4);
const bags = ([x, z, w, d]) => addBox(x, z, w, d, 1.1, M.bag, 1.6, 1.1);
const cont = ([x, z, w, d, c], h = 2.6) => addBox(x, z, w, d, h, M.cont[c], w > d ? 6.1 : 2.5, 2.6);
const coneGeos = [new THREE.ConeGeometry(1.7, 2.6, 9), new THREE.ConeGeometry(1.3, 2.2, 9), new THREE.ConeGeometry(0.9, 1.8, 9)];
const trunkGeo = new THREE.CylinderGeometry(0.17, 0.24, 1.6, 7);
function tree(x, z) {
  const tg = new THREE.Group(); tg.position.set(x, 0, z); tg.rotation.y = rnd() * 6;
  const add = (geo, mat, y, sc = 1) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.scale.setScalar(sc); m.castShadow = true; m.userData.sharedGeo = true; tg.add(m); solids.push(m); };
  add(trunkGeo, M.bark, 0.8); add(coneGeos[0], M.pine, 2.2); add(coneGeos[1], M.pine, 3.4); add(coneGeos[2], M.pine, 4.5);
  add(coneGeos[1], M.snowcap, 3.75, 0.62); add(coneGeos[2], M.snowcap, 4.85, 0.6);
  mapGroup.add(tg); boxes.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35, h: 6 });
}
const hr = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); }; // same on every device
const MAPS = {
  outpost: { name: 'Outpost', desc: 'Desert compound at midday', col: '#c9a46a', ground: 'sand', fog: 0xd3cbb6, fogN: 50, fogF: 175, sky: 0xffffff, sun: [0xfff0d6, 2.1], sunPos: [30, 55, 22], hemi: [0xd6e6ff, 0x8a7458, 0.85], exp: 1.05,
    build() {
      wall(-3, -5, 4, 0.5, 3.2); wall(3, -5, 4, 0.5, 3.2); wall(-3, 5, 4, 0.5, 3.2); wall(3, 5, 4, 0.5, 3.2);
      wall(-5, 0, 0.5, 10.5, 3.2); wall(5, 0, 0.5, 10.5, 3.2);
      addBox(0, 0, 10.6, 10.6, 0.3, M.conc, 4, 4, { y: 3.2, collide: false });
      addBox(0, -5, 2, 0.5, 0.8, M.conc, 4, 4, { y: 2.4, collide: false }); addBox(0, 5, 2, 0.5, 0.8, M.conc, 4, 4, { y: 2.4, collide: false });
      sym([[-18, -7, 2.5, 6.1, 0], [-18, 7, 2.5, 6.1, 1], [-10, 18, 6.1, 2.5, 1], [-25, 21, 6.1, 2.5, 0], [27, 9, 2.5, 6.1, 2]]).forEach(c => cont(c));
      sym([[0, -12, 4, 0.9], [-10, -3, 0.9, 4], [-8, 24, 3.2, 0.9], [-22, 0, 0.9, 3.2]]).forEach(bags);
      sym([[12, 14, 3, 0.6], [-20, 14, 0.6, 3]]).forEach(([x, z, w, d]) => addBox(x, z, w, d, 1.2, M.conc, 4, 4));
      sym([[3, -2.6], [15, 18], [22, 22], [-4, 15], [29, -28]]).forEach(crate);
    } },
  dockyard: { name: 'Dockyard', desc: 'Container port at dusk', col: '#5b7896', ground: 'asphalt', fog: 0xb7a99e, fogN: 35, fogF: 150, sky: 0xf0c4a8, sun: [0xffb27a, 1.7], sunPos: [-45, 24, -18], hemi: [0xb8c2d8, 0x3d3d42, 0.8], exp: 1.1,
    build() {
      wall(0, -4.5, 12, 0.5, 4.5); wall(0, 4.5, 12, 0.5, 4.5);
      wall(-6, -2.75, 0.5, 3.5, 4.5); wall(-6, 2.75, 0.5, 3.5, 4.5); wall(6, -2.75, 0.5, 3.5, 4.5); wall(6, 2.75, 0.5, 3.5, 4.5);
      addBox(0, 0, 12.6, 9.6, 0.3, M.conc, 4, 4, { y: 4.5, collide: false });
      addBox(-6, 0, 0.5, 2, 1.5, M.conc, 4, 4, { y: 3, collide: false }); addBox(6, 0, 0.5, 2, 1.5, M.conc, 4, 4, { y: 3, collide: false });
      sym([[-16, -7, 2.5, 6.1, 1], [-16, 7, 2.5, 6.1, 0], [-8, -18, 6.1, 2.5, 2], [24, 8, 2.5, 6.1, 1]]).forEach(c => cont(c, 5.2));
      sym([[8, 13, 6.1, 2.5, 0], [-25, -20, 6.1, 2.5, 2], [27, -3, 2.5, 6.1, 0]]).forEach(c => cont(c));
      sym([[3, 9], [-11, 3], [20, -14], [11, -8]]).forEach(crate);
      sym([[0, 16, 4, 0.6], [-22, 14, 0.6, 3]]).forEach(([x, z, w, d]) => addBox(x, z, w, d, 1.2, M.conc, 4, 4));
    } },
  frostline: { name: 'Frostline', desc: 'Snowbound bunker line', col: '#cfe0f0', ground: 'snow', fog: 0xdde4ec, fogN: 30, fogF: 130, sky: 0xdfe8f5, sun: [0xf3f6ff, 1.5], sunPos: [22, 40, -30], hemi: [0xe6eeff, 0xa7b0bc, 1.0], exp: 1.0,
    build() {
      wall(0, -3.5, 9, 0.8, 2.6); wall(0, 3.5, 9, 0.8, 2.6);
      addBox(0, 0, 9.2, 7.8, 0.3, M.conc, 4, 4, { y: 2.6, collide: false });
      sym([[-15, -9, 5, 3.5], [-20, 8, 3.5, 5]]).forEach(([x, z, w, d]) => wall(x, z, w, d, 2.4));
      sym([[-6, -13, 7, 0.9], [24, 12, 0.9, 6], [-26, -1, 0.9, 6], [6, -20, 5, 0.9]]).forEach(bags);
      sym([[-22, -18], [-28, -26], [24, -3], [11, -13], [-12, 9], [27, 16], [-4, -24], [26, -24]]).forEach(([x, z]) => tree(x, z));
      sym([[7, -8], [-18, 1]]).forEach(crate);
    } },
  refinery: { name: 'Refinery', desc: 'Fuel depot at dusk', col: '#b5793e', ground: 'asphalt', fog: 0x7a5236, fogN: 34, fogF: 150, sky: 0xe49a5a, sun: [0xff9a4a, 1.6], sunPos: [-40, 28, 20], hemi: [0xc8a080, 0x332820, 0.8], exp: 1.08,
    build() {
      wall(-4, 0, 0.6, 8, 3.4); wall(4, 0, 0.6, 8, 3.4); wall(0, -4, 8, 0.6, 3.4); wall(0, 4, 8, 0.6, 3.4);
      addBox(0, 0, 8.6, 8.6, 0.3, M.conc, 4, 4, { y: 3.4, collide: false });
      sym([[-18, -6, 2.5, 6.1, 0], [-20, 10, 6.1, 2.5, 1], [26, 6, 2.5, 6.1, 2], [-9, 22, 6.1, 2.5, 0]]).forEach(c => cont(c, 4));
      sym([[10, -14, 0.9, 4], [-14, -14, 4, 0.9], [22, -6, 0.9, 4]]).forEach(bags);
      sym([[0, -16, 10, 0.6], [-24, 0, 0.6, 8]]).forEach(([x, z, w, d]) => addBox(x, z, w, d, 1.3, M.conc, 4, 4));
      sym([[13, 10], [-7, -9], [24, 20], [-26, -22]]).forEach(crate);
    } },
  village: { name: 'Hollow Pines', desc: 'Snowy village at night', col: '#8fb0d8', ground: 'snow', fog: 0x1a2436, fogN: 30, fogF: 150, sky: 0x223048, sun: [0xaec8ff, 0.9], sunPos: [-20, 40, 30], hemi: [0x5a7aa8, 0x202838, 0.8], exp: 1.1, snow: true,
    build() {
      building(0, 0, 14, 10, 4.2, M.bark, M.snowcap); // town hall in the middle
      [[-34, -22, 10, 8], [-38, 8, 9, 10], [-26, 34, 11, 8], [-6, -30, 9, 8], [22, -14, 9, 9], [-14, 18, 8, 8]].forEach(([x, z, w, d]) => { building(x, z, w, d, 3.4, M.bark, M.snowcap); building(-x, -z, w, d, 3.4, M.bark, M.snowcap); });
      sym([[-24, -5], [-8, -24], [14, -28], [-28, 20], [-22, 4], [26, 10], [-12, 26], [30, -8], [-30, -26]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1.5)) tree(x, z); });
      sym([[-10, 4, 0.6, 6], [4, -14, 6, 0.6], [-26, -10, 0.6, 5], [16, 20, 5, 0.6]]).forEach(([x, z, w, d]) => { if (!insideSolid({ x, z }, 1)) addBox(x, z, w, d, 1.1, M.bag, 1.6, 1.1); });
      sym([[-6, -6], [6, -14], [-18, 6], [-14, -20], [10, 12], [-20, 24]]).forEach(([x, z]) => { const g = new THREE.Group(); g.position.set(x, 0, z); DECO.lanterns(g, { light: 0xffc070 }, 0); mapGroup.add(g); });
      sym([[3, 9], [-12, -14], [20, 2]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1)) crate([x, z]); });
    } },
  harbor: { name: 'Greywater', desc: 'Rainy harbor at dawn', col: '#6a7a88', ground: 'asphalt', fog: 0x7a8590, fogN: 28, fogF: 140, sky: 0x8a96a2, sun: [0xd8e0ea, 1.0], sunPos: [30, 45, -20], hemi: [0xb0bcc8, 0x3a3e44, 0.85], exp: 1.05, rain: true,
    build() {
      building(0, 0, 18, 12, 5, M.cont[0], M.cont[2]); // warehouse
      sym([[-14, -6, 2.5, 6.1, 0], [-10, 10, 6.1, 2.5, 1], [-20, -14, 6.1, 2.5, 2], [16, 4, 2.5, 6.1, 1], [-4, -20, 6.1, 2.5, 0], [22, -20, 2.5, 6.1, 2]]).forEach(c => { if (!insideSolid({ x: c[0], z: c[1] }, 2)) cont(c, 5.2); });
      sym([[-26, 0, 6.1, 2.5, 1], [8, 24, 2.5, 6.1, 0], [-16, 26, 6.1, 2.5, 2], [26, 16, 6.1, 2.5, 0]]).forEach(c => { if (!insideSolid({ x: c[0], z: c[1] }, 2)) cont(c); });
      [[-42, -30], [42, 30]].forEach(([x, z]) => { // dock cranes
        for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) addBox(x + ox, z + oz, 0.8, 0.8, 14, M.conc, 4, 4);
        addBox(x, z, 7.6, 7.6, 1, M.cont[1], 6.1, 2.6, { y: 14, collide: false });
        addBox(x, z + (z > 0 ? -10 : 10), 1.2, 22, 0.9, M.cont[1], 6.1, 2.6, { y: 15, collide: false });
      });
      [[-36, 24, 12, 9], [30, -2, 10, 12], [-8, 40, 9, 8]].forEach(([x, z, w, d]) => { const ok = (cx, cz) => !insideSolid({ x: cx, z: cz }, w / 2 + 1); if (ok(x, z) && ok(-x, -z)) { building(x, z, w, d); building(-x, -z, w, d); } });
      sym([[6, -12], [-18, 18], [12, 30]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1)) crate([x, z]); });
    } },
  blacksite: { name: 'Blacksite', desc: 'Desert base at night', col: '#4a5a74', ground: 'sand', fog: 0x10161f, fogN: 26, fogF: 118, sky: 0x1a2436, sun: [0x9fb6d8, 0.7], sunPos: [18, 36, -26], hemi: [0x2a3850, 0x14100c, 0.6], exp: 1.0,
    build() {
      wall(-5, 0, 0.5, 10, 3); wall(5, 0, 0.5, 10, 3); wall(0, -5, 10, 0.5, 3); wall(0, 5, 10, 0.5, 3);
      addBox(0, 0, 10.6, 10.6, 0.3, M.conc, 4, 4, { y: 3, collide: false });
      sym([[-16, -8, 5, 3], [-22, 10, 3, 5]]).forEach(([x, z, w, d]) => wall(x, z, w, d, 2.4));
      sym([[-8, -14, 6, 0.9], [24, 10, 0.9, 6], [-26, -2, 0.9, 5], [8, -22, 5, 0.9]]).forEach(bags);
      sym([[-20, -18, 2.5, 6.1, 1], [26, -6, 6.1, 2.5, 2]]).forEach(c => cont(c));
      sym([[6, -9], [-14, 3], [22, 20]]).forEach(crate);
    } },
  skyline: { name: 'Skyline', desc: 'City rooftops at night', col: '#5a4aa8', ground: 'roof', fog: 0x141826, fogN: 40, fogF: 190, sky: 0x1a1e30, sun: [0xb8c4ff, 0.75], sunPos: [-24, 40, 18], hemi: [0x4a5480, 0x1a1414, 0.75], exp: 1.12,
    build() {
      // the city around the rooftop: lit skyscrapers past the edges
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = HALF + 14 + (i % 3) * 12, w = 14 + (i * 7 % 10), h = 40 + (i * 13 % 50);
        const t = addBox(Math.cos(a) * r, Math.sin(a) * r, w, w, h, M.tower, 8, 16, { collide: false, y: -12 }); t.castShadow = false; }
      building(0, 0, 12, 12, 3.4, M.conc, M.roof); // stairwell block in the middle
      sym([[-10, -6], [-14, 8], [6, 14], [-4, -18], [16, -12]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 2)) { addBox(x, z, 3, 2, 1.6, M.metal, 2, 2); addBox(x + 0.6, z, 1.2, 1.2, 0.5, M.metal, 1, 1, { y: 1.6, collide: false }); } }); // AC units
      sym([[-20, -16], [22, 4]]).forEach(([x, z]) => { // water towers on legs
        for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) addBox(x + ox, z + oz, 0.3, 0.3, 4, M.metal, 1, 1);
        const tk = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 3.2, 14), M.bark); tk.position.set(x, 5.6, z); tk.castShadow = true; mapGroup.add(tk); solids.push(tk);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.2, 14), M.metal); cap.position.set(x, 7.8, z); mapGroup.add(cap); });
      sym([[-8, -26, 8, 0.5], [-26, 0, 0.5, 8], [12, 24, 6, 0.5]]).forEach(([x, z, w, d]) => { if (!insideSolid({ x, z }, 1)) addBox(x, z, w, d, 1.2, M.conc, 4, 4); }); // parapets
      sym([[3, -10], [-16, 2], [10, -22], [-24, 20]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1)) crate([x, z]); });
      sym([[-12, -12], [8, -6], [-22, 12], [18, 18], [-2, 22]]).forEach(([x, z], i) => { if (insideSolid({ x, z }, 1)) return; const g = new THREE.Group(); g.position.set(x, 0, z); DECO.neon(g, { light: 0x3ad8ff }, i); mapGroup.add(g); });
      addBox(0, -HALF + 30, 10, 10, 0.06, M.metal, 2, 2, { collide: false }); addBox(0, HALF - 30, 10, 10, 0.06, M.metal, 2, 2, { collide: false }); // helipads
    } },
  dam: { name: 'Glacier Dam', desc: 'Frozen dam in the mountains', col: '#8ec8e4', ground: 'ice', fog: 0xc6d6e2, fogN: 34, fogF: 160, sky: 0xcfe0ee, sun: [0xf0f6ff, 1.5], sunPos: [26, 42, -24], hemi: [0xdce8f8, 0x8a98a6, 0.95], exp: 1.02, snow: true,
    build() {
      // the dam wall runs across the middle with spillway gaps to push through
      for (const x of [-60, -38, -16, 16, 38, 60]) addBox(x, 0, 14, 3, 3.2, M.conc, 4, 4);
      for (const x of [-49, -27, 0, 27, 49]) { addBox(x, -1.2, 1, 0.6, 3.2, M.metal, 1, 1, { collide: false }); addBox(x, 0, 8, 3, 0.5, M.metal, 2, 2, { y: 3.4, collide: false }); }
      sym([[-14, -8], [14, -9]]).forEach(([x, z]) => building(x, z, 10, 8, 4, M.conc, M.conc)); // turbine houses
      sym([[-6, -14], [-22, -4], [8, -24], [-28, -18], [24, -10]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 2)) { addBox(x, z, 2.4, 2, 1.5, M.icecube, 2, 2); addBox(x + 1.3, z + 0.6, 1.4, 1.4, 0.9, M.icecube, 2, 2); } }); // ice blocks
      sym([[-4, -6, 12, 0.9], [-26, -12, 0.9, 10]]).forEach(([x, z, w, d]) => { if (!insideSolid({ x, z }, 1)) addBox(x, z, w, d, 1.1, M.metal, 2, 2); }); // pipes
      sym([[-18, -26], [26, -22], [-30, -8], [6, -30], [30, 6]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1.5)) tree(x, z); });
      sym([[4, -4], [-12, -20], [20, -16]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1)) crate([x, z]); });
    } },
  temple: { name: 'Jade Temple', desc: 'Jungle ruins in the mist', col: '#4f8a4a', ground: 'grass', fog: 0x6d8466, fogN: 24, fogF: 135, sky: 0x9ab49a, sun: [0xffe6b0, 1.35], sunPos: [-30, 48, 14], hemi: [0xbcd8a8, 0x2e3a20, 0.9], exp: 1.06,
    build() {
      // stepped temple in the middle: climb the first step, fight around the rest
      addBox(0, 0, 16, 16, 1.2, M.stone, 4, 4); addBox(0, 0, 11, 11, 2.6, M.stone, 4, 4); addBox(0, 0, 6, 6, 4.2, M.stone, 4, 4);
      addBox(0, 0, 2.6, 2.6, 1.6, M.stone, 2, 2, { y: 4.2, collide: false });
      sym([[-12, -10], [-16, 6], [-6, -18], [10, -14], [-22, -18], [22, 10]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1.5)) { addBox(x, z, 1.4, 1.4, 4.5, M.stone, 2, 4); if (hr(x, z) < 0.6) addBox(x, z, 1.8, 1.8, 0.5, M.stone, 2, 1, { y: 4.5, collide: false }); } }); // pillars
      sym([[-6, -12, 7, 0.9], [-20, 0, 0.9, 7], [14, -24, 6, 0.9]]).forEach(([x, z, w, d]) => { if (!insideSolid({ x, z }, 1)) addBox(x, z, w, d, 1.4, M.stone, 4, 2); }); // broken walls
      const palmGeo = new THREE.SphereGeometry(1, 9, 7);
      sym([[-9, -24], [-26, -10], [18, -4], [-14, 18], [26, -20], [-28, 22], [4, -28], [28, 26], [-20, -28]]).forEach(([x, z]) => {
        if (insideSolid({ x, z }, 1.5)) return; const g = new THREE.Group(); g.position.set(x, 0, z);
        const tr = new THREE.Mesh(trunkGeo, M.bark); tr.scale.set(1.2, 3.2, 1.2); tr.position.y = 2.6; tr.castShadow = true; g.add(tr);
        for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(palmGeo, M.leaf); const a = k / 7 * Math.PI * 2; l.position.set(Math.cos(a) * 1.4, 5.0, Math.sin(a) * 1.4); l.scale.set(1.8, 0.22, 0.7); l.rotation.set(0, -a, -0.45); l.castShadow = true; g.add(l); }
        mapGroup.add(g); solids.push(tr); boxes.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35, h: 6 }); });
      sym([[-12, -4], [10, 4], [-24, 12]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1.5)) for (let k = 0; k < 4; k++) addBox(x + (hr(x, k) - .5) * 3, z + (hr(z, k + 9) - .5) * 3, 0.9 + hr(k, x), 0.9 + hr(k, z), 0.6 + hr(x + k, z) * 0.5, M.stone, 2, 2); }); // rubble
      sym([[6, -8], [-18, -14], [16, 18]]).forEach(([x, z]) => { if (!insideSolid({ x, z }, 1)) crate([x, z]); });
    } },
};
/* ---------- season decorations ---------- */
const DMAT = {};
const dmat = (col, glow) => DMAT[col + '|' + glow] || (DMAT[col + '|' + glow] = new THREE.MeshStandardMaterial({ color: col, emissive: glow ? col : 0x000000, emissiveIntensity: glow ? 0.55 : 0, roughness: 0.55 }));
const DG = { sph: new THREE.SphereGeometry(1, 12, 9), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 8), cone: new THREE.ConeGeometry(1, 1, 8), oct: new THREE.OctahedronGeometry(1) };
function dpart(g, geo, mat, x, y, z, sx, sy, sz) { const m = new THREE.Mesh(DG[geo], mat); m.position.set(x, y, z); m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); m.castShadow = true; m.userData.sharedGeo = true; g.add(m); return m; }
const DECO = {
  lanterns(g, th, i) { dpart(g, 'cyl', dmat(0x2a2620), 0, 1.3, 0, 0.06, 2.6); dpart(g, 'box', dmat(0x2a2620), 0, 2.62, 0, 0.42, 0.06); dpart(g, 'sph', dmat(th.light, 1), 0, 2.3, 0, 0.3); },
  harvest(g, th, i) { if (i % 3 === 0) { dpart(g, 'box', dmat(0xa07a28), 0, 0.4, 0, 1.3, 0.8, 0.8); dpart(g, 'box', dmat(0xa07a28), 0.2, 1.1, 0, 0.9, 0.6, 0.7); }
    dpart(g, 'sph', dmat(0xd2500a), 0.9, 0.32, 0.6, 0.42, 0.34); dpart(g, 'cyl', dmat(0x3a6a20), 0.9, 0.72, 0.6, 0.05, 0.16); dpart(g, 'sph', dmat(0xc04808), -0.7, 0.26, 0.5, 0.32, 0.27); },
  neon(g, th, i) { const c = i % 2 ? 0xff3ad0 : th.light; dpart(g, 'box', dmat(c, 1), 0, 1.3, 0, 0.12, 2.6, 0.12); dpart(g, 'box', dmat(c, 1), 0, 2.6, 0, 1.2, 0.1, 0.1); dpart(g, 'box', dmat(0x101418), 0, 0.1, 0, 0.5, 0.2, 0.5); },
  crystals(g, th, i) { const m = dmat(th.light, 1); m.transparent = true; m.opacity = 0.8; [[0, 1.2, 0, 0.35, 2.4], [0.5, 0.7, 0.2, 0.25, 1.4], [-0.4, 0.6, -0.3, 0.22, 1.2]].forEach(([x, y, z, r, h], k) => { const c = dpart(g, 'cone', m, x, y, z, r, h, r); c.rotation.z = (k - 1) * 0.3; }); },
  orbs(g, th, i) { dpart(g, 'sph', dmat(th.light, 1), 0, 2.6 + (i % 3) * 0.4, 0, 0.3); dpart(g, 'cyl', dmat(0x1a1626), 0, 0.15, 0, 0.35, 0.3); },
  christmas(g, th, i) {
    if (i % 3 === 0) { // decorated tree with lights, star and presents
      const pine = dmat(0x0a2a12); pine.envMapIntensity = 0.1; pine.roughness = 0.95; dpart(g, 'cyl', dmat(0x4a3220), 0, 0.4, 0, 0.16, 0.8); dpart(g, 'cone', pine, 0, 1.4, 0, 1.3, 1.8); dpart(g, 'cone', pine, 0, 2.4, 0, 1.0, 1.6); dpart(g, 'cone', pine, 0, 3.3, 0, 0.7, 1.3);
      const LC = [0xff3030, 0xffd040, 0x3a8aff, 0x40ff70, 0xff60e0];
      for (let k = 0; k < 14; k++) { const a = k * 2.4, h = 1 + (k / 14) * 2.6, r = 1.15 * (1 - (h - 0.6) / 3.6); dpart(g, 'sph', dmat(LC[k % 5], 1), Math.cos(a) * r, h, Math.sin(a) * r, 0.09); }
      dpart(g, 'oct', dmat(0xffd84a, 1), 0, 4.1, 0, 0.26);
      [[1.1, 0.6, 0xd02a2a], [-1, -0.8, 0x2a6ad0], [0.3, -1.2, 0x2a9a4a]].forEach(([x, z, c]) => { dpart(g, 'box', dmat(c), x, 0.25, z, 0.5); dpart(g, 'box', dmat(0xf2e6c0), x, 0.25, z, 0.52, 0.52, 0.1); dpart(g, 'box', dmat(0xf2e6c0), x, 0.25, z, 0.1, 0.52, 0.52); });
    } else if (i % 3 === 1) { // snowman
      const sn = dmat(0xf4f6fa); dpart(g, 'sph', sn, 0, 0.45, 0, 0.5); dpart(g, 'sph', sn, 0, 1.15, 0, 0.36); dpart(g, 'sph', sn, 0, 1.68, 0, 0.25);
      const n = dpart(g, 'cone', dmat(0xff7a1a), 0, 1.68, 0.3, 0.05, 0.25, 0.05); n.rotation.x = Math.PI / 2;
      dpart(g, 'cyl', dmat(0x14141a), 0, 1.98, 0, 0.2, 0.25); dpart(g, 'cyl', dmat(0x14141a), 0, 1.86, 0, 0.3, 0.03); dpart(g, 'box', dmat(0xd02a2a), 0, 1.45, 0, 0.5, 0.08, 0.42);
    } else { // candy cane lamp post
      for (let k = 0; k < 6; k++) dpart(g, 'cyl', dmat(k % 2 ? 0xf2f2f2 : 0xd02a2a), 0, 0.22 + k * 0.42, 0, 0.08, 0.42);
      dpart(g, 'sph', dmat(th.light, 1), 0, 2.75, 0, 0.22);
    }
  },
};
function decorate(th) {
  const fn = DECO[th.deco]; if (!fn) return;
  let sd = 0; for (const ch of String(curMap)) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  let placed = 0;
  for (let k = 0; k < 200 && placed < 34; k++) {
    const x = (r() * 2 - 1) * (HALF - 4), z = (r() * 2 - 1) * (HALF - 4);
    if (insideSolid({ x, z }, 2.2) || Math.hypot(x, z) < 9 || inSpawnZone(x, z)) continue;
    for (const [px, pz] of [[x, z], [-x, -z]]) { const g = new THREE.Group(); g.position.set(px, 0, pz); g.rotation.y = r() * 6.28; fn(g, th, placed); mapGroup.add(g); }
    placed++;
  }
  // a ring of decorations around the edge walls too
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = Math.cos(a) * (HALF - 1.5), z = Math.sin(a) * (HALF - 1.5); if (insideSolid({ x, z }, 1.2) || inSpawnZone(x, z)) continue; const g = new THREE.Group(); g.position.set(x, 0, z); fn(g, th, k + 1); mapGroup.add(g); }
}
// falling snow for winter seasons
let snow = null, precipKind = '';
function setPrecip(kind) { // '' | 'snow' | 'rain'
  if (kind === precipKind) return; precipKind = kind;
  if (snow) { scene.remove(snow); snow.geometry.dispose(); snow.material.dispose(); snow = null; }
  if (!kind) return;
  const N = kind === 'rain' ? 2200 : 1400, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 70; pos[i * 3 + 1] = Math.random() * 30; pos[i * 3 + 2] = (Math.random() - 0.5) * 70; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snow = new THREE.Points(geo, new THREE.PointsMaterial(kind === 'rain' ? { color: 0xb8c8d8, size: 0.07, transparent: true, opacity: 0.6, depthWrite: false } : { color: 0xffffff, size: 0.13, transparent: true, opacity: 0.85, depthWrite: false }));
  snow.userData.speed = kind === 'rain' ? 22 : 1.4; snow.frustumCulled = false; scene.add(snow);
}
function stepSnow(dt) {
  if (!snow) return;
  const a = snow.geometry.attributes.position, v = a.array, t = performance.now() / 1000;
  snow.position.set(Math.round(camera.position.x / 10) * 10, 0, Math.round(camera.position.z / 10) * 10);
  for (let i = 0; i < v.length; i += 3) { v[i + 1] -= dt * (snow.userData.speed + (i % 7) * 0.12 * (snow.userData.speed > 5 ? 8 : 1)); if (snow.userData.speed < 5) v[i] += Math.sin(t + i) * dt * 0.3; if (v[i + 1] < 0) v[i + 1] += 30; }
  a.needsUpdate = true;
}
let curMap = null;
function clearMap() {
  if (typeof clearHoles === 'function') clearHoles();
  AO_LIST.length = 0; aoDirty = true; aoMesh = null;
  for (const o of [...mapGroup.children]) { mapGroup.remove(o); o.traverse(c => { if (c.geometry && !c.userData.sharedGeo) c.geometry.dispose(); }); }
  solids.length = 0; boxes.length = 0;
}
const inSpawnZone = (x, z) => Math.abs(x) < 20 && Math.abs(z) > HALF - 16;
function building(cx, cz, w, d, h = 3.4, mat = M.conc, roof = M.conc) {
  const t = 0.4, gap = 2.4;
  const wl = (x, z, ww, dd) => addBox(x, z, ww, dd, h, mat, 4, 4);
  for (const sz of [-1, 1]) { const z = cz + sz * d / 2, seg = (w - gap) / 2; wl(cx - (gap + seg) / 2, z, seg, t); wl(cx + (gap + seg) / 2, z, seg, t); }
  for (const sx of [-1, 1]) { const x = cx + sx * w / 2, seg = (d - gap) / 2; wl(x, cz - (gap + seg) / 2, t, seg); wl(x, cz + (gap + seg) / 2, t, seg); }
  addBox(cx, cz, w + t + 0.6, d + t + 0.6, 0.3, roof, 4, 4, { y: h, collide: false });
  crate([cx + w / 4, cz - d / 4]);
}
function buildMap(id) {
  if (!MAPS[id]) id = 'outpost';
  let bigMap = false; try { bigMap = mode === 'tdm' && !duel && !gg; } catch (e) {}
  HALF = bigMap ? 82.5 : 70; // 5v5 (Team Battle / Ranked) arenas are 165 m across
  if (curMap === id && !zmbAtmo && builtHalf === HALF) return;
  zmbAtmo = false;
  clearMap(); curMap = id; builtHalf = HALF;
  { const sb = HALF + 18; Object.assign(sun.shadow.camera, { left: -sb, right: sb, top: sb, bottom: -sb }); sun.shadow.camera.updateProjectionMatrix(); }
  const m = MAPS[id];
  ground.material = M[THEME.snowGround ? 'snow' : m.ground];
  setPrecip(m.rain ? 'rain' : (m.snow || THEME.snowfall) ? 'snow' : '');
  scene.fog.color.setHex(m.fog); scene.fog.near = m.fogN; scene.fog.far = m.fogF * fogMul(); scene.background.setHex(m.fog);
  sky.material.color.setHex(m.sky);
  sun.color.setHex(m.sun[0]); sun.intensity = m.sun[1]; sun.position.set(m.sunPos[0], m.sunPos[1], m.sunPos[2]);
  hemi.color.setHex(m.hemi[0]); hemi.groundColor.setHex(m.hemi[1]); hemi.intensity = m.hemi[2];
  renderer.toneMappingExposure = m.exp;
  wall(0, -HALF - 0.4, HALF * 2 + 1.6, 0.8); wall(0, HALF + 0.4, HALF * 2 + 1.6, 0.8);
  wall(-HALF - 0.4, 0, 0.8, HALF * 2); wall(HALF + 0.4, 0, 0.8, HALF * 2);
  [[-11, HALF - 14], [11, HALF - 14], [-11, -(HALF - 14)], [11, -(HALF - 14)]].forEach(([x, z]) => wall(x, z, 5, 0.6, 2.2));
  m.build();
  // extra cover for the outer ring of the bigger maps
  // buildings with doorways on all four sides, like a town to fight through
  [[-48, -18, 12, 9], [-44, 22, 10, 12], [26, -40, 12, 9], [52, 6, 9, 13], [-16, 30, 9, 9], [30, 22, 11, 9], [-34, -42, 9, 11], [8, -22, 10, 8]].forEach(([x, z, w, d]) => {
    const free = (cx, cz) => { for (const [ox, oz] of [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) if (insideSolid({ x: cx + ox, z: cz + oz }, 1.2) || inSpawnZone(cx + ox, cz + oz)) return false; return Math.abs(cx) + w / 2 < HALF - 2 && Math.abs(cz) + d / 2 < HALF - 2; };
    if (free(x, z) && free(-x, -z)) { building(x, z, w, d); building(-x, -z, w, d); }
  });
  [[-59, 12, 0], [-52, 40, 1], [-29, 52, 2], [35, 43, 0], [59, -12, 1], [43, -35, 2], [-61, -38, 0], [23, 8, 1], [-41, -5, 2], [0, 44, 1], [-60, -60, 0], [60, 30, 2]].forEach(([x, z, k]) => {
    for (const [px, pz] of [[x, z], [-x, -z]]) {
      if (insideSolid({ x: px, z: pz }, 2.5) || inSpawnZone(px, pz)) continue;
      if (k === 0) { crate([px, pz]); crate([px + 1.5, pz]); addBox(px + 0.7, pz, 1.4, 1.4, 1.4, M.crate, 1.4, 1.4, { y: 1.4, collide: false }); }
      else if (k === 1) bags([px, pz, 4, 0.9]);
      else addBox(px, pz, 0.6, 4, 1.3, M.conc, 4, 4);
    }
  });
  if (HALF > 70) { // fill the extra outer band so the bigger 5v5 maps aren't empty
    const sc = 1.24;
    [[-48, -18, 12, 9], [-44, 22, 10, 12], [26, -40, 12, 9], [52, 6, 9, 13], [-16, 30, 9, 9], [30, 22, 11, 9], [-34, -42, 9, 11], [8, -22, 10, 8], [0, -60, 12, 9], [-62, 0, 9, 12]].forEach(([x0, z0, w, d]) => {
      const x = clamp(x0 * sc, -HALF + 10, HALF - 10), z = clamp(z0 * sc, -HALF + 10, HALF - 10);
      const free = (cx, cz) => { for (const [ox, oz] of [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) if (insideSolid({ x: cx + ox, z: cz + oz }, 1.6) || inSpawnZone(cx + ox, cz + oz)) return false; return Math.abs(cx) < HALF - 6 && Math.abs(cz) < HALF - 6; };
      if (free(x, z) && free(-x, -z)) { building(x, z, w, d); building(-x, -z, w, d); }
    });
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2 + 0.3, rr = 66 + (k % 3) * 5, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4 || insideSolid({ x, z }, 2.5) || inSpawnZone(x, z)) continue;
      const t = k % 4; if (t === 0) { crate([x, z]); crate([x + 1.5, z]); } else if (t === 1) bags([x, z, 4, 0.9]); else if (t === 2) addBox(x, z, 0.6, 4, 1.3, M.conc, 4, 4); else addBox(x, z, 6.1, 2.44, 2.6, M.cont[k % 3], 6.1, 2.6); }
  }
  decorate(THEME);
  try { mergeMapMeshes(); } catch (e) {}
}
// v143: a map is hundreds of separate boxes; merge the plain ones that share a material into one mesh each (same look, far fewer draw calls)
function mergeMapMeshes() {
  const buckets = new Map();
  for (const m of mapGroup.children) {
    if (!m.isMesh || m.children.length || m.userData.keep || m.userData.sharedGeo || !m.geometry || !m.geometry.attributes.uv || !m.geometry.attributes.normal || Array.isArray(m.material) || m.material.transparent) continue;
    const k = m.material.uuid + '|' + (m.castShadow ? 1 : 0) + (m.receiveShadow ? 1 : 0); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(m);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    let n = 0; const geos = list.map(m => { m.updateMatrix(); const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix); n += g.attributes.position.count; return g; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
    for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mm = new THREE.Mesh(geo, list[0].material); mm.castShadow = list[0].castShadow; mm.receiveShadow = list[0].receiveShadow;
    for (const m of list) { mapGroup.remove(m); m.geometry.dispose(); const i = solids.indexOf(m); if (i >= 0) solids.splice(i, 1); }
    mapGroup.add(mm); solids.push(mm);
  }
}

function collide(p, r, feet = 0) {
  for (const b of boxes) {
    if (feet > 0 && b.h <= feet + 0.05) continue; // you're above it (standing on top)
    const cx = Math.max(b.minX, Math.min(p.x, b.maxX)), cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2), push = r - d; p.x += dx / d * push; p.z += dz / d * push; }
      else { const o = [[p.x - b.minX + r, -1, 0], [b.maxX - p.x + r, 1, 0], [p.z - b.minZ + r, 0, -1], [b.maxZ - p.z + r, 0, 1]].sort((a, c) => a[0] - c[0])[0]; p.x += o[1] * o[0]; p.z += o[2] * o[0]; }
    }
  }
}
// highest low object (crate, sandbags, low wall) under you that you can stand on
function floorAt(x, z, feet) { let f = 0; for (const b of boxes) if (b.h <= 1.8 && b.h <= feet + 0.35 && x > b.minX - 0.2 && x < b.maxX + 0.2 && z > b.minZ - 0.2 && z < b.maxZ + 0.2 && b.h > f) f = b.h; return f; }
const onGround = () => P.jvy <= 0 && P.jy <= floorAt(P.pos.x, P.pos.z, P.jy) + 0.02;
function insideSolid(p, m = 0) { for (const b of boxes) if (p.x > b.minX - m && p.x < b.maxX + m && p.z > b.minZ - m && p.z < b.maxZ + m) return true; return false; }
function losBlocked(x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  for (const b of boxes) {
    if (b.h < 1.5) continue;
    let t0 = 0, t1 = 1, ok = true;
    const p = [-dx, dx, -dz, dz], q = [x1 - b.minX, b.maxX - x1, z1 - b.minZ, b.maxZ - z1];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) { ok = false; break; } }
      else { const r = q[i] / p[i]; if (p[i] < 0) { if (r > t1) { ok = false; break; } if (r > t0) t0 = r; } else { if (r < t0) { ok = false; break; } if (r < t1) t1 = r; } }
    }
    if (ok && t0 <= t1) return true;
  }
  return false;
}
function randomOpenPoint() { for (let i = 0; i < 40; i++) { const p = { x: (Math.random() * 2 - 1) * (HALF - 4), z: (Math.random() * 2 - 1) * (HALF - 4) }; if (!insideSolid(p, 0.8)) return p; } return { x: 0, z: 9 }; }
function ffaSpawn() { // free-for-all: the open spot farthest from everyone else
  let best = null, bd = -1;
  for (let i = 0; i < 14; i++) { const p = randomOpenPoint(); let md = 1e9;
    for (const e of T.ents.values()) if (e.alive) md = Math.min(md, Math.hypot(e.rx - p.x, e.rz - p.z));
    if (P.alive) md = Math.min(md, Math.hypot(P.pos.x - p.x, P.pos.z - p.z));
    if (md > bd) { bd = md; best = p; } }
  return best || randomOpenPoint();
}
function spawnPoint(team) {
  if (gg) return ffaSpawn();
  const sz = team === 'b' ? 1 : -1;
  for (let i = 0; i < 40; i++) { const p = { x: (Math.random() * 2 - 1) * 16, z: sz * (HALF - 8.5 + Math.random() * 5) }; if (!insideSolid(p, 0.7)) return p; }
  return { x: 0, z: sz * (HALF - 6) };
}

/* ---------- weapon models (shared by the first-person view and the Loadout tab) ---------- */
const GM = {
  metal: new THREE.MeshStandardMaterial({ map: metalTex, bumpMap: metalTex, bumpScale: 0.0015, roughness: 0.42, metalness: 0.85, envMapIntensity: 1.15 }),
  poly: new THREE.MeshStandardMaterial({ map: polyTex, bumpMap: polyTex, bumpScale: 0.0008, roughness: 0.72, metalness: 0.05, envMapIntensity: 0.6 }),
  fde: new THREE.MeshStandardMaterial({ map: fdeTex, bumpMap: fdeTex, bumpScale: 0.0008, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.6 }),
  barrel: new THREE.MeshStandardMaterial({ map: barrelTex, roughness: 0.48, metalness: 0.8, envMapIntensity: 1 }),
  shell: new THREE.MeshStandardMaterial({ color: 0x8a1f17, roughness: 0.6 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08d42, roughness: 0.35, metalness: 0.9 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x0a1820, roughness: 0.05, metalness: 0.9 }),
  dot: new THREE.MeshBasicMaterial({ color: 0xff3b2f, toneMapped: false }),
};
const GM_BASE = { metal: GM.metal.metalness, poly: GM.poly.metalness, fde: GM.fde.metalness };
// Camos swap in a real camo-pattern texture. (Tinting alone didn't show: the factory
// textures are near-black, and any colour multiplied by black stays black.)
const GM_ORIG = { metal: GM.metal.map, poly: GM.poly.map, fde: GM.fde.map };
const camoGunCache = {};
// Gun camo textures use exactly the three colors shown on the camo's swatch, in a pattern that suits it
function camoGunTex(k) {
  if (camoGunCache[k]) return camoGunCache[k];
  const d = CAMOS[k], hx = v => '#' + ((v === 0xffffff ? 0x555a5e : v) >>> 0).toString(16).padStart(6, '0');
  const [a, b, c] = d.c.map(hx);
  let sd = 0; for (const ch of k) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const tex = canvasTex(256, 256, (g, s) => {
    const wrap = fn => { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) fn(ox, oy); };
    g.fillStyle = a; g.fillRect(0, 0, s, s);
    const pat = d.pat || 'blob';
    if (pat === 'blob') { // woodland camo: big organic shapes, then smaller ones on top
      [[b, 14, 22, 30], [c, 18, 12, 20]].forEach(([col, n, r0, rv]) => { for (let i = 0; i < n; i++) { const x = r() * s, y = r() * s, parts = 3 + (r() * 4 | 0), pts = []; for (let p = 0; p < parts; p++) pts.push([x + (r() - .5) * 40, y + (r() - .5) * 30, r0 + r() * rv]);
        g.fillStyle = col; wrap((ox, oy) => pts.forEach(([px, py, pr]) => { g.beginPath(); g.ellipse(px + ox, py + oy, pr, pr * (0.55 + r() * 0.4), r() * 3, 0, 7); g.fill(); })); } });
    } else if (pat === 'stripes') { // tiger / zebra: wavy tapered stripes
      g.fillStyle = b; for (let i = 0; i < 11; i++) { const y0 = i * s / 11 + r() * 8, w = 6 + r() * 9; wrap((ox, oy) => { g.beginPath(); g.moveTo(ox - 10, y0 + oy); for (let x = 0; x <= s + 20; x += 16) g.lineTo(x + ox, y0 + oy + Math.sin(x / 30 + i) * 10 + (r() - .5) * 4); for (let x = s + 20; x >= -10; x -= 16) g.lineTo(x + ox, y0 + oy + Math.sin(x / 30 + i) * 10 + w * (0.4 + Math.sin(x / 50 + i * 2) * 0.6)); g.fill(); }); }
      g.globalAlpha = 0.35; g.fillStyle = c; for (let i = 0; i < 30; i++) { g.beginPath(); g.ellipse(r() * s, r() * s, 10 + r() * 20, 4 + r() * 6, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
    } else if (pat === 'pixel') { // digital: blocky pixel clusters
      const px = 8; for (let y = 0; y < s; y += px) for (let x = 0; x < s; x += px) { const n = Math.sin(x * 0.045 + Math.sin(y * 0.03) * 2) + Math.sin(y * 0.05 + x * 0.01) + (r() - .5) * 0.9; if (n > 0.6) { g.fillStyle = b; g.fillRect(x, y, px, px); } else if (n < -0.7) { g.fillStyle = c; g.fillRect(x, y, px, px); } }
    } else if (pat === 'carbon') { // carbon fibre weave
      const t = 16; for (let y = 0; y < s; y += t) for (let x = 0; x < s; x += t) { const h = ((x + y) / t) % 2 === 0, gr = g.createLinearGradient(x, y, h ? x + t : x, h ? y : y + t); gr.addColorStop(0, b); gr.addColorStop(0.5, c); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(x + 1, y + 1, t - 2, t - 2); }
    } else if (pat === 'stars') { // galaxy / aurora: nebula clouds and stars
      g.fillStyle = b; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 14; i++) { const x = r() * s, y = r() * s, rad = 30 + r() * 50; wrap((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, i % 2 ? a : c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.globalAlpha = 0.7; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); }); }
      g.globalAlpha = 1; g.fillStyle = '#ffffff'; for (let i = 0; i < 160; i++) { const sz = r() < 0.9 ? 1 : 2; g.fillRect(r() * s, r() * s, sz, sz); }
    } else if (pat === 'cracks') { // lava / dragon: dark crust with glowing veins
      g.fillStyle = b; g.fillRect(0, 0, s, s);
      g.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = r() * s, y = r() * s; const pts = [[x, y]]; for (let k2 = 0; k2 < 6; k2++) { x += (r() - .5) * 50; y += (r() - .5) * 50; pts.push([x, y]); }
        [[a, 5], [c, 2]].forEach(([col, w]) => { g.strokeStyle = col; g.lineWidth = w; wrap((ox, oy) => { g.beginPath(); pts.forEach(([px, py], j) => j ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)); g.stroke(); }); }); }
    } else if (pat === 'facets') { // gold / diamond: faceted triangles
      const t = 32; for (let y = 0; y < s; y += t) for (let x = 0; x < s; x += t) [[0, 0, t, 0, 0, t], [t, 0, t, t, 0, t]].forEach(tri => { const v = r(); g.fillStyle = v < 0.4 ? a : v < 0.75 ? b : c; g.beginPath(); g.moveTo(x + tri[0], y + tri[1]); g.lineTo(x + tri[2], y + tri[3]); g.lineTo(x + tri[4], y + tri[5]); g.fill(); });
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; for (let i = 0; i <= s; i += t) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.moveTo(0, i); g.lineTo(s, i); g.moveTo(i, 0); g.lineTo(i - s, s); g.moveTo(i + s, 0); g.lineTo(i, s); g.stroke(); }
    }
    grain(g, s, s, 2500, 0.08);
  });
  return (camoGunCache[k] = tex);
}
function applyCamo(force) {
  const k = force || (isForged(P.w) ? 'prismatic' : camoOf(P.w)), c = CAMOS[k];
  const mats = [GM.poly, GM.fde, GM.metal];
  if (k === 'none') {
    GM.poly.map = GM_ORIG.poly; GM.fde.map = GM_ORIG.fde; GM.metal.map = GM_ORIG.metal;
    mats.forEach(m => m.color.setHex(0xffffff));
    GM.metal.metalness = GM_BASE.metal; GM.poly.metalness = GM_BASE.poly; GM.fde.metalness = GM_BASE.fde;
    GM.metal.roughness = 0.36; GM.poly.roughness = 0.88; GM.fde.roughness = 0.85;
  } else {
    const t = camoGunTex(k);
    mats.forEach(m => { m.map = t; m.color.setHex(0xffffff); });
    GM.metal.metalness = c.metal ? 0.85 : 0.3; GM.poly.metalness = c.metal ? 0.85 : 0; GM.fde.metalness = c.metal ? 0.85 : 0;
    GM.metal.roughness = c.metal ? 0.28 : 0.55; GM.poly.roughness = c.metal ? 0.28 : 0.8; GM.fde.roughness = c.metal ? 0.28 : 0.8;
  }
  { const d = CAMOS[k], an = !!(d && d.anim) && !(!force && bpActive(P.w)); mats.forEach(m => { m.emissiveMap = an ? m.map : null; m.emissive.setHex(an ? 0xffffff : 0x000000); m.emissiveIntensity = an ? 0.45 : 0; }); CAMO_ANIM.k = an ? k : ''; }
  if (!force && bpActive(P.w)) { const d = BP_DEFS[P.w];
    GM.poly.map = GM_ORIG.poly; GM.fde.map = GM_ORIG.fde; GM.metal.map = GM_ORIG.metal;
    GM.poly.color.setHex(d.a).convertSRGBToLinear(); GM.fde.color.setHex(d.a).convertSRGBToLinear(); GM.metal.color.setHex(d.b).convertSRGBToLinear();
    GM.metal.metalness = d.metal ? 0.95 : 0.7; GM.metal.roughness = d.metal ? 0.25 : 0.4; GM.poly.roughness = 0.6; GM.fde.roughness = 0.6; }
  mats.forEach(m => { m.needsUpdate = true; });
}
const CAMO_ANIM = { k: '', t: 0 };
function stepCamoAnim(dt) {
  if (!CAMO_ANIM.k) return; const d = CAMOS[CAMO_ANIM.k]; if (!d) return; CAMO_ANIM.t += dt; const t = CAMO_ANIM.t, tex = GM.metal.map;
  if (tex && d.anim === 'flow') { tex.offset.x = (t * 0.05) % 1; tex.offset.y = (t * 0.02) % 1; }
  if (d.anim === 'hue') [GM.poly, GM.fde, GM.metal].forEach((m, i) => m.color.setHSL((t * 0.08 + i * 0.1) % 1, 0.7, 0.7));
  const pulse = 0.35 + Math.sin(t * 2.2) * 0.15; [GM.poly, GM.fde, GM.metal].forEach(m => { m.emissiveIntensity = pulse; });
}
const HOLO_GLASS = new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.16, depthWrite: false });
const SCM = { copper: new THREE.MeshStandardMaterial({ color: 0xb8673a, roughness: 0.3, metalness: 0.9 }), glow: new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false }) };
const PRM = { violet: new THREE.MeshBasicMaterial({ color: 0x9a6aff, toneMapped: false }), dark: new THREE.MeshStandardMaterial({ color: 0x14102a, roughness: 0.3, metalness: 0.8 }), red: new THREE.MeshStandardMaterial({ color: 0xd02a2a, roughness: 0.4 }), white: new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.4 }), green: new THREE.MeshBasicMaterial({ color: 0x3aff6a, toneMapped: false }), gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.25, metalness: 0.9 }), spark: new THREE.MeshBasicMaterial({ color: 0xffe36a, toneMapped: false }) };
const ICM = { ice: new THREE.MeshBasicMaterial({ color: 0x9ad8ff, toneMapped: false }), frost: new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.25, metalness: 0.4 }), deep: new THREE.MeshStandardMaterial({ color: 0x1a3550, roughness: 0.35, metalness: 0.7 }) };
const NXM = { cyan: new THREE.MeshBasicMaterial({ color: 0x2ee6c8, toneMapped: false }), mag: new THREE.MeshBasicMaterial({ color: 0xff3ad0, toneMapped: false }), dark: new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.3, metalness: 0.8 }) };
const VXM = { gold: new THREE.MeshStandardMaterial({ color: 0xd8aa48, roughness: 0.28, metalness: 0.95 }), glow: new THREE.MeshBasicMaterial({ color: 0x46e6ff, toneMapped: false }) };
const TILE = new Map([[GM.metal, 0.25], [GM.poly, 0.12], [GM.fde, 0.12], [GM.barrel, 0.1]]);
function buildGunParts(key, grp) {
  const prem = key; key = { ns5: 'sg', kr6: 'lmg', fw7: 'rev' }[key] || key;
  const B = (w, h, d, x, y, z, m, rx = 0) => { const t = TILE.get(m) || 0.2; const p = new THREE.Mesh(boxGeo(w, h, d, t, t), m); p.position.set(x, y, z); p.rotation.x = rx; grp.add(p); return p; };
  const Cy = (r, l, x, y, z, m, r2 = r) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, l, 14), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); grp.add(c); return c; };
  const dot = (y, z) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), GM.dot); d.position.set(0, y, z); grp.add(d); };
  const redDot = (y, z) => { B(0.07, 0.06, 0.09, 0, y, z, GM.poly); B(0.074, 0.014, 0.1, 0, y + 0.036, z, GM.metal); dot(y + 0.005, z + 0.05); };
  const rail = (y, z, len) => { B(0.06, 0.022, len, 0, y, z, GM.metal); for (let k = 0; k < Math.floor(len / 0.045); k++) B(0.066, 0.012, 0.022, 0, y + 0.015, z - len / 2 + 0.03 + k * 0.045, GM.barrel); };
  const scope = (y, z, len, r) => { Cy(r, len, 0, y, z, GM.metal); Cy(r * 1.3, 0.07, 0, y, z - len / 2, GM.metal, r); Cy(r * 1.15, 0.06, 0, y, z + len / 2, GM.metal); B(0.03, 0.035, 0.03, 0, y + r + 0.012, z, GM.metal); B(0.035, 0.03, 0.03, r + 0.012, y, z, GM.metal); const l = new THREE.Mesh(new THREE.CircleGeometry(r * 1.2, 16), GM.glass); l.position.set(0, y, z - len / 2 - 0.036); l.rotation.y = Math.PI; grp.add(l); };
  const W = { muzzleZ: -0.85, opticY: 0.14, my: 0.02, hip: [0.17, -0.15, -0.46] };
  // ---- realistic modern-military guns built from side profiles (extruded shapes) ----
  const PF = (pts, th, m, x = 0, bev = 0.004) => {
    const sh = new THREE.Shape(); pts.forEach(([z, y], i) => i ? sh.lineTo(-z, y) : sh.moveTo(-z, y));
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -th / 2);
    const t = TILE.get(m) || 0.2, uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / t * 0.25, uv.getY(k) / t * 0.25);
    const me = new THREE.Mesh(g, m); me.rotation.y = Math.PI / 2; me.position.x = x; grp.add(me); return me;
  };
  const arc = (z0, y0, z1, y1, bend, n = 6) => { const out = []; for (let k = 0; k <= n; k++) { const t = k / n; out.push([z0 + (z1 - z0) * t + Math.sin(t * Math.PI) * bend, y0 + (y1 - y0) * t]); } return out; };
  const dark = GM.barrel;
  const grip = (z, y, m) => PF([[z - 0.03, y], [z + 0.035, y], [z + 0.075, y - 0.15], [z + 0.06, y - 0.165], [z + 0.005, y - 0.16]], 0.05, m);
  const trig = (z, y) => { const tg = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 14, Math.PI), GM.metal); tg.rotation.set(0, Math.PI / 2, Math.PI); tg.position.set(0, y, z); grp.add(tg); B(0.008, 0.035, 0.008, 0, y - 0.012, z + 0.004, GM.metal, 0.3); };
  const holo = (y, z) => { const by = y - 0.05; B(0.06, 0.02, 0.11, 0, by, z, GM.metal); B(0.07, 0.03, 0.1, 0, by + 0.025, z, GM.poly);
    [-1, 1].forEach(sd => B(0.008, 0.075, 0.012, sd * 0.034, y, z - 0.03, GM.poly)); B(0.076, 0.01, 0.014, 0, y + 0.04, z - 0.03, GM.poly);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.003), HOLO_GLASS); gl.position.set(0, y + 0.005, z - 0.03); grp.add(gl); dot(y, z - 0.032); };
  const muzzle = (type, r, z, y) => { if (type === 'brake') { Cy(r * 1.7, 0.07, 0, y, z + 0.035, GM.metal); [-1, 1].forEach(sd => B(0.006, r * 1.4, 0.025, sd * r * 1.75, y, z + 0.03, dark)); }
    else if (type === 'flash') { Cy(r * 1.5, 0.06, 0, y, z + 0.03, GM.metal, r * 1.2); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78; B(0.004, 0.004, 0.04, Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, z + 0.02, dark); } }
    else if (type === 'can') Cy(r * 2.1, 0.16, 0, y, z + 0.08, GM.metal); };
  function rifle(o) {
    const y = o.my, fm = o.furn || GM.poly, bm = o.body || GM.metal;
    // upper receiver with ejection port and forward assist
    PF([[o.rear0, y - 0.035], [o.rear0, y + 0.05], [o.recvF, y + 0.05], [o.recvF, y - 0.035]], 0.07, bm);
    B(0.006, 0.03, 0.08, 0.04, y + 0.01, -0.07, dark); B(0.02, 0.02, 0.03, 0.04, y + 0.025, 0.0, GM.metal);
    B(0.035, 0.02, 0.05, 0, y + 0.06, o.rear0 - 0.03, GM.metal); // charging handle
    // lower receiver + magwell
    PF([[o.rear0 - 0.01, y - 0.035], [o.rear0 - 0.01, y - 0.09], [o.magZ + 0.05, y - 0.095], [o.magZ - 0.05, y - 0.095], [o.recvF + 0.06, y - 0.06], [o.recvF + 0.06, y - 0.035]], 0.064, bm);
    grip(o.rear0 - 0.04, y - 0.08, fm); trig(o.rear0 - 0.075, y - 0.11);
    // magazine
    const mz = o.magZ, mt = y - 0.095;
    if (o.mag === 'curved') { // banana mag that sweeps forward as it goes down
      const L = o.magLen || 0.2, n = 8, back = [], front = [];
      for (let k = 0; k <= n; k++) { const t = k / n, sweep = -0.075 * t * t, yy = mt - L * t; back.push([mz + 0.034 + sweep, yy]); front.push([mz - 0.034 + sweep - 0.004 * t, yy]); }
      PF([...back, ...front.reverse()], 0.044, o.magM || bm);
      B(0.05, 0.014, 0.075, 0, mt - L - 0.004, mz - 0.075, GM.poly); }
    else if (o.mag === 'straight' || o.mag === 'box') { const L = o.magLen || (o.mag === 'box' ? 0.11 : 0.19); PF([[mz - 0.03, mt], [mz + 0.03, mt], [mz + 0.034, mt - L], [mz - 0.034, mt - L]], 0.042, o.magM || bm); B(0.05, 0.015, 0.075, 0, mt - L - 0.005, mz, GM.poly); }
    else if (o.mag === 'drum') { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 22), GM.poly); d.rotation.z = Math.PI / 2; d.position.set(-0.01, mt - 0.07, mz); grp.add(d); Cy(0.02, 0.07, -0.01, mt - 0.07, mz, GM.metal); }
    // stock
    const sr = o.stockEnd;
    if (o.stock === 'fixed') { PF([[o.rear0, y + 0.03], [sr - 0.02, y + 0.035], [sr, y + 0.03], [sr, y - 0.11], [sr - 0.04, y - 0.12], [o.rear0 + 0.12, y - 0.05], [o.rear0, y - 0.04]], 0.055, fm); B(0.06, 0.15, 0.02, 0, y - 0.04, sr + 0.005, GM.poly); }
    else if (o.stock === 'skeleton') { Cy(0.012, sr - o.rear0, 0.022, y + 0.01, (sr + o.rear0) / 2, GM.metal); Cy(0.012, sr - o.rear0, -0.022, y + 0.01, (sr + o.rear0) / 2, GM.metal); PF([[sr - 0.03, y + 0.04], [sr, y + 0.04], [sr, y - 0.09], [sr - 0.03, y - 0.09]], 0.06, fm); }
    else if (o.stock === 'sniper') { PF([[o.rear0, y + 0.0], [o.rear0 + 0.12, y + 0.0], [o.rear0 + 0.16, y + 0.05], [sr, y + 0.05], [sr, y - 0.14], [sr - 0.05, y - 0.15], [o.rear0 + 0.2, y - 0.08], [o.rear0 + 0.12, y - 0.1], [o.rear0 + 0.06, y - 0.06], [o.rear0, y - 0.05]], 0.06, fm); B(0.065, 0.17, 0.025, 0, y - 0.045, sr + 0.006, GM.poly); }
    else if (o.stock === 'brace') { PF([[o.rear0, y + 0.02], [sr, y + 0.02], [sr, y - 0.06], [o.rear0, y - 0.04]], 0.03, fm); }
    // handguard
    const hl = o.recvF - o.hgEnd;
    if (o.hg === 'rail') { PF([[o.recvF, y - 0.04], [o.recvF, y + 0.045], [o.hgEnd, y + 0.045], [o.hgEnd, y - 0.04]], 0.075, o.hgM || bm);
      for (let k = 0; k < Math.floor(hl / 0.07); k++) [-1, 1].forEach(sd => B(0.006, 0.022, 0.035, sd * 0.042, y, o.recvF - 0.05 - k * 0.07, dark));
      rail(y + 0.058, (o.recvF + o.hgEnd) / 2, hl); }
    else if (o.hg === 'tube') { Cy(0.04, hl, 0, y, (o.recvF + o.hgEnd) / 2, o.hgM || bm); for (let k = 0; k < Math.floor(hl / 0.06); k++) [-1, 1].forEach(sd => B(0.006, 0.018, 0.022, sd * 0.041, y, o.recvF - 0.04 - k * 0.06, dark)); }
    // barrel + gas block + muzzle device
    const bz0 = o.hgEnd, bz1 = o.muzzleZ + (o.muzzle === 'can' ? 0.16 : o.muzzle ? 0.06 : 0);
    Cy(o.br || 0.018, bz0 - bz1, 0, y, (bz0 + bz1) / 2, GM.barrel);
    if (o.post !== false) { B(0.03, 0.03, 0.03, 0, y + 0.025, bz0 - 0.02, GM.metal); B(0.008, 0.035, 0.008, 0, y + 0.055, bz0 - 0.02, GM.metal); }
    muzzle(o.muzzle, o.br || 0.018, bz1 - (o.muzzle === 'can' ? 0.16 : 0.06), y);
    if (o.bipod) [-1, 1].forEach(sd => { const l = B(0.012, 0.012, 0.22, sd * 0.03, y - 0.06, o.hgEnd + 0.08, GM.metal); l.rotation.x = 0.06; });
    // sight
    if (o.optic === 'holo') holo(o.opticY, o.opticZ);
    else if (o.optic === 'reddot') redDot(o.opticY, o.opticZ);
    else if (o.optic === 'scope') { scope(o.opticY, o.opticZ, o.scopeLen, o.scopeR); B(0.03, o.opticY - y - 0.05, 0.03, 0, (o.opticY + y + 0.05) / 2, o.opticZ - 0.1, GM.metal); B(0.03, o.opticY - y - 0.05, 0.03, 0, (o.opticY + y + 0.05) / 2, o.opticZ + 0.08, GM.metal); }
    return o;
  }
  const C = (o) => Object.assign(W, { muzzleZ: o.muzzleZ, opticY: o.opticY, my: o.my }, o.hip ? { hip: o.hip } : {});
  if (key === 'smg' || key === 'sc7') {
    const o = rifle({ my: key === 'sc7' ? 0.01 : 0.02, opticY: key === 'sc7' ? 0.135 : 0.11, muzzleZ: key === 'sc7' ? -0.68 : -0.52, rear0: 0.12, recvF: -0.18, hgEnd: -0.36, magZ: -0.05, mag: 'straight', magLen: 0.21, stock: 'skeleton', stockEnd: 0.4, hg: 'tube', br: 0.016, muzzle: key === 'sc7' ? 'can' : 'flash', optic: 'holo', opticZ: 0.02, hip: key === 'sc7' ? [0.16, -0.14, -0.44] : null });
    if (key === 'sc7') { const cu = SCM.copper, glow = SCM.glow; B(0.074, 0.012, 0.3, 0, o.my + 0.052, -0.04, cu); [-1, 1].forEach(sd => B(0.004, 0.012, 0.16, sd * 0.042, o.my - 0.01, -0.27, glow)); Cy(0.036, 0.012, 0, o.my, o.muzzleZ + 0.01, glow); }
    C(o);
  } else if (key === 'ic4') { // Season 4 premium: frosted marksman rifle with glowing ice strips
    const o = rifle({ my: 0.02, opticY: 0.15, muzzleZ: -1.08, rear0: 0.15, recvF: -0.28, hgEnd: -0.68, magZ: -0.07, mag: 'box', magLen: 0.13, stock: 'fixed', stockEnd: 0.52, furn: ICM.frost, hgM: ICM.deep, hg: 'rail', br: 0.019, muzzle: 'brake', optic: 'scope', opticZ: -0.02, scopeLen: 0.3, scopeR: 0.032 });
    [-1, 1].forEach(sd => { B(0.004, 0.012, 0.34, sd * 0.042, o.my - 0.01, -0.44, ICM.ice); B(0.004, 0.01, 0.16, sd * 0.036, o.my + 0.02, 0.04, ICM.ice); });
    B(0.074, 0.01, 0.3, 0, o.my + 0.053, -0.06, ICM.deep); Cy(0.03, 0.012, 0, o.my, o.muzzleZ + 0.02, ICM.ice); B(0.05, 0.012, 0.05, 0, o.my - 0.18, o.magZ - 0.02, ICM.ice);
    C(o);
  } else if (key === 'nx3') { // Season 3 premium: neon battle rifle
    const o = rifle({ my: 0.02, opticY: 0.145, muzzleZ: -0.96, rear0: 0.15, recvF: -0.27, hgEnd: -0.62, magZ: -0.06, mag: 'straight', magLen: 0.16, stock: 'fixed', stockEnd: 0.5, hg: 'rail', br: 0.02, muzzle: 'brake', optic: 'holo', opticZ: -0.12 });
    const cy = NXM.cyan, mg = NXM.mag;
    [-1, 1].forEach(sd => { B(0.004, 0.012, 0.36, sd * 0.042, o.my - 0.01, -0.42, sd > 0 ? cy : mg); B(0.004, 0.01, 0.2, sd * 0.036, o.my + 0.02, 0.02, sd > 0 ? mg : cy); });
    B(0.074, 0.01, 0.4, 0, o.my + 0.053, -0.08, NXM.dark); Cy(0.032, 0.012, 0, o.my, o.muzzleZ + 0.02, cy); B(0.05, 0.012, 0.05, 0, o.my - 0.2, o.magZ - 0.02, mg);
    C(o);
  } else if (key === 'pdw') {
    C(rifle({ my: 0.02, opticY: 0.11, muzzleZ: -0.42, rear0: 0.1, recvF: -0.16, hgEnd: -0.3, magZ: -0.04, mag: 'straight', magLen: 0.24, stock: 'brace', stockEnd: 0.3, hg: 'tube', br: 0.015, muzzle: 'flash', optic: 'reddot', opticZ: 0.0, hip: [0.16, -0.14, -0.44], post: false }));
  } else if (key === 'lmg') {
    C(rifle({ my: 0.01, opticY: 0.175, muzzleZ: -1.15, rear0: 0.16, recvF: -0.3, hgEnd: -0.66, magZ: -0.06, mag: 'drum', stock: 'fixed', stockEnd: 0.56, hg: 'rail', br: 0.024, muzzle: 'flash', bipod: true, optic: 'reddot', opticZ: 0.08, hip: [0.18, -0.17, -0.46] }));
    B(0.02, 0.05, 0.16, 0, 0.1, -0.24, GM.metal); // carry handle
  } else if (key === 'dmr') {
    C(rifle({ my: 0.02, opticY: 0.145, muzzleZ: -1.12, rear0: 0.15, recvF: -0.28, hgEnd: -0.7, magZ: -0.07, mag: 'box', magLen: 0.12, stock: 'fixed', stockEnd: 0.52, furn: GM.fde, hgM: GM.fde, hg: 'rail', br: 0.019, muzzle: 'brake', optic: 'scope', opticZ: -0.02, scopeLen: 0.32, scopeR: 0.034 }));
  } else if (key === 'br') {
    C(rifle({ my: 0.02, opticY: 0.14, muzzleZ: -0.98, rear0: 0.15, recvF: -0.27, hgEnd: -0.64, magZ: -0.06, mag: 'straight', magLen: 0.15, stock: 'fixed', stockEnd: 0.5, furn: GM.fde, hgM: GM.fde, hg: 'rail', br: 0.02, muzzle: 'brake', optic: 'holo', opticZ: 0.03 }));
  } else if (key === 'snp') {
    const y = 0.05;
    Cy(0.036, 0.4, 0, y, 0.0, GM.metal); // round bolt-action receiver
    B(0.01, 0.01, 0.06, 0.045, y, 0.1, GM.metal).rotation.y = 0.9; const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), GM.metal); knob.position.set(0.075, y - 0.01, 0.12); grp.add(knob);
    PF([[0.2, y - 0.03], [-0.46, y - 0.03], [-0.5, y - 0.07], [0.2, y - 0.09]], 0.075, GM.fde); // chassis / forend
    grip(0.17, y - 0.08, GM.poly); trig(0.13, y - 0.11);
    PF([[0.02, y - 0.09], [-0.08, y - 0.09], [-0.075, y - 0.2], [0.015, y - 0.2]], 0.045, GM.metal);
    PF([[0.2, y], [0.32, y], [0.36, y + 0.05], [0.6, y + 0.05], [0.6, y - 0.15], [0.55, y - 0.16], [0.4, y - 0.08], [0.32, y - 0.1], [0.25, y - 0.06], [0.2, y - 0.05]], 0.06, GM.fde); B(0.065, 0.17, 0.025, 0, y - 0.045, 0.61, GM.poly);
    Cy(0.021, 0.56, 0, y, -0.76, GM.barrel, 0.018); for (let k = 0; k < 6; k++) B(0.003, 0.004, 0.3, 0, y + 0.02, -0.66, dark).rotation.z = k * 0.52;
    muzzle('brake', 0.02, -1.06, y);
    scope(0.155, 0, 0.42, 0.038); B(0.03, 0.06, 0.03, 0, 0.11, -0.12, GM.metal); B(0.03, 0.06, 0.03, 0, 0.11, 0.12, GM.metal);
    [-1, 1].forEach(sd => { const l = B(0.012, 0.012, 0.26, sd * 0.03, y - 0.1, -0.36, GM.metal); l.rotation.x = 0.05; });
    Object.assign(W, { muzzleZ: -1.06, opticY: 0.155, my: 0.05 });
  } else if (key === 'sg') {
    const y = 0.035;
    PF([[0.14, y - 0.05], [0.14, y + 0.045], [-0.2, y + 0.045], [-0.2, y - 0.07], [0.0, y - 0.075], [0.08, y - 0.07]], 0.07, GM.metal); B(0.006, 0.04, 0.09, 0.037, y + 0.01, -0.04, dark);
    grip(0.11, y - 0.06, GM.poly); trig(0.07, y - 0.09);
    PF([[0.14, y + 0.03], [0.48, y + 0.0], [0.5, y - 0.0], [0.5, y - 0.13], [0.46, y - 0.14], [0.26, y - 0.08], [0.14, y - 0.05]], 0.06, GM.fde); B(0.062, 0.15, 0.022, 0, y - 0.065, 0.51, GM.poly);
    Cy(0.022, 0.62, 0, y, -0.5, GM.barrel); Cy(0.02, 0.5, 0, y - 0.05, -0.45, GM.metal); Cy(0.023, 0.02, 0, y - 0.05, -0.7, GM.metal);
    PF([[-0.3, y - 0.03], [-0.56, y - 0.03], [-0.57, y - 0.09], [-0.29, y - 0.09]], 0.07, GM.fde, 0, 0.008); for (let k = 0; k < 6; k++) B(0.074, 0.006, 0.01, 0, y - 0.06, -0.32 - k * 0.04, dark);
    for (let k = 0; k < 4; k++) { Cy(0.011, 0.06, 0.044, y, -0.06 + k * 0.03, GM.shell); Cy(0.0115, 0.015, 0.044, y, -0.06 + k * 0.03 + 0.035, GM.brass); }
    B(0.012, 0.014, 0.012, 0, 0.065, -0.78, GM.brass); B(0.04, 0.02, 0.02, 0, 0.065, 0.06, GM.metal);
    Object.assign(W, { muzzleZ: -0.8, opticY: 0.075, my: 0.035 });
  } else if (key === 'pst') {
    const y = 0.035;
    PF([[0.04, y - 0.025], [0.04, y + 0.03], [0.0, y + 0.038], [-0.255, y + 0.038], [-0.265, y + 0.025], [-0.265, y - 0.025]], 0.058, GM.metal); // slide
    for (let k = 0; k < 6; k++) B(0.062, 0.035, 0.005, 0, y + 0.005, 0.02 - k * 0.011, dark);
    PF([[0.03, y - 0.025], [-0.24, y - 0.025], [-0.24, y - 0.05], [-0.06, y - 0.055], [0.01, y - 0.05]], 0.052, GM.poly); // frame
    PF([[0.035, y - 0.04], [-0.03, y - 0.05], [0.0, y - 0.2], [0.065, y - 0.2], [0.075, y - 0.05]], 0.054, GM.poly); trig(-0.04, y - 0.07);
    Cy(0.011, 0.02, 0, y + 0.0, -0.27, GM.barrel);
    B(0.035, 0.03, 0.04, 0, 0.055, -0.05, GM.metal); B(0.04, 0.008, 0.045, 0, 0.073, -0.05, GM.metal); dot(0.072, -0.07);
    Object.assign(W, { muzzleZ: -0.28, opticY: 0.072, my: 0.035, hip: [0.13, -0.13, -0.38] });
  } else if (key === 'rev') {
    const y = 0.03;
    PF([[0.05, y + 0.04], [-0.08, y + 0.04], [-0.08, y - 0.05], [0.02, y - 0.05], [0.06, y - 0.02]], 0.05, GM.metal); // frame
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.08, 6), GM.metal); cyl.rotation.x = Math.PI / 2; cyl.position.set(0, y - 0.005, -0.02); grp.add(cyl);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; B(0.012, 0.012, 0.082, Math.cos(a) * 0.046, y - 0.005 + Math.sin(a) * 0.046, -0.02, dark); }
    Cy(0.019, 0.29, 0, y + 0.02, -0.225, GM.barrel); PF([[-0.08, y + 0.04], [-0.37, y + 0.04], [-0.37, y + 0.005], [-0.08, y + 0.0]], 0.03, GM.metal);
    PF([[0.05, y - 0.03], [0.02, y - 0.05], [0.07, y - 0.19], [0.13, y - 0.17], [0.09, y - 0.03]], 0.052, GM.fde); trig(0.02, y - 0.065);
    B(0.014, 0.03, 0.02, 0, 0.085, -0.355, GM.metal); B(0.03, 0.025, 0.02, 0, 0.085, 0.04, GM.metal); B(0.01, 0.03, 0.02, 0, y + 0.05, 0.06, GM.metal).rotation.x = -0.6;
    Object.assign(W, { muzzleZ: -0.37, opticY: 0.085, my: 0.03, hip: [0.14, -0.13, -0.4] });
  } else if (key === 'rpg') { // v131: shoulder-fired launcher
    const y = 0.06;
    Cy(0.05, 0.95, 0, y, -0.15, GM.fde); Cy(0.058, 0.07, 0, y, -0.62, GM.metal); Cy(0.06, 0.06, 0, y, 0.34, GM.metal, 0.05);
    grip(0.02, y - 0.05, GM.poly); trig(-0.02, y - 0.08); PF([[-0.2, y - 0.05], [-0.26, y - 0.05], [-0.25, y - 0.17], [-0.2, y - 0.17]], 0.04, GM.poly);
    const war = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 12), GM.fde); war.rotation.x = -Math.PI / 2; war.position.set(0, y, -0.73); grp.add(war);
    B(0.03, 0.06, 0.08, 0.05, y + 0.06, -0.1, GM.metal); B(0.012, 0.03, 0.012, 0, y + 0.07, -0.42, GM.metal);
    Object.assign(W, { muzzleZ: -0.68, opticY: 0.13, my: y, hip: [0.2, -0.14, -0.42] });
  } else if (key === 'xbow') { // v131: crossbow
    const y = 0.03;
    PF([[0.45, y - 0.02], [0.45, y + 0.02], [-0.42, y + 0.025], [-0.45, y - 0.01], [-0.3, y - 0.04], [0.1, y - 0.04], [0.2, y - 0.1], [0.45, y - 0.1]], 0.05, GM.poly);
    grip(0.06, y - 0.03, GM.poly); trig(0.02, y - 0.07);
    for (const sd of [-1, 1]) { const limb = B(0.32, 0.02, 0.03, sd * 0.17, y + 0.01, -0.4, GM.metal); limb.rotation.y = sd * 0.25; }
    const str = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.004, 0.004), GM.metal); str.position.set(0, y + 0.015, -0.2); grp.add(str);
    Cy(0.006, 0.5, 0, y + 0.035, -0.3, GM.brass); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 8), GM.metal); tip.rotation.x = -Math.PI / 2; tip.position.set(0, y + 0.035, -0.57); grp.add(tip);
    scope(0.1, -0.02, 0.26, 0.026); B(0.025, 0.04, 0.025, 0, 0.07, -0.02, GM.metal);
    Object.assign(W, { muzzleZ: -0.56, opticY: 0.1, my: y + 0.035 });
  } else if (key === 'vx') {
    const o = rifle({ my: 0.01, opticY: 0.172, muzzleZ: -0.97, rear0: 0.16, recvF: -0.28, hgEnd: -0.62, magZ: -0.07, mag: 'curved', magLen: 0.2, stock: 'fixed', stockEnd: 0.56, hg: 'rail', br: 0.02, muzzle: 'brake', optic: 'holo', opticZ: 0.02 });
    const gold = VXM.gold, glow = VXM.glow;
    B(0.074, 0.012, 0.42, 0, o.my + 0.053, -0.05, gold); [-1, 1].forEach(sd => { B(0.004, 0.014, 0.3, sd * 0.04, o.my - 0.012, -0.44, glow); B(0.004, 0.012, 0.2, sd * 0.034, o.my + 0.01, 0.0, glow); });
    Cy(0.034, 0.012, 0, o.my, o.muzzleZ + 0.02, glow); B(0.058, 0.012, 0.05, 0, o.my - 0.21, o.magZ - 0.03, gold);
    C(o);
  } else {
    C(rifle({ my: 0.02, opticY: 0.14, muzzleZ: -0.85, rear0: 0.15, recvF: -0.26, hgEnd: -0.6, magZ: -0.06, mag: 'curved', magLen: 0.19, stock: 'fixed', stockEnd: 0.5, hg: 'rail', br: 0.018, muzzle: 'brake', optic: 'holo', opticZ: 0.04 }));
  }
  // seasons 5-7 premium accents on their base guns
  if (prem === 'ns5') { const v = PRM.violet; [-1, 1].forEach(sd => B(0.004, 0.012, 0.4, sd * 0.034, W.my - 0.02, -0.4, v)); Cy(0.026, 0.012, 0, W.my, W.muzzleZ + 0.02, v); B(0.074, 0.01, 0.26, 0, W.my + 0.05, -0.1, PRM.dark); }
  else if (prem === 'kr6') { for (let k = 0; k < 7; k++) Cy(0.026, 0.035, 0, W.my, -0.42 - k * 0.075, k % 2 ? PRM.white : PRM.red); [-1, 1].forEach(sd => B(0.004, 0.014, 0.34, sd * 0.04, W.my - 0.012, -0.2, PRM.green)); B(0.07, 0.012, 0.3, 0, W.my + 0.06, -0.1, PRM.gold); }
  else if (prem === 'fw7') { Cy(0.022, 0.3, 0, W.my + 0.02, -0.23, PRM.gold); [-1, 1].forEach(sd => B(0.004, 0.012, 0.22, sd * 0.024, W.my + 0.04, -0.22, PRM.spark)); Cy(0.028, 0.012, 0, W.my + 0.02, W.muzzleZ + 0.01, PRM.spark); }
  return W;
}
const gun = new THREE.Group();
camera.add(gun);
const flash = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false }));
const flashLight = new THREE.PointLight(0xffc979, 0, 9);
const GUN_SCALE = 0.45, GUN_HIP = new THREE.Vector3(0.17, -0.15, -0.46), GUN_ADS = new THREE.Vector3(0, -0.065, -0.3);
function buildGun(key) {
  for (const c of [...gun.children]) { gun.remove(c); if (c !== flash && c !== flashLight && c.geometry) c.geometry.dispose(); }
  const info = buildGunParts(key, gun);
  flash.position.set(0, info.my, info.muzzleZ); flash.visible = false; gun.add(flash);
  flashLight.position.set(0, info.my, info.muzzleZ - 0.1); gun.add(flashLight);
  GUN_HIP.set(info.hip[0], info.hip[1], info.hip[2]);
  if (hasAtt(key, 'supp')) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 12), GM.metal); m.rotation.x = Math.PI / 2; m.position.set(0, info.my, info.muzzleZ - 0.12); gun.add(m); flash.position.z = info.muzzleZ - 0.26; }
  if (hasAtt(key, 'laser')) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.08), GM.metal); m.position.set(0.05, info.my - 0.03, info.muzzleZ + 0.2); gun.add(m); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false })); dot.position.set(0.05, info.my - 0.03, info.muzzleZ + 0.155); gun.add(dot); }
  GUN_ADS.set(0, -info.opticY * GUN_SCALE, key === 'pst' ? -0.32 : -0.3);
  if (bpActive(key)) { const d = BP_DEFS[key], gm = new THREE.MeshBasicMaterial({ color: d.g, toneMapped: false }), L = Math.abs(info.muzzleZ) * 0.55;
    for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, L), gm); st.position.set(sd * 0.04, info.my + 0.005, info.muzzleZ * 0.45); gun.add(st); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 16), gm); ring.position.set(0, info.my, info.muzzleZ + 0.02); gun.add(ring); }
}
// v139: weapon blueprints: a named, recoloured version of each gun with glowing accents, unlocked at weapon level 5
const BP_DEFS = { ar: { n: 'Reaper', a: 0x1c1c1e, b: 0x3a0c0c, g: 0xff2a2a }, smg: { n: 'Venom', a: 0x1e2c16, b: 0x0e160c, g: 0x7aff3a }, sg: { n: 'Hellfire', a: 0x2c160a, b: 0x1c0c06, g: 0xff7a1a },
  lmg: { n: 'Juggernaut', a: 0x2c2c32, b: 0x16161c, g: 0xffd24a }, dmr: { n: 'Arctic Fox', a: 0xdfe8ef, b: 0x8a9aa8, g: 0x6ad8ff }, snp: { n: 'Phantom', a: 0x121218, b: 0x1c1c2c, g: 0xb06aff },
  pst: { n: 'Royal', a: 0x2c1c0a, b: 0xd8aa48, g: 0xffe08a, metal: true }, br: { n: 'Warden', a: 0x3a3a2a, b: 0x22221a, g: 0x6affc8 }, pdw: { n: 'Neon Rush', a: 0x121a22, b: 0x0c0c12, g: 0xff3ad0 },
  rev: { n: 'Outlaw', a: 0x4a2a14, b: 0x9a9a9a, g: 0xffb06a, metal: true }, xbow: { n: 'Nightwing', a: 0x0c0c0c, b: 0x1a1a1a, g: 0x3affd8 }, rpg: { n: 'Doomsday', a: 0x3a1a0a, b: 0x222222, g: 0xff3a1a } };
const BP_LV = 5;
const WBP = Object.assign({}, store.get('wbp', {}));
function bpUnlocked(w) { return !!BP_DEFS[w] && wLevel(w) >= BP_LV; }
function bpActive(w) { return !!WBP[w] && bpUnlocked(w); }
gun.scale.setScalar(GUN_SCALE);
// Loadout pictures: the real in-game models, rendered once with a small second renderer
function renderPreviews() {
  const out = {};
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return out; }
  try {
    r.setPixelRatio(1); r.setSize(600, 250, false); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.55;
    const sc = new THREE.Scene();
    try { sc.environment = new THREE.PMREMGenerator(r).fromEquirectangular(skyTex).texture; } catch (e) {}
    sc.add(new THREE.HemisphereLight(0xffffff, 0x3a3a3a, 0.9));
    const dl = new THREE.DirectionalLight(0xfff2dd, 1.8); dl.position.set(2, 3, 4); sc.add(dl);
    const rim = new THREE.DirectionalLight(0xf2a93b, 0.8); rim.position.set(-3, 1, -2); sc.add(rim);
    const cam = new THREE.PerspectiveCamera(26, 600 / 250, 0.01, 20), tv = Math.tan(13 * Math.PI / 180);
    for (const key of Object.keys(WEAPONS)) {
      const g = new THREE.Group(); buildGunParts(key, g); g.rotation.set(0.1, -Math.PI / 2 + 0.32, 0); sc.add(g); g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
      const dist = Math.max(sz.y / 2 / tv, sz.x / 2 / (tv * 600 / 250)) * 1.12 + sz.z / 2;
      cam.position.set(c.x, c.y + 0.02, c.z + dist); cam.lookAt(c);
      r.render(sc, cam); out[key] = r.domElement.toDataURL('image/png');
      sc.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    addSkinPreviews(r);
  } catch (e) {}
  r.dispose(); try { r.forceContextLoss(); } catch (e) {}
  return out;
}
let SKINPREV = {};
// Rendered with the SAME renderer as the weapon previews (one WebGL context) —
// iOS Safari/Chrome cap simultaneous contexts, and a second one blanked these to black.
function addSkinPreviews(r) {
  try {
    r.setSize(300, 400, false);
    const sc = new THREE.Scene();
    try { sc.environment = new THREE.PMREMGenerator(r).fromEquirectangular(skyTex).texture; } catch (e) {}
    sc.add(new THREE.HemisphereLight(0xffffff, 0x33373c, 1.0));
    const dl = new THREE.DirectionalLight(0xfff2dd, 2.0); dl.position.set(2.5, 4, 4); sc.add(dl);
    const rim = new THREE.DirectionalLight(0xf2a93b, 0.75); rim.position.set(-3, 2, -2.5); sc.add(rim);
    const cam = new THREE.PerspectiveCamera(30, 300 / 400, 0.01, 40);
    cam.position.set(1.25, 1.12, 3.15); cam.lookAt(0, 0.98, 0);
    for (const key of Object.keys(SKINS)) {
      const sol = makeSoldier('b', { sk: key }); const g = sol.g;
      sol.mark.visible = false;
      sc.add(g); g.position.set(0, 0, 0); g.rotation.set(0, 0.55, 0); g.updateMatrixWorld(true);
      r.render(sc, cam); const u = r.domElement.toDataURL('image/png'); if (u && u.length > 2000) SKINPREV[key] = u;
      sc.remove(g); freeSoldier(sol);
    }
  } catch (e) {}
}

/* ---------- audio ---------- */
let actx = null, master = null, noiseBuf = null;
function ensureAudio() {
  // treat the game like media playback so iPhone/iPad play it (also with the silent switch on)
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
  if (!actx) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      master = actx.createGain(); master.gain.value = S.volume; master.connect(actx.destination);
      noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { actx = null; }
  }
  if (actx && actx.state !== 'running' && !document.hidden) { try { actx.resume(); } catch (e) {} }
}
/* ---------- menu music: a calm synth loop made on the fly (no audio files) ---------- */
let musicGain = null, musicTimer = null, musicStep = 0, musicNext = 0;
const MUSIC_BOOST = 1.25; // menu music is ~2.5x louder than before (was 0.5)
const MUSIC_CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function mnote(freq, start, dur, type, vol) {
  const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, start); g.gain.linearRampToValueAtTime(vol, start + Math.min(0.08, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(musicGain); o.start(start); o.stop(start + dur + 0.05);
}
function musicTick() {
  if (!actx || !musicGain) return;
  const beat = 60 / 84 / 2; // eighth notes at 84 BPM
  if (musicNext < actx.currentTime) musicNext = actx.currentTime + 0.05; // catch up after a pause
  while (musicNext < actx.currentTime + 0.4) {
    const t = musicNext, bar = Math.floor(musicStep / 8) % 4, st = musicStep % 8, ch = MUSIC_CHORDS[bar];
    if (st === 0) { ch.forEach(m => mnote(mtof(m), t, beat * 8, 'triangle', 0.05)); mnote(mtof(ch[0] - 24), t, beat * 4, 'sine', 0.16); }
    if (st === 4) mnote(mtof(ch[0] - 24), t, beat * 4, 'sine', 0.12);
    if (st % 2 === 1) mnote(mtof(ch[(st >> 1) % 3] + 12), t, beat * 1.5, 'sine', 0.035);
    if (st % 2 === 0) { const s2 = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s2.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(st % 4 === 0 ? 0.03 : 0.015, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s2.connect(f).connect(g).connect(musicGain); s2.start(t, Math.random() * 0.5); s2.stop(t + 0.06); }
    musicNext += beat; musicStep++;
  }
}
function startMusic() {
  if (!actx) return;
  if (!musicGain) { musicGain = actx.createGain(); musicGain.gain.value = 0; let out = master; try { const lim = actx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2; lim.connect(master); out = lim; } catch (e) {} musicGain.connect(out); }
  if (!musicTimer) { musicNext = actx.currentTime + 0.1; musicTimer = setInterval(musicTick, 100); }
}
function updMusic() { // fade in on menus, out during matches
  if (!musicGain || !actx) return;
  const want = state === 'play' ? 0 : S.music * MUSIC_BOOST, g = musicGain.gain;
  g.cancelScheduledValues(actx.currentTime); g.setTargetAtTime(want, actx.currentTime, 0.6);
}
// iPad/iPhone only let sound start at the END of a tap and pause it when you leave the tab, so wake it on every tap and when you come back
function unlockAudio() {
  ensureAudio(); if (!actx) return;
  try { const b = actx.createBuffer(1, 1, 22050), src = actx.createBufferSource(); src.buffer = b; src.connect(actx.destination); src.start(0); } catch (e) {}
  startMusic(); updMusic();
}
['touchend', 'click', 'pointerup', 'keydown'].forEach(ev => document.addEventListener(ev, unlockAudio, { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => {
  if (!actx) return;
  if (document.hidden) { try { actx.suspend(); } catch (e) {} }
  else { try { actx.resume(); } catch (e) {} setTimeout(() => { if (actx.state !== 'running') try { actx.resume(); } catch (e) {} }, 300); }
});
window.addEventListener('pageshow', () => { if (actx) try { actx.resume(); } catch (e) {} });
function tone(freq, dur, type, vol, slide, delay = 0) {
  if (!actx || vol < 0.002) return;
  const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, type = 'lowpass', q = 0.7, delay = 0) {
  if (!actx || vol < 0.002) return;
  const t = actx.currentTime + delay, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
// each gun gets its own extra layer on top of its class sound
const GUN_VOICE = {
  lmg: () => { tone(55, 0.22, 'sine', 0.3, 32); noise(0.25, 0.12, 300); },
  br: () => { noise(0.08, 0.3, 4200, 'highpass'); tone(95, 0.2, 'sine', 0.22, 40); },
  pdw: () => { noise(0.05, 0.22, 5200, 'highpass'); },
  rev: () => { tone(48, 0.5, 'sine', 0.4, 26); noise(0.9, 0.08, 700, 'bandpass', 0.6, 0.08); tone(1200, 0.4, 'sine', 0.02, 900, 0.02); },
  vx: () => { tone(1800, 0.09, 'sawtooth', 0.05, 600); tone(240, 0.12, 'square', 0.04, 120); },
  sc7: () => { tone(2400, 0.06, 'triangle', 0.06, 1400); noise(0.05, 0.15, 6000, 'highpass'); },
  smg: () => noise(0.04, 0.12, 6500, 'highpass'),
  ar: () => noise(0.25, 0.05, 900, 'bandpass', 0.8, 0.04),
};
function surface() { const m = MAPS[curMap] || {}; return THEME.snowGround || m.ground === 'snow' ? 'snow' : m.ground === 'sand' ? 'sand' : 'hard'; }
const sfx = {
  shot(k, gunKey) { sfx.shotBase(k); if (gunKey && GUN_VOICE[gunKey]) try { GUN_VOICE[gunKey](); } catch (e) {} },
  shotBase(k) {
    if (k === 'dmr') { noise(0.32, 0.55, 2000); tone(85, 0.26, 'sine', 0.35, 30); noise(0.7, 0.1, 500, 'lowpass', 0.7, 0.05); }
    else if (k === 'smg') { noise(0.1, 0.38, 3400); tone(150, 0.08, 'sine', 0.2, 50); }
    else if (k === 'sg') { noise(0.3, 0.62, 1500); tone(70, 0.25, 'sine', 0.42, 30); noise(0.6, 0.1, 450, 'lowpass', 0.7, 0.04); }
    else if (k === 'snp') { noise(0.45, 0.66, 1700); tone(58, 0.4, 'sine', 0.45, 24); noise(1.2, 0.12, 380, 'lowpass', 0.7, 0.06); noise(0.06, 0.2, 2500, 'bandpass', 2, 0.55); }
    else if (k === 'pst') { noise(0.12, 0.4, 3000); tone(165, 0.08, 'sine', 0.2, 60); }
    else { noise(0.17, 0.48, 2600); tone(115, 0.12, 'sine', 0.26, 40); noise(0.35, 0.06, 600, 'lowpass', 0.7, 0.03); }
  },
  far(d) { const v = 0.22 * Math.pow(Math.max(0, 1 - d / 75), 2); noise(0.22, v, 1100 - Math.min(d, 60) * 10); tone(90, 0.15, 'sine', v * 0.6, 40); },
  hit: () => tone(1700, 0.05, 'triangle', 0.12),
  head: () => { tone(2500, 0.07, 'triangle', 0.14); tone(1250, 0.1, 'triangle', 0.08); },
  kill: () => { tone(900, 0.08, 'triangle', 0.12); tone(1350, 0.14, 'triangle', 0.12, null, 0.07); },
  hurt: () => { noise(0.18, 0.35, 700); tone(80, 0.18, 'sine', 0.2, 50); },
  step: () => { if (!S.steps) return; const sf = surface(), r = Math.random();
    if (sf === 'snow') { noise(0.11, 0.12, 2200 + r * 800, 'bandpass', 0.6); noise(0.08, 0.06, 500); }
    else if (sf === 'sand') { noise(0.09, 0.09, 900 + r * 300, 'lowpass', 0.7); }
    else { noise(0.04, 0.12, 1700 + r * 500, 'bandpass', 2.2); tone(140 + r * 40, 0.04, 'sine', 0.05); } },
  killc: () => { tone(1046, 0.09, 'triangle', 0.14); tone(1568, 0.18, 'triangle', 0.12, null, 0.06); noise(0.08, 0.18, 220); },
  jump: () => noise(0.08, 0.06, 500, 'bandpass'),
  land: () => { noise(0.12, 0.16, 300); },
  reload(t) { noise(0.05, 0.22, 3000, 'bandpass', 2); noise(0.06, 0.25, 2200, 'bandpass', 2, t * 0.55); noise(0.07, 0.3, 1600, 'bandpass', 2, t * 0.85); },
  empty: () => noise(0.03, 0.2, 4000, 'bandpass', 3),
  slide: () => { noise(0.5, 0.18, 900, 'bandpass', 0.8); noise(0.4, 0.1, 260); },
  vault: () => { noise(0.14, 0.14, 520, 'bandpass', 1); tone(180, 0.1, 'sine', 0.05, 110); },
  drone: () => tone(620, 0.12, 'sawtooth', 0.05, 220),
  heal: () => tone(600, 0.25, 'sine', 0.08, 1200),
};

/* ---------- player state ---------- */
const P = { pos: new THREE.Vector3(0, 1.6, 0), yaw: 0, pitch: 0, hp: 100, w: loadout, ammo: 30, reloading: 0, cooldown: 0, bob: 0, kick: 0, bloom: 0,
  alive: true, respawn: 0, team: 'b', deaths: 0, matchDeaths: 0, kills: 0, killer: '', shots: 0, lastHurt: 0, prot: 0,
  vx: 0, vz: 0, jy: 0, jvy: 0, flashT: 0, sway: 0, swayY: 0, roll: 0, lastYaw: 0, lastPitch: 0, shake: 0,
  crouch: false, crouchT: 0, ads: false, adsT: 0, stamina: 100, stWait: 0,
  slideT: 0, slideCd: 0, sprinting: false, vault: null };
const W = () => WEAPONS[P.w];
let state = 'menu', mode = 'siege';
const input = { mx: 0, mz: 0, fire: false, keys: {}, looked: 0, ldx: 0, ldy: 0, jump: false };
const ray = new THREE.Raycaster();
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
const reserveOf = k => { let z = false; try { z = zmb; } catch (e) {} if (k === 'rpg') return z ? 6 : 2; if (k === 'xbow') return z ? 30 : 12; return magOf(k) * (z ? 5 : 3); }; // spare bullets you carry: 3 extra mags (5 in Zombies)
function equip(key) { P.w = key; P.ammo = magOf(key); P.res = reserveOf(key); P.reloading = 0; P.bag = {}; buildGun(key); applyCamo(); }
// v130: secondary weapon slot
const SECONDARIES = ['pst', 'rev', 'pdw', 'rpg'];
let secondary = SECONDARIES.includes(store.get('secondary', 'pst')) ? store.get('secondary', 'pst') : 'pst';
function canSwap() { return state === 'play' && P.alive && !P.downed && !gg && !snowb && !br && !P.veh && !(mode === 'siege' && (zmb || rng || PH.on)) && mode !== 'menu'; }
function swapWeapon() {
  if (!canSwap() || (P.swapT || 0) > 0) return;
  const other = P.w === loadout ? (secondary !== loadout ? secondary : null) : loadout; if (!other || !WEAPONS[other]) return;
  P.bag = P.bag || {}; P.bag[P.w] = { a: P.ammo, r: P.res };
  const keep = P.bag; P.w = other; buildGun(other); applyCamo(); P.bag = keep;
  const b = P.bag[other]; P.ammo = b ? b.a : magOf(other); P.res = b ? b.r : reserveOf(other); P.reloading = 0; P.ads = false;
  P.swapT = 0.45; P.cooldown = Math.max(P.cooldown || 0, 0.45); P.inspT = 0;
  try { tone(520, 0.05, 'triangle', 0.06); tone(380, 0.06, 'triangle', 0.05, null, 0.12); } catch (e) {}
  updHud(); updSwapBtn();
}
function updSwapBtn() { const b = $('swapBtn'); if (!b) return; const ok = canSwap(); b.hidden = !ok; if (ok) b.querySelector('small').textContent = (WEAPONS[P.w === loadout ? secondary : loadout] || {}).name || ''; }

/* pooled effects */
const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
const sparkPool = [], tracerPool = [];
for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); m.visible = false; scene.add(m); sparkPool.push({ m, v: new THREE.Vector3(), life: 0 }); }
for (let i = 0; i < 32; i++) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); l.frustumCulled = false; l.visible = false; scene.add(l); tracerPool.push({ l, life: 0 });
}
let sparkIdx = 0, trIdx = 0;
function spark(pos, color, n) {
  for (let i = 0; i < n; i++) {
    const s = sparkPool[sparkIdx]; sparkIdx = (sparkIdx + 1) % sparkPool.length;
    s.m.material.color.setHex(color); s.m.position.copy(pos);
    s.v.set(Math.random() - .5, Math.random() * .8, Math.random() - .5).normalize().multiplyScalar(2 + Math.random() * 4);
    s.life = 0.35 + Math.random() * 0.3; s.m.visible = true;
  }
}
function tracer(from, to, color) {
  const t = tracerPool[trIdx]; trIdx = (trIdx + 1) % tracerPool.length;
  const a = t.l.geometry.attributes.position; a.setXYZ(0, from.x, from.y, from.z); a.setXYZ(1, to.x, to.y, to.z); a.needsUpdate = true;
  t.l.material.color.setHex(color); t.life = 0.06; t.l.visible = true;
}
/* ---------- real bullets: glowing rounds in flight, brass casings, bullet holes ---------- */
const STREAKS = [], CASINGS = [], HOLES = [], PUFFS = []; let HOLE_MATS = {}, puffI = 0;
{ const sg = new THREE.CylinderGeometry(0.0065, 0.0025, 1, 6); sg.rotateX(Math.PI / 2); // tapered: bright head, thin tail
  const gg = new THREE.CylinderGeometry(0.028, 0.006, 1, 8, 1, true); gg.rotateX(Math.PI / 2);
  const sm = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.95, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const gm = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.32, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(sg, sm); m.add(new THREE.Mesh(gg, gm)); m.visible = false; m.frustumCulled = false; scene.add(m); STREAKS.push({ m, life: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(), d: 0, len: 0 }); }
  const cg = new THREE.CylinderGeometry(0.0055, 0.0055, 0.045, 8), cm = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.9 }), cr = new THREE.MeshStandardMaterial({ color: 0x9a2418, roughness: 0.5 });
  for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(cg, cm); m.visible = false; scene.add(m); CASINGS.push({ m, v: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, mats: [cm, cr] }); }
  const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), m = 64;
    const halo = g.createRadialGradient(m, m, 6, m, m, 60); halo.addColorStop(0, 'rgba(255,255,255,0.55)'); halo.addColorStop(0.5, 'rgba(255,255,255,0.18)'); halo.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = halo; g.beginPath(); g.arc(m, m, 60, 0, 7); g.fill(); // chipped, lighter ring
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.4; for (let k = 0; k < 7; k++) { let a = Math.random() * 6.28, r = 10; g.beginPath(); g.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r); for (let q = 0; q < 4; q++) { r += 8 + Math.random() * 9; a += (Math.random() - 0.5) * 0.6; g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } g.stroke(); } // cracks
    const core = g.createRadialGradient(m, m, 0, m, m, 16); core.addColorStop(0, 'rgba(0,0,0,1)'); core.addColorStop(0.6, 'rgba(10,8,6,0.95)'); core.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = core; g.beginPath(); g.arc(m, m, 16, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); return t; })();
  const hg = new THREE.PlaneGeometry(0.16, 0.16), hmat = col => new THREE.MeshBasicMaterial({ map: holeTex, color: col, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  HOLE_MATS = { conc: hmat(0x8a8478), wood: hmat(0x5a3a1e), metal: hmat(0xc8c8c0), dirt: hmat(0x6a5a40) };
  for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(hg, HOLE_MATS.conc); m.visible = false; scene.add(m); HOLES.push(m); }
  // impact dust puffs
  const pc = document.createElement('canvas'); pc.width = pc.height = 64; const px = pc.getContext('2d'), pg = px.createRadialGradient(32, 32, 0, 32, 32, 32); pg.addColorStop(0, 'rgba(255,255,255,0.9)'); pg.addColorStop(0.5, 'rgba(255,255,255,0.35)'); pg.addColorStop(1, 'rgba(255,255,255,0)'); px.fillStyle = pg; px.fillRect(0, 0, 64, 64);
  const ptex = new THREE.CanvasTexture(pc);
  for (let i = 0; i < 16; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, color: 0xc8b89a, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; scene.add(sp); PUFFS.push({ sp, life: 0, v: new THREE.Vector3() }); } }
let streakI = 0, casingI = 0, holeI = 0;
function shotStreak(from, to) {
  const s = STREAKS[streakI]; streakI = (streakI + 1) % STREAKS.length;
  s.from.copy(from); s.dir.copy(to).sub(from); s.d = s.dir.length(); s.dir.normalize(); s.len = 0; s.life = s.d / 260; s.m.visible = true; s.t = 0;
}
function ejectCasing(kind) {
  const c = CASINGS[casingI]; casingI = (casingI + 1) % CASINGS.length;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  c.m.position.copy(camera.position).addScaledVector(right, 0.12).addScaledVector(up, -0.07).addScaledVector(fwd, 0.32);
  c.v.copy(right).multiplyScalar(2.2 + Math.random()).addScaledVector(up, 1.6 + Math.random()).addScaledVector(fwd, -0.4);
  c.spin.set(Math.random() * 20, Math.random() * 20, Math.random() * 20); c.life = 1.6; c.m.visible = true;
  const big = kind === 'sg' || kind === 'snp'; c.m.scale.set(big ? 1.8 : 1, big ? 1.5 : 1, big ? 1.8 : 1); c.m.material = c.mats[kind === 'sg' ? 1 : 0];
}
function bulletHole(hit) {
  if (!hit.face) return;
  const m = HOLES[holeI]; holeI = (holeI + 1) % HOLES.length;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  const om = hit.object.material, kind = om === M.crate ? 'wood' : (Array.isArray(M.cont) && M.cont.includes(om)) || om === GM.metal ? 'metal' : om === M.sand || om === M.bag || om === M.snow ? 'dirt' : 'conc';
  m.material = HOLE_MATS[kind] || HOLE_MATS.conc;
  m.position.copy(hit.point).addScaledVector(n, 0.012); m.lookAt(hit.point.clone().add(n)); m.rotateZ(Math.random() * 6); m.scale.setScalar(0.6 + Math.random() * 0.5); m.visible = true;
  // dust puff coloured by the surface
  const pf = PUFFS[puffI]; puffI = (puffI + 1) % PUFFS.length;
  pf.sp.material.color.setHex(kind === 'wood' ? 0x8a6a48 : kind === 'metal' ? 0x9a9a96 : kind === 'dirt' ? 0xc8ac80 : 0xb8b2a6);
  pf.sp.position.copy(hit.point).addScaledVector(n, 0.08); pf.v.copy(n).multiplyScalar(0.9).add(new THREE.Vector3(0, 0.35, 0)); pf.life = 0.7; pf.sp.scale.setScalar(0.15); pf.sp.visible = true;
}
function clearHoles() { HOLES.forEach(m => { m.visible = false; }); }
function stepBulletFx(dt) {
  for (const pf of PUFFS) if (pf.sp.visible) { pf.life -= dt; const t = 1 - pf.life / 0.7; pf.sp.position.addScaledVector(pf.v, dt); pf.v.multiplyScalar(0.92); pf.sp.scale.setScalar(0.15 + t * 0.55); pf.sp.material.opacity = Math.max(0, 0.55 * (1 - t)); if (pf.life <= 0) pf.sp.visible = false; }
  for (const s of STREAKS) if (s.m.visible) {
    s.t += dt; const travelled = Math.min(s.d, s.t * 320), len = Math.min(2.2, travelled);
    s.m.position.copy(s.from).addScaledVector(s.dir, travelled - len / 2); s.m.lookAt(s.m.position.clone().add(s.dir)); s.m.scale.set(1, 1, Math.max(0.01, len));
    if (travelled >= s.d) s.m.visible = false;
  }
  for (const c of CASINGS) if (c.m.visible) {
    c.life -= dt; c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt; c.m.rotation.z += c.spin.z * dt;
    if (c.m.position.y < 0.01) { c.m.position.y = 0.01; c.v.y = Math.abs(c.v.y) * 0.35; c.v.x *= 0.5; c.v.z *= 0.5; c.spin.multiplyScalar(0.5); if (Math.abs(c.v.y) > 0.4) try { tone(3200 + Math.random() * 800, 0.03, 'triangle', 0.02); } catch (e) {} }
    if (c.life <= 0) c.m.visible = false;
  }
}
/* visible enemy rounds that travel and can be dodged */
const BULLETS = []; const bulletGeo = (() => { const g = new THREE.CylinderGeometry(0.014, 0.006, 0.95, 6); g.rotateX(Math.PI / 2); return g; })(), bulletGlowGeo = (() => { const g = new THREE.CylinderGeometry(0.05, 0.012, 0.95, 8, 1, true); g.rotateX(Math.PI / 2); return g; })(), bulletGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
for (let i = 0; i < 44; i++) { const m = new THREE.Mesh(bulletGeo, new THREE.MeshBasicMaterial({ color: 0xfff0d0, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.add(new THREE.Mesh(bulletGlowGeo, bulletGlowMat)); m.visible = false; m.frustumCulled = false; scene.add(m); BULLETS.push({ m, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, dmg: 0, src: '', done: false }); }
let bulIdx = 0;
function fireBullet(from, aim, dmg, src, snow) {
  const b = BULLETS[bulIdx]; bulIdx = (bulIdx + 1) % BULLETS.length;
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z, d = Math.hypot(dx, dy, dz) || 1, sp = snow ? 42 : 95;
  b.snow = !!snow; b.m.scale.set(snow ? 7 : 1, snow ? 7 : 1, snow ? 0.16 : 1); b.m.material.color.setHex(snow ? 0xffffff : 0xfff0d0);
  b.x = from.x; b.y = from.y; b.z = from.z; b.vx = dx / d * sp; b.vy = dy / d * sp; b.vz = dz / d * sp;
  b.life = 2.4; b.dmg = dmg; b.src = src; b.done = false; b.m.visible = true;
  b.m.position.set(b.x, b.y, b.z); b.m.lookAt(aim.x, aim.y, aim.z);
}
function clearBullets() { for (const b of BULLETS) { b.life = 0; b.done = true; b.m.visible = false; } }
function updateBullets(dt) {
  const R = 0.55;
  for (const b of BULLETS) {
    if (b.life <= 0) continue;
    b.life -= dt;
    const x0 = b.x, y0 = b.y, z0 = b.z;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    // player hit: closest approach of this frame's path segment to the player (no tunnelling)
    if (P.alive && mode === 'tdm') {
      const dx = b.x - x0, dz = b.z - z0, len2 = dx * dx + dz * dz || 1e-6;
      let tt = ((P.pos.x - x0) * dx + (P.pos.z - z0) * dz) / len2; tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
      const cxp = x0 + dx * tt, czp = z0 + dz * tt, cy = y0 + (b.y - y0) * tt;
      const hx = P.pos.x - cxp, hz = P.pos.z - czp;
      if (cy > 0.25 + P.jy && cy < 1.95 + P.jy && hx * hx + hz * hz < R * R) { b.done = true; takeDamage(b.dmg, b.src); spark(new THREE.Vector3(cxp, cy, czp), b.snow ? 0xffffff : 0xff6a3a, b.snow ? 12 : 6); }
    }
    if (!b.done && b.y < 4 && nadeSolid({ x: b.x, y: b.y, z: b.z })) { b.done = true; spark(new THREE.Vector3(b.x, b.y, b.z), 0xffd9a0, 5); }
    if (b.done || b.life <= 0) { b.life = 0; b.m.visible = false; continue; }
    b.m.position.set(b.x, b.y, b.z); b.m.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);
  }
}

/* ---------- HUD (game) ---------- */
const hud = { root: $('hud'), hp: $('hpfill'), hpNum: $('hpNum'), st: $('stfill'), score: $('score'), wave: $('wave'), ammo: $('ammo'), reload: $('reloadTag'), hurt: $('hurt'), hit: $('hit'), banner: $('banner'), cross: $('cross'), kd: $('kd'), death: $('deathMsg'), feed: $('feed'), wName: $('wName'), fps: $('fpsTag') };
let hitT = 0, hurtT = 0, bannerT = 0;
function dailyProgress(k, amt, isMax) {
  dailyRoll(); let changed = false;
  for (const c of DAILY.ch) {
    if (c.k !== k || c.done) continue;
    const np = isMax ? Math.max(c.p, amt) : c.p + amt; if (np === c.p) continue;
    c.p = Math.min(c.n, np); changed = true;
    if (c.p >= c.n) { c.done = true; if (c.xp) addXP(c.xp); if (c.coins) addCoins(c.coins); banner('CHALLENGE COMPLETE', c.t + ' · +' + (c.xp ? c.xp + ' XP' : c.coins + ' coins'), 3); }
  }
  if (changed) store.set('daily', DAILY);
}
let scanT = 0, missile = null;
// ---- adaptive bot difficulty: tracks your recent kills vs deaths (slowly forgets old ones) ----
const AD = Object.assign({ k: 3, d: 3 }, store.get('aidiff', {}));
function adNote(kill) { AD.k = AD.k * 0.93 + (kill ? 1 : 0); AD.d = AD.d * 0.93 + (kill ? 0 : 1); store.set('aidiff', AD); }
function botSkill() { // 0.6 = much easier, 1 = normal, 1.4 = much harder
  if (PRIV && PRIV.bots !== 'a' && PRIV.bots !== 'o') return PRIV.bots === 'e' ? 0.65 : PRIV.bots === 'h' ? 1.3 : 1;
  if (ranked) return [0.85, 0.95, 1.05, 1.18, 1.3, 1.38, 1.45, 1.52][RANKS[rankIdx()].t];
  if (S.botDiff === 'easy') return 0.65; if (S.botDiff === 'normal') return 1; if (S.botDiff === 'hard') return 1.3;
  const ratio = (AD.k + 1.5) / (AD.d + 1.5);
  return clamp(1 + 0.4 * Math.log2(ratio), 0.6, 1.4);
}
function botSkillName() { const v = botSkill(); return v < 0.8 ? 'Easy' : v < 0.93 ? 'A bit easier' : v <= 1.07 ? 'Normal' : v < 1.22 ? 'A bit tougher' : 'Tough'; }
/* ---------- grenades: 2 per life, bounce, 2 s fuse ---------- */
const NADES = [], nadeGeo = new THREE.SphereGeometry(0.075, 16, 12), nadeMat = new THREE.MeshStandardMaterial({ color: 0x27301b, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.25 });
const NG = { band: new THREE.TorusGeometry(0.074, 0.007, 6, 18), cap: new THREE.CylinderGeometry(0.024, 0.028, 0.045, 12), spoon: new THREE.BoxGeometry(0.016, 0.1, 0.028), ring: new THREE.TorusGeometry(0.022, 0.004, 6, 14) };
const NM = { metal: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.85 }), dark: new THREE.MeshStandardMaterial({ color: 0x14180e, roughness: 0.75, envMapIntensity: 0.2 }) };
function makeNade() { // frag grenade: body, grip bands, fuse cap, spoon lever, pin ring
  const g = new THREE.Group(), add = (geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
  add(nadeGeo, nadeMat, 0, 0, 0).scale.set(1, 1.18, 1);
  add(NG.band, NM.dark, 0, 0.03, 0, Math.PI / 2); add(NG.band, NM.dark, 0, -0.03, 0, Math.PI / 2);
  add(NG.cap, NM.metal, 0, 0.1, 0); add(NG.spoon, NM.metal, 0.034, 0.06, 0, 0, -0.35); add(NG.ring, NM.metal, -0.03, 0.115, 0, 0, 0.4);
  return g;
}
function updNade() {
  const n = P.nades || 0, off = gg || mode !== 'siege' && mode !== 'tdm';
  const nb = $('nadeBtn'), nn = $('nadeN'), nt = $('nadeTag');
  if (nn) nn.textContent = gg ? '–' : n; if (nb) nb.classList.toggle('off', gg || n <= 0);
  if (nt) nt.textContent = gg || snowb ? '' : '💣 ' + n + (isTouch ? '' : ' · G');
}
function throwNade() {
  if (state !== 'play' || !P.alive || gg || snowb || (P.nades || 0) <= 0 || (mode === 'tdm' && T.win)) return;
  P.nades--; updNade();
  const d = new THREE.Vector3(); camera.getWorldDirection(d);
  const m = makeNade();
  m.position.copy(camera.position).addScaledVector(d, 0.6); m.position.y -= 0.15; scene.add(m);
  NADES.push({ m, vx: d.x * 16 + (P.vx || 0) * 0.5, vy: d.y * 16 + 4, vz: d.z * 16 + (P.vz || 0) * 0.5, t: 2 });
  try { noise(0.15, 0.25, 1400); } catch (e) {}
}
function nadeSolid(p) { for (const b of boxes) if (p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ && p.y < b.h) return true; return false; }
function stepNades(dt) {
  for (let i = NADES.length - 1; i >= 0; i--) {
    const n = NADES[i], p = n.m.position, ox = p.x, oz = p.z;
    n.vy -= 16 * dt; p.x += n.vx * dt; p.z += n.vz * dt; p.y += n.vy * dt;
    if (nadeSolid(p)) {
      if (!nadeSolid({ x: p.x, y: p.y, z: oz })) { p.z = oz; n.vz *= -0.45; }
      else if (!nadeSolid({ x: ox, y: p.y, z: p.z })) { p.x = ox; n.vx *= -0.45; }
      else { p.x = ox; p.z = oz; n.vx *= -0.45; n.vz *= -0.45; }
    }
    if (p.y < 0.1) { p.y = 0.1; if (n.vy < 0) n.vy *= -0.35; n.vx *= 0.7; n.vz *= 0.7; }
    n.m.rotation.x += dt * 9; n.t -= dt;
    if (n.t <= 0) { nadeBlast(p.x, p.y, p.z); scene.remove(n.m); NADES.splice(i, 1); }
  }
}
const SALV = [], salvGeo = new THREE.BoxGeometry(0.45, 0.28, 0.32), salvMat = new THREE.MeshStandardMaterial({ color: 0x4a5a2a, emissive: 0x6a8a20, emissiveIntensity: 0.5, roughness: 0.7 });
function salvageDrop(x, z, full = true) {
  if (SALV.length > 8) { scene.remove(SALV[0].m); SALV.shift(); }
  const m = makeAmmoBox(full); if (!full) m.scale.setScalar(0.8); m.position.set(x, 0.2, z); scene.add(m); SALV.push({ m, life: 20, full });
}
function stepSalvage(dt) {
  for (let i = SALV.length - 1; i >= 0; i--) {
    const sv = SALV[i]; sv.life -= dt; sv.m.rotation.y += dt * 1.5; sv.m.position.y = 0.2 + Math.sin(sv.life * 3) * 0.05;
    if (P.alive && Math.hypot(P.pos.x - sv.m.position.x, P.pos.z - sv.m.position.z) < 1.6) {
      if (sv.full) { P.ammo = magOf(P.w); P.res = reserveOf(P.w); P.reloading = 0; P.nades = Math.min(nadesPerLife() + 1, (P.nades || 0) + 1); updNade(); } else P.res = Math.min(reserveOf(P.w), (P.res || 0) + magOf(P.w));
      updHud();
      try { tone(1100, 0.08, 'triangle', 0.1); tone(1500, 0.1, 'triangle', 0.08, null, 0.06); } catch (e) {}
      sv.life = 0;
    }
    if (sv.life <= 0) { scene.remove(sv.m); SALV.splice(i, 1); }
  }
}
/* ---------- explosions: flash, fireball, smoke, shockwave ring, debris, scorch mark ---------- */
const FX = [], boomLight = new THREE.PointLight(0xffa040, 0, 22); scene.add(boomLight);
const FXG = { sph: new THREE.SphereGeometry(1, 16, 12), ring: new THREE.RingGeometry(0.85, 1, 48), disc: new THREE.CircleGeometry(1, 24) };
function explosionFX(x, y, z, sc = 1) {
  const add = (geo, mat, dur, upd) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; scene.add(m); FX.push({ m, t: 0, dur, upd }); return m; };
  const fire = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  add(FXG.sph, fire, 0.45, (f, u) => { f.m.scale.setScalar((0.4 + 2.4 * Math.sqrt(u)) * sc); f.m.material.opacity = 1 - u; f.m.material.color.setHSL(0.08 - u * 0.06, 1, 0.55 - u * 0.25); });
  const core = new THREE.MeshBasicMaterial({ color: 0xfff4c0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  add(FXG.sph, core, 0.16, (f, u) => { f.m.scale.setScalar((0.3 + 1.4 * u) * sc); f.m.material.opacity = 1 - u; });
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
  const ring = add(FXG.ring, ringM, 0.55, (f, u) => { f.m.scale.setScalar((0.6 + 7 * u) * sc); f.m.material.opacity = 0.7 * (1 - u); }); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  const scM = new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const sc2 = add(FXG.disc, scM, 14, (f, u) => { f.m.material.opacity = 0.6 * (1 - u * u); }); sc2.rotation.x = -Math.PI / 2; sc2.position.y = 0.03; sc2.scale.setScalar(1.6 * sc);
  for (let k = 0; k < 7; k++) {
    const sm = new THREE.MeshStandardMaterial({ color: 0x2c2925, transparent: true, opacity: 0.4, depthWrite: false, roughness: 1, envMapIntensity: 0 });
    const dx = (Math.random() - 0.5) * 2 * sc, dz = (Math.random() - 0.5) * 2 * sc, r0 = (0.4 + Math.random() * 0.4) * sc, rise = 1 + Math.random() * 1.5;
    add(FXG.sph, sm, 1.6 + Math.random() * 0.8, (f, u) => { f.m.position.set(x + dx * (0.4 + u), y + 0.4 + rise * u * sc, z + dz * (0.4 + u)); f.m.scale.setScalar(r0 * (1 + 2.6 * u)); f.m.material.opacity = 0.4 * (1 - u) * Math.min(1, u * 6); });
  }
  const c = new THREE.Vector3(x, y + 0.3, z);
  for (let k = 0; k < 6; k++) spark(c.clone().add(new THREE.Vector3((Math.random() - .5) * 2, Math.random() * 1.5, (Math.random() - .5) * 2)), k % 3 === 0 ? 0x2a241c : k % 2 ? 0xff9a3a : 0xfff0c0, 12);
  boomLight.position.set(x, y + 1, z); boomLight.intensity = 9 * sc; boomLight.userData.t = 0.3;
}
function stepFX(dt) {
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; const u = Math.min(1, f.t / f.dur); f.upd(f, u); if (u >= 1) { scene.remove(f.m); f.m.material.dispose(); FX.splice(i, 1); } }
  if (boomLight.intensity > 0) { boomLight.userData.t -= dt; boomLight.intensity = Math.max(0, boomLight.intensity - dt * 32); }
}
function clearNades() {
  for (const sv of SALV) scene.remove(sv.m); SALV.length = 0; for (const n of NADES) scene.remove(n.m); NADES.length = 0; }
function nadeBlast(x, y, z) {
  const c = new THREE.Vector3(x, y + 0.3, z);
  explosionFX(x, Math.max(0, y - 0.1), z, hasPerk('demo') ? 1.25 : 1);
  try { noise(1.3, 0.85, 320); tone(70, 0.7, 'sine', 0.45, 32); noise(2.2, 0.15, 160, 'lowpass', 0.7, 0.15); } catch (e) {}
  const dp = Math.hypot(P.pos.x - x, P.pos.z - z); P.shake = Math.max(P.shake, Math.max(0, 0.8 - dp / 20)); if (dp < 25) haptic('boom');
  P.nadeT = performance.now();
  const RAD = hasPerk('demo') ? 9 : 7, dmgAt = d => d >= RAD ? 0 : Math.round(140 * (1 - d / RAD));
  if (mode === 'siege') { for (const e of [...enemies]) { const dm = dmgAt(e.g.position.distanceTo(c)); if (dm > 0) dmgEnemy(e, dm); } return; }
  if (T.win) return;
  let hit = false;
  for (const e of T.ents.values()) {
    if (!e.alive || !isFoe(e)) continue;
    const dm = dmgAt(Math.hypot(e.rx - x, e.rz - z)); if (dm <= 0 || losBlocked(x, z, e.rx, e.rz)) continue;
    hit = true; e.v.flashT = 0.06;
    if (e.kind === 'bot' && T.isHost) botDamage(e.id, dm, myPeer); else T.myDm[e.id] = (T.myDm[e.id] || 0) + dm;
  }
  if (hit) { hitMarker(''); try { sfx.hit(); } catch (e) {} }
}
function onMyKill(head) {
  try { OPM.k[mySkin] = (OPM.k[mySkin] || 0) + 1; store.set('opm', OPM); const n = OPM.k[mySkin]; if (n === 25 || n === 100) banner('OPERATOR MISSION', (SKINS[mySkin] || SKINS.std).name + ' ' + (n === 25 ? 'Veteran' : 'Legend') + ' unlocked · pick it in Loadout', 3); } catch (e) {}
  try { if (xmasOn()) { xmasProg('kills', 1); if (snowb) xmasProg('skills', 1); } } catch (e) {}
  if (performance.now() - (P.nadeT || 0) < 400) { C.nadeKills = (C.nadeKills || 0) + 1; saveC(); }
  if (mode === 'tdm') { adNote(true); try { sfx.killc(); } catch (e) {} }
  P.streak = (P.streak || 0) + 1; P.mBestStreak = Math.max(P.mBestStreak || 0, P.streak); if (P.streak > (C.bestStreak || 0)) { C.bestStreak = P.streak; saveC(); }
  dailyProgress('kills', 1); if (head) dailyProgress('heads', 1); dailyProgress('streak', P.streak, true);
  if (!P.ks) P.ks = {};
  let got = null;
  for (const k of KSEL) if (P.streak === ksNeedOf(k)) { P.ks[k] = (P.ks[k] || 0) + 1; got = k; if (k === 'scan') dailyProgress('scan', 1); }
  if (got) { haptic('streak'); banner(KSDEF[got].n.toUpperCase() + ' READY', P.streak + ' streak · tap ' + KSDEF[got].btn + (isTouch ? '' : ' (or press ' + 'ZFV'[KSEL.indexOf(got)] + ')') + ' when you want it', 2.5); try { tone(got === 'msl' ? 500 : 900, 0.18, got === 'msl' ? 'square' : 'sine', 0.1); } catch (e) {} }
  updKS();
}
const KSDEF = {
  scan: { n: 'Map Scan', i: '📡', need: 10, d: 'Every enemy shows on your minimap for 15 s', btn: 'SCAN' },
  pkg: { n: 'Care Package', i: '📦', need: 12, d: 'A crate drops in front of you: full ammo & health, or a surprise streak', btn: 'PACKAGE' },
  sentry: { n: 'Sentry Gun', i: '🔫', need: 16, d: 'An auto turret guards the spot in front of you for 30 s', btn: 'SENTRY' },
  drone: { n: 'Attack Drone', i: '🛸', need: 20, d: 'A drone circles above you and fires at enemies for 25 s', btn: 'DRONE' },
  msl: { n: 'Missile', i: '🚀', need: 30, d: 'Strikes the biggest group of enemies', btn: 'MISSILE' },
};
const KS_ORDER = Object.keys(KSDEF);
function ksSort(a) { return a.filter((k, i) => KSDEF[k] && a.indexOf(k) === i).sort((x, y) => KSDEF[x].need - KSDEF[y].need); }
let KSEL = ksSort(store.get('streaks', null) || ['scan', 'sentry', 'msl']); if (KSEL.length !== 3) KSEL = ['scan', 'sentry', 'msl'];
const ksNeedOf = k => KSDEF[k].need - (hasPerk('hardline') ? (KSDEF[k].need < 20 ? 2 : 3) : 0);
const ksNeed = () => [ksNeedOf(KSEL[0]), ksNeedOf(KSEL[2])];
function useKS(k) {
  if (!k || state !== 'play' || !P.ks || !(P.ks[k] > 0) || !P.alive || (mode === 'tdm' && T.win)) return;
  if (k === 'msl' && missile) return;
  P.ks[k]--; updKS();
  if (k === 'scan') { scanT = 15; banner('MAP SCAN', 'Every enemy shows on your minimap for 15s', 2); try { tone(600, 0.3, 'sine', 0.12, 1400); tone(600, 0.3, 'sine', 0.1, 1400, 0.35); } catch (e) {} }
  else if (k === 'msl') launchMissile();
  else if (k === 'pkg') dropPackage();
  else if (k === 'sentry') placeSentry();
  else if (k === 'drone') launchDrone();
}
function useScan() { useKS('scan'); }
function useMissile() { useKS('msl'); }
function updKS() {
  const k = P.ks || {}; let row = 0;
  for (let i = 0; i < 3; i++) {
    const el = $('ks' + i); if (!el) continue; const key = KSEL[i], n = k[key] || 0;
    el.hidden = n <= 0; if (n <= 0) continue;
    el.querySelector('.ksi').textContent = KSDEF[key].i; el.querySelector('span').textContent = KSDEF[key].btn; el.querySelector('small').textContent = n > 1 ? '×' + n : '';
    el.style.top = 'calc(46% + ' + (row++ * 86) + 'px)';
  }
}
/* v120: care package, sentry gun, attack drone */
const PKGS = [], SENTRIES = [], KDRONES = [];
function fwdSpot(dist) {
  const d = new THREE.Vector3(); camera.getWorldDirection(d); d.y = 0; if (d.lengthSq() < 1e-4) d.set(0, 0, -1); d.normalize();
  for (let r = dist; r > 0.5; r -= 0.5) { const x = P.pos.x + d.x * r, z = P.pos.z + d.z * r; if (!insideSolid({ x, z }, 0.9) && !losBlocked(P.pos.x, P.pos.z, x, z)) return { x, z }; }
  return { x: P.pos.x, z: P.pos.z };
}
function ksTargets() {
  const out = [];
  if (mode === 'siege') { for (const e of enemies) if (e.hp > 0) out.push({ x: e.g.position.x, y: e.g.position.y + (e.kind === 'zombie' ? 1.2 : 0), z: e.g.position.z, e }); }
  else if (!T.win) for (const e of T.ents.values()) if (e.alive && isFoe(e)) out.push({ x: e.rx, y: 1.2, z: e.rz, e });
  return out;
}
function ksDamage(t, dm) {
  const e = t.e;
  if (mode === 'siege') { if (!(e.hp > 0)) return; dmgEnemy(e, dm); return; }
  if (!e.alive) return; if (e.v) e.v.flashT = 0.06;
  if (e.kind === 'bot' && T.isHost) botDamage(e.id, dm, myPeer); else T.myDm[e.id] = (T.myDm[e.id] || 0) + dm;
}
function dropPackage() {
  const { x, z } = fwdSpot(4), g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1, 1.3), M.crate); box.position.y = 0.5; box.castShadow = true; g.add(box);
  for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.04, 1.34), dmat(0x3a5a2a)); st.position.set(sx * 0.35, 0.5, 0); g.add(st); }
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0x50ff70, toneMapped: false })); fl.position.y = 1.15; g.add(fl);
  const chute = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6a7a4a, roughness: 1, side: THREE.DoubleSide })); chute.position.y = 4.2; g.add(chute);
  g.position.set(x, 45, z); scene.add(g);
  PKGS.push({ g, chute, fl, x, z, landed: false, life: 45 });
  banner('CARE PACKAGE INBOUND', 'Walk up to the crate to open it', 2.5);
  try { tone(300, 0.6, 'sawtooth', 0.04, 180); } catch (e) {}
}
function openPkg(p) {
  const r = Math.random(), what = r < 0.4 ? 'ammo' : r < 0.6 ? 'scan' : r < 0.8 ? 'sentry' : r < 0.95 ? 'drone' : 'msl';
  try { tone(700, 0.1, 'triangle', 0.12); tone(1050, 0.12, 'triangle', 0.12, null, 0.1); } catch (e) {}
  if (what === 'ammo') { P.ammo = magOf(P.w); P.res = reserveOf(P.w); P.reloading = 0; P.nades = nadesPerLife() + 1; P.hp = 100; updNade(); updHud(); banner('CARE PACKAGE', 'Full ammo, grenades and health', 2.5); return; }
  banner('CARE PACKAGE · ' + KSDEF[what].n.toUpperCase(), KSDEF[what].d, 2.5);
  if (what === 'scan') scanT = 15; else if (what === 'sentry') placeSentry(p.x, p.z); else if (what === 'drone') launchDrone(); else if (!missile) launchMissile(); else { P.ks.msl = (P.ks.msl || 0) + 1; updKS(); }
}
function placeSentry(x, z) {
  if (x == null) ({ x, z } = fwdSpot(4));
  const g = new THREE.Group(), head = new THREE.Group(), dark = M.metal;
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.1, 0.07), dark); l.position.set(Math.cos(a) * 0.32, 0.5, Math.sin(a) * 0.32); l.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); g.add(l); }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.6), new THREE.MeshStandardMaterial({ color: 0x3a4030, roughness: 0.7, metalness: 0.3, envMapIntensity: 0.3 })); body.castShadow = true; head.add(body);
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.05), dark); shield.position.set(0, 0.05, -0.34); head.add(shield);
  const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 8), dark); brl.rotation.x = Math.PI / 2; brl.position.set(0, 0.04, -0.7); head.add(brl);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })); eye.position.set(0.2, 0.18, -0.38); head.add(eye);
  head.position.y = 1.1; g.add(head); g.position.set(x, 0, z); scene.add(g);
  SENTRIES.push({ g, head, x, z, life: 30, cd: 0.6 });
  if (!PKGS.some(p => p.x === x && p.z === z)) banner('SENTRY GUN', 'Guarding this spot for 30 s', 2);
}
function launchDrone() {
  const g = new THREE.Group(), dk = dmat(0x2a2e34);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.9), dk); g.add(body);
  for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.9), dk); arm.position.set(ax * 0.45, 0.05, az * 0.45); arm.rotation.y = Math.PI / 4 * ax * az; g.add(arm);
    const rot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.45 })); rot.position.set(ax * 0.7, 0.14, az * 0.7); g.add(rot); }
  const lt = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false })); lt.position.y = -0.18; g.add(lt);
  g.position.set(P.pos.x, 30, P.pos.z); scene.add(g);
  KDRONES.push({ g, a: Math.random() * 6, life: 25, cd: 1.2 });
  banner('ATTACK DRONE', 'Circling above you for 25 s', 2);
  try { tone(180, 1.2, 'sawtooth', 0.03, 260); } catch (e) {}
}
function stepKS(dt) {
  for (let i = PKGS.length - 1; i >= 0; i--) {
    const p = PKGS[i]; p.life -= dt; p.fl.material.color.setHex(Math.sin(performance.now() / 120) > 0 ? 0x50ff70 : 0x1a5a24);
    if (!p.landed) { p.g.position.y = Math.max(0, p.g.position.y - dt * 14); if (p.g.position.y <= 0) { p.landed = true; p.g.remove(p.chute); try { noise(0.3, 0.5, 500); } catch (e) {} } }
    else if (P.alive && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 2.2) { p.life = 0; openPkg(p); }
    if (p.life <= 0) { scene.remove(p.g); PKGS.splice(i, 1); }
  }
  if (!SENTRIES.length && !KDRONES.length) return;
  const tg = ksTargets();
  for (let i = SENTRIES.length - 1; i >= 0; i--) {
    const s = SENTRIES[i]; s.life -= dt; s.cd -= dt;
    let best = null, bd = 34;
    for (const t of tg) { const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < bd && !losBlocked(s.x, s.z, t.x, t.z)) { bd = d; best = t; } }
    if (best) { const want = Math.atan2(-(best.x - s.x), -(best.z - s.z)); let da = want - s.head.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); s.head.rotation.y += da * Math.min(1, dt * 10);
      if (s.cd <= 0 && Math.abs(da) < 0.25) { s.cd = 0.2; const from = new THREE.Vector3(s.x - Math.sin(s.head.rotation.y) * 1.1, 1.14, s.z - Math.cos(s.head.rotation.y) * 1.1);
        tracer(from, new THREE.Vector3(best.x + (Math.random() - .5) * 0.4, best.y, best.z + (Math.random() - .5) * 0.4), 0xffc060); spark(from, 0xffd080, 3); ksDamage(best, 13);
        try { const vol = Math.max(0, 0.05 * (1 - Math.hypot(P.pos.x - s.x, P.pos.z - s.z) / 50)); if (vol > 0.004) noise(0.05, vol, 2400); } catch (e) {} } }
    else s.head.rotation.y += dt * 0.6;
    if (s.life <= 0) { explosionFX(s.x, 0.3, s.z, 0.4); scene.remove(s.g); SENTRIES.splice(i, 1); }
  }
  for (let i = KDRONES.length - 1; i >= 0; i--) {
    const d = KDRONES[i]; d.life -= dt; d.cd -= dt; d.a += dt * 0.5;
    const cx = P.pos.x + Math.cos(d.a) * 9, cz = P.pos.z + Math.sin(d.a) * 9, cy = d.life < 1.5 ? 16 + (1.5 - d.life) * 20 : 16;
    d.g.position.x += (cx - d.g.position.x) * Math.min(1, dt * 2); d.g.position.z += (cz - d.g.position.z) * Math.min(1, dt * 2); d.g.position.y += (cy - d.g.position.y) * Math.min(1, dt * 1.5); d.g.rotation.y += dt * 0.8;
    if (d.cd <= 0 && d.life > 1.5 && Math.abs(d.g.position.y - 16) < 3) {
      let best = null, bd = 60; for (const t of tg) { const dd = Math.hypot(t.x - d.g.position.x, t.z - d.g.position.z); if (dd < bd) { bd = dd; best = t; } }
      if (best) { d.cd = 1.1; const from = d.g.position.clone().add(new THREE.Vector3(0, -0.25, 0)); tracer(from, new THREE.Vector3(best.x, best.y, best.z), 0xff5040); spark(new THREE.Vector3(best.x, best.y, best.z), 0xffa060, 5); ksDamage(best, 45); try { tone(1600, 0.06, 'square', 0.03, 600); } catch (e) {} }
    }
    if (d.life <= 0) { scene.remove(d.g); KDRONES.splice(i, 1); }
  }
}
function clearKS() { for (const a of [PKGS, SENTRIES, KDRONES]) { for (const o of a) scene.remove(o.g); a.length = 0; } }
function renderKSList() {
  const box = $('ksList'); if (!box) return; box.textContent = '';
  KS_ORDER.forEach(k => { const d = KSDEF[k]; box.appendChild(perkCard({ i: d.i, n: d.n + ' · ' + ksNeedOf(k), d: d.d }, KSEL.includes(k), () => {
    if (KSEL.includes(k)) return; KSEL = ksSort([...KSEL.slice(1), k]); if (KSEL.length !== 3) KSEL = ['scan', 'sentry', 'msl']; store.set('streaks', KSEL); renderKSList();
  })); });
}
function launchMissile() {
  const pts = [];
  if (mode === 'siege') enemies.forEach(e => pts.push({ x: e.g.position.x, z: e.g.position.z }));
  else for (const e of T.ents.values()) if (e.alive && isFoe(e)) pts.push({ x: e.rx, z: e.rz });
  let best = null, bc = -1;
  for (const p of pts) { let c = 0; for (const q of pts) if (Math.hypot(p.x - q.x, p.z - q.z) < 11) c++; if (c > bc) { bc = c; best = p; } }
  if (!best) { const d = new THREE.Vector3(); camera.getWorldDirection(d); best = { x: P.pos.x + d.x * 25, z: P.pos.z + d.z * 25 }; }
  if (missile) scene.remove(missile.m);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.8, 8), new THREE.MeshStandardMaterial({ color: 0x3a3f44, emissive: 0xff5a1a, emissiveIntensity: 0.5 }));
  m.position.set(best.x, 70, best.z); scene.add(m);
  missile = { m, x: best.x, z: best.z, t: 1.8 };
  banner('MISSILE INBOUND', '30 streak · striking the biggest enemy group', 2.5);
  try { tone(1200, 1.6, 'sawtooth', 0.05, 300); } catch (e) {}
}
function stepMissile(dt) {
  if (!missile) return;
  missile.t -= dt; missile.m.position.y = Math.max(0.4, 70 * missile.t / 1.8);
  if (Math.random() < 0.6) spark(missile.m.position.clone().add(new THREE.Vector3(0, 1.6, 0)), 0xffa040, 2);
  if (missile.t > 0) return;
  const { x, z } = missile; scene.remove(missile.m); missile.m.geometry.dispose(); missile.m.material.dispose(); missile = null;
  explosionFX(x, 0, z, 2.6); haptic('boom');
  try { noise(1.4, 0.9, 260); tone(70, 0.9, 'sine', 0.5, 30); } catch (e) {}
  P.shake = Math.max(P.shake, Math.max(0.15, 1 - Math.hypot(P.pos.x - x, P.pos.z - z) / 45));
  if (mode === 'siege') { for (const e of [...enemies]) if (Math.hypot(e.g.position.x - x, e.g.position.z - z) < 12) dmgEnemy(e, 99999); return; }
  if (T.win) return;
  let hitAny = false;
  for (const e of T.ents.values()) {
    if (!e.alive || !isFoe(e) || Math.hypot(e.rx - x, e.rz - z) >= 12) continue;
    hitAny = true;
    if (e.kind === 'bot' && T.isHost) botDamage(e.id, 250, myPeer); else T.myDm[e.id] = (T.myDm[e.id] || 0) + 250;
  }
  if (hitAny) hitMarker('kill');
}
function updStreak() {
  const el = $('streakTag'); if (!el) return;
  const k = P.streak || 0;
  const nx = KSEL.find(q => ksNeedOf(q) > k), txt = (k > 0 ? '🔥 ' + k + (nx ? ' · ' + KSDEF[nx].n.toLowerCase() + ' at ' + ksNeedOf(nx) : '') : '') + (scanT > 0 ? ' · SCAN ' + Math.ceil(scanT) + 's' : '');
  if (el.textContent !== txt) el.textContent = txt;
}
function addCoins(n) {
  WALLET.coins += n; P.mCoins = (P.mCoins || 0) + n; saveWallet(); updCoins();
  const t = $('coinTag'); t.classList.add('pop'); clearTimeout(addCoins.tm); addCoins.tm = setTimeout(() => t.classList.remove('pop'), 220);
}
function renderChip() {
  const ri = rankIdx(); if (!$('pcName')) return;
  $('pcRank').textContent = RANKS[ri].i; $('pcName').textContent = (myClan ? '[' + myClan + '] ' : '') + playerName;
  let lv = 1; for (const k of Object.keys(WEAPONS)) lv = Math.max(lv, wLevel(k));
  $('pcSub').textContent = prestigeTag() + 'Lv ' + plLevel() + ' · ' + RANKS[ri].n + ' · S' + SEASON + ' tier ' + bpTier();
  $('pcCoins').textContent = '◎ ' + WALLET.coins.toLocaleString();
  try { if (CLOUD.user) $('pcName').textContent = playerName + ' ☁️'; } catch (e) {}
}
function updCoins() { try { renderChip(); } catch (e) {} const t = $('coinTag'); if (t) t.textContent = '◎ ' + WALLET.coins.toLocaleString() + ' coins'; const sc = $('shopCoins'); if (sc) sc.textContent = WALLET.coins.toLocaleString(); }
function updHud() {
  const hp = P.alive && P.hp > 0 ? Math.max(1, Math.ceil(P.hp)) : 0;
  hud.hp.style.width = hp + '%'; hud.hpNum.textContent = hp;
  hud.hp.style.background = P.hp > 60 ? 'linear-gradient(90deg, #5fc95a, #b8e86a)' : P.hp > 30 ? 'linear-gradient(90deg, #e0a030, #f2d050)' : 'linear-gradient(90deg, #d8352a, #f06a4a)';
  hud.ammo.innerHTML = snowb && mode === 'tdm' ? '∞' : P.ammo + '<small> / ' + (P.res || 0) + '</small>';
  hud.wName.textContent = (snowb && mode === 'tdm' ? 'Snowball' : W().name + (isForged(P.w) ? ' MK II ⚡' : bpActive(P.w) ? ' “' + BP_DEFS[P.w].n + '”' : '')) + (canSwap() && secondary !== loadout ? (P.w === loadout ? ' · 1' : ' · 2') : '');
  try { updSwapBtn(); } catch (e) {}
  hud.reload.textContent = P.reloading > 0 ? 'RELOADING' : P.ammo === 0 && !(P.res > 0) ? 'NO AMMO' : P.ammo === 0 ? 'RELOAD' : P.ammo <= magOf(P.w) * 0.25 && !(P.res > 0) ? 'LAST MAG' : P.ammo <= magOf(P.w) * 0.25 ? 'LOW AMMO' : '';
  if (mode === 'siege') { hud.score.textContent = score.toLocaleString(); hud.wave.textContent = wave; }
  else { hud.score.textContent = P.kills; hud.kd.textContent = 'Deaths ' + P.matchDeaths; }
}
function addWeaponKill() {
  const w = P.w; if (!WEAPONS[w]) return;
  const before = wLevel(w); WL[w] = (WL[w] || 0) + 1; store.set('wlv', WL);
  const after = wLevel(w);
  if (after > before) {
    const un = Object.entries(CAMOS).filter(([k, d]) => d.lvl === after).map(([k, d]) => d.name + ' camo');
    banner(WEAPONS[w].name.toUpperCase() + ' · LEVEL ' + after, un.length ? 'Unlocked ' + un.join(', ') : (after >= WLV_MAX ? 'Max level' : 'Weapon level up'), 3);
  }
}
function addXP(n, why) {
  if (!(n > 0)) return;
  n = Math.round(n * (BP.premium ? 1.25 : 1));
  { const lb = plLevel(); C.xpTotal = (C.xpTotal || 0) + n; saveC(); const la = plLevel(); if (la > lb) setTimeout(() => banner('LEVEL ' + la, la >= MAX_LV ? (C.prestige < MAX_PRESTIGE ? 'Max level! Prestige from the Career tab' : 'Max level') : 'Player level up', 2.5), 900); }
  const before = bpTier(); BP.xp += n; store.set('pass', BP); savePassBest();
  const after = bpTier();
  if (after > before) {
    let got = [];
    for (let t = before + 1; t <= after; t++) if (BP_REWARDS[t]) { got.push(rewardName(BP_REWARDS[t])); if (BP_REWARDS[t][0] === 'coins') addCoins(BP_REWARDS[t][1]); }
    banner('TIER ' + after, got.length ? 'Unlocked ' + got.join(', ') : 'Battle pass rank up', 3);
    if (BP_REWARDS[after] && BP_REWARDS[after][0] === 'title' && !myTitle) { myTitle = BP_REWARDS[after][1]; store.set('title', myTitle); }
    if (after >= BP_TIERS && before < BP_TIERS && BP.premium && PREM_W) banner(WEAPONS[PREM_W].name.toUpperCase() + ' UNLOCKED', 'Your Premium pass reward is in the Loadout tab', 4);
  }
}
function banner(text, sub, t = 2) { hud.banner.textContent = text; if (sub) { const s = document.createElement('small'); s.textContent = sub; hud.banner.appendChild(s); } bannerT = t; }
/* ---------- haptics ---------- */
const HAPTIC = { tap: 8, fire: 10, hit: 15, kill: [18, 40, 28], hurt: 45, boom: [70, 30, 90], streak: [30, 50, 30, 50, 60] };
let hapT = 0, hapSwitch = null;
const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
function haptic(kind, inGesture) {
  if (!S.haptics) return;
  const now = performance.now(); if (now - hapT < (kind === 'fire' ? 70 : 35)) return; hapT = now;
  if (canVibrate) { try { navigator.vibrate(HAPTIC[kind] || 10); } catch (e) {} return; }
  if (inGesture) { // iPhone (iOS 18+): toggling a hidden switch makes the system play a tap
    try { if (!hapSwitch) { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.setAttribute('switch', ''); l.appendChild(c); l.style.cssText = 'position:fixed;left:-99px;top:-99px;opacity:0;pointer-events:none'; document.body.appendChild(l); hapSwitch = l; } hapSwitch.click(); } catch (e) {}
  }
}
function hitMarker(kind) { if (kind === 'kill') haptic('kill'); else haptic('hit'); hud.hit.className = kind || ''; hitT = kind === 'kill' ? 0.3 : 0.12;
  if (kind === 'kill') { const x = $('killX'); if (x) { x.classList.remove('go'); void x.offsetWidth; x.classList.add('go'); } try { tone(180, 0.12, 'sine', 0.12, 90); tone(1200, 0.06, 'triangle', 0.06, null, 0.04); } catch (e) {} } }
// v142: hit feedback: blood mist / dust puffs where bullets land
const PUFF = { pool: [], i: 0, tex: null };
function hitPuff(pos, color, sc = 1) {
  if (lowQ() && Math.random() < 0.5) return;
  if (!PUFF.tex) PUFF.tex = canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  for (let k = 0; k < 3; k++) {
    let p = PUFF.pool[PUFF.i]; if (!p) { p = { sp: new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF.tex, transparent: true, depthWrite: false })), life: 0 }; scene.add(p.sp); PUFF.pool[PUFF.i] = p; }
    PUFF.i = (PUFF.i + 1) % 30;
    p.sp.material.color.setHex(color); p.sp.position.set(pos.x + (Math.random() - .5) * 0.15, pos.y + (Math.random() - .5) * 0.15, pos.z + (Math.random() - .5) * 0.15);
    p.life = p.max = 0.35 + Math.random() * 0.2; p.sc = (0.25 + Math.random() * 0.2) * sc; p.vy = 0.3 + Math.random() * 0.4; p.sp.visible = true;
  }
}
function stepPuffs(dt) { for (const p of PUFF.pool) { if (!p || p.life <= 0) continue; p.life -= dt; const u = 1 - p.life / p.max; p.sp.scale.setScalar(p.sc * (0.6 + u * 2)); p.sp.material.opacity = 0.75 * (1 - u); p.sp.position.y += p.vy * dt; if (p.life <= 0) p.sp.visible = false; } }
const scv = $('scopeCv'), sctx = scv.getContext('2d'); let scopeKey = '';
function drawScope(optic, t){
  const magnified = optic === 'scope' || optic === 'sniper';
  const show = optic && optic !== 'irons' && t > 0.3 && P.alive && state === 'play';
  if (!show){ if (scopeKey){ scv.style.opacity = 0; scopeKey = ''; } return false; }
  const ds = Math.min(window.devicePixelRatio || 1, 2), w = window.innerWidth, h = appH();
  if (scv.width !== Math.round(w*ds) || scv.height !== Math.round(h*ds)){ scv.width = Math.round(w*ds); scv.height = Math.round(h*ds); scopeKey=''; }
  scv.style.opacity = clamp((t - 0.3) / 0.4, 0, 1).toFixed(2);
  const key = optic + w + 'x' + h;
  if (scopeKey === key) return magnified && t > 0.6;
  scopeKey = key;
  const g = sctx, cx = w/2, cy = h/2, m = Math.min(w,h);
  g.setTransform(ds,0,0,ds,0,0); g.clearRect(0,0,w,h);
  const glow=(c,b)=>{ g.shadowColor=c; g.shadowBlur=b; };
  const line=(x1,y1,x2,y2,lw,col='#050505')=>{ g.strokeStyle=col; g.lineWidth=lw; g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); };
  const tube=r=>{
    g.fillStyle='#000'; g.beginPath(); g.rect(0,0,w,h); g.arc(cx,cy,r,0,Math.PI*2,true); g.fill();
    const eg=g.createRadialGradient(cx,cy,r*0.7,cx,cy,r); eg.addColorStop(0,'rgba(0,0,0,0)'); eg.addColorStop(0.86,'rgba(0,0,0,0.3)'); eg.addColorStop(1,'rgba(0,0,0,0.96)');
    g.fillStyle=eg; g.beginPath(); g.arc(cx,cy,r,0,7); g.fill();
    g.fillStyle='rgba(120,150,120,0.05)'; g.beginPath(); g.arc(cx,cy,r,0,7); g.fill();
    g.strokeStyle='#15110c'; g.lineWidth=m*0.03; g.beginPath(); g.arc(cx,cy,r+m*0.013,0,7); g.stroke();
    g.fillStyle='rgba(255,255,255,0.06)'; g.beginPath(); g.arc(cx,cy,r*0.95,Math.PI*1.08,Math.PI*1.5); g.arc(cx,cy,r*0.82,Math.PI*1.5,Math.PI*1.08,true); g.fill();
  };
  if (optic === 'scope' || optic === 'sniper'){
    const r = m * (optic==='sniper'?0.46:0.42); tube(r);
    line(cx-r,cy,cx+r,cy,1.4); line(cx,cy-r,cx,cy+r,1.4);
    line(cx-r,cy,cx-r*0.42,cy,6); line(cx+r*0.42,cy,cx+r,cy,6); line(cx,cy+r*0.42,cx,cy+r,6); line(cx,cy-r,cx,cy-r*0.42,6);
    g.fillStyle='#050505';
    for (let k=1;k<=4;k++){ const d=r*0.09*k; [[d,0],[-d,0],[0,d],[0,-d]].forEach(([dx,dy])=>{ g.beginPath(); g.arc(cx+dx,cy+dy,2.4,0,7); g.fill(); }); }
    if (optic==='sniper'){
      g.font='600 10px monospace'; g.textAlign='left';
      [1,2,3].forEach(k=>{ const y=cy+r*0.09*k; line(cx-r*0.05*(1+k*0.3),y,cx+r*0.05*(1+k*0.3),y,1.2); g.fillStyle='#8a8a8a'; g.fillText(String(k*200), cx+r*0.06*(1+k*0.3)+4, y+3); g.fillStyle='#050505'; });
      glow('#ff3b1f',8); g.fillStyle='#ff3b2a'; g.beginPath(); g.arc(cx,cy,2.2,0,7); g.fill(); glow('transparent',0);
    }
  } else if (optic === 'holo'){
    const ww=m*0.6, wh=m*0.42, x0=cx-ww/2, y0=cy-wh/2, rr=m*0.05, fw=m*0.05;
    const rrect=(x,y,a,b,rad)=>{ g.beginPath(); g.moveTo(x+rad,y); g.arcTo(x+a,y,x+a,y+b,rad); g.arcTo(x+a,y+b,x,y+b,rad); g.arcTo(x,y+b,x,y,rad); g.arcTo(x,y,x+a,y,rad); g.closePath(); };
    g.fillStyle='#14110c'; rrect(x0-fw,y0-fw,ww+fw*2,wh+fw*2,rr*1.6); g.fill();
    g.globalCompositeOperation='destination-out'; rrect(x0,y0,ww,wh,rr); g.fill(); g.globalCompositeOperation='source-over';
    g.fillStyle='rgba(120,180,200,0.05)'; rrect(x0,y0,ww,wh,rr); g.fill();
    g.strokeStyle='#2a241b'; g.lineWidth=2; rrect(x0,y0,ww,wh,rr); g.stroke();
    glow('#ff2a1a',12); g.strokeStyle='#ff4a2e'; g.lineWidth=Math.max(2,m*0.004);
    const rc=m*0.07; for (let q=0;q<4;q++){ const a=q*Math.PI/2+Math.PI/4; g.beginPath(); g.arc(cx,cy,rc,a-0.6,a+0.6); g.stroke(); }
    g.fillStyle='#ff4a2e'; g.beginPath(); g.arc(cx,cy,Math.max(2,m*0.004),0,7); g.fill(); glow('transparent',0);
  } else if (optic === 'reddot'){
    const r=m*0.26;
    g.strokeStyle='#15110c'; g.lineWidth=m*0.06; g.beginPath(); g.arc(cx,cy,r+m*0.03,0,7); g.stroke();
    g.strokeStyle='#2a241b'; g.lineWidth=2; g.beginPath(); g.arc(cx,cy,r,0,7); g.stroke();
    const eg=g.createRadialGradient(cx,cy,r*0.72,cx,cy,r); eg.addColorStop(0,'rgba(0,0,0,0)'); eg.addColorStop(1,'rgba(0,0,0,0.4)'); g.fillStyle=eg; g.beginPath(); g.arc(cx,cy,r,0,7); g.fill();
    glow('#ff2a1a',14); g.fillStyle='#ff4a2e'; g.beginPath(); g.arc(cx,cy,Math.max(2.5,m*0.006),0,7); g.fill(); glow('transparent',0);
  }
  return magnified && t > 0.6;
}
const dmgDir = $('dmgDir'); let dmgDirT = 0, dmgAng = 0;
function showDmgDir(x, z) { dmgAng = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); dmgDirT = 1.1; }

/* =========================================================
   DRONE HOLDOUT (solo)
   ========================================================= */
let score = 0, wave = 0, toSpawn = 0, spawnTimer = 0, betweenWaves = 0;
const enemies = [], shots = [], pickups = [];
const droneBody = new THREE.OctahedronGeometry(0.5, 0), droneArm = new THREE.BoxGeometry(1.5, 0.05, 0.1), rotorGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.02, 14), eyeGeo = new THREE.SphereGeometry(0.1, 10, 8), shotGeo = new THREE.SphereGeometry(0.1, 8, 6);
const shotMat = new THREE.MeshBasicMaterial({ color: 0xff6040, toneMapped: false });
const droneMetal = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.45, metalness: 0.7 });
const rotorMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.45 });
function makeDrone(kind) {
  const fast = kind === 'fast', heavy = kind === 'heavy';
  const color = fast ? 0xffb347 : heavy ? 0xb46cff : 0xff3b2f;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.4, metalness: 0.7, emissive: 0x000000 });
  const b = new THREE.Mesh(droneBody, mat); b.scale.y = 0.55;
  const a1 = new THREE.Mesh(droneArm, droneMetal), a2 = new THREE.Mesh(droneArm, droneMetal); a2.rotation.y = Math.PI / 2;
  const rotors = [[0.72, 0], [-0.72, 0], [0, 0.72], [0, -0.72]].map(([x, z]) => { const r = new THREE.Mesh(rotorGeo, rotorMat); r.position.set(x, 0.08, z); return r; });
  const eye = new THREE.Mesh(eyeGeo, new THREE.MeshBasicMaterial({ color, toneMapped: false })); eye.position.z = 0.4;
  g.add(b, a1, a2, eye, ...rotors);
  const s = heavy ? 1.45 : fast ? 0.8 : 1; g.scale.setScalar(s); scene.add(g);
  g.traverse(o => { o.castShadow = true; });
  const e = { kind: 'drone', g, mat, color, rotors, hp: (heavy ? 130 : fast ? 22 : 44) + 22 * Math.floor(wave / 4),
    speed: (fast ? 6.2 : heavy ? 2.3 : 3.6) + wave * 0.08, radius: 0.6 * s, fireRate: heavy ? 1.3 : fast ? 2.6 : 2.0,
    cd: 1 + Math.random() * 2, flash: 0, t: Math.random() * 10, hover: 1.6 + Math.random() * 0.8, points: heavy ? 300 : fast ? 150 : 100, strafe: Math.random() < 0.5 ? 1 : -1 };
  g.traverse(o => { o.userData.ent = e; o.userData.part = 'body'; });
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2;
    g.position.set(clamp(Math.cos(a) * (HALF - 8), -HALF + 2, HALF - 2), e.hover, clamp(Math.sin(a) * (HALF - 8), -HALF + 2, HALF - 2));
    if (!insideSolid(g.position) && g.position.distanceTo(P.pos) > 16) break;
  }
  enemies.push(e);
}
/* ---------- pickup models: medkit (health) and ammo can, used in every mode ---------- */
const PKM = (() => {
  const med = canvasTex(128, 128, (g, s) => { g.fillStyle = '#eef0ea'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    g.fillStyle = '#d42a24'; g.fillRect(s * 0.38, s * 0.14, s * 0.24, s * 0.72); g.fillRect(s * 0.14, s * 0.38, s * 0.72, s * 0.24); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 4; g.strokeRect(2, 2, s - 4, s - 4); });
  const ammo = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#4a5530'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 900; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    g.fillStyle = '#e8c33a'; g.fillRect(0, h * 0.68, w, h * 0.1); g.font = 'bold 52px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AMMO', w / 2, h * 0.38); g.font = 'bold 16px monospace'; g.fillText('5.56 · LINKED', w / 2, h * 0.88); });
  med.wrapS = med.wrapT = ammo.wrapS = ammo.wrapT = THREE.ClampToEdgeWrapping;
  return { medMat: new THREE.MeshStandardMaterial({ map: med, roughness: 0.6 }), ammoMat: new THREE.MeshStandardMaterial({ map: ammo, roughness: 0.75, metalness: 0.2 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x2a2e24, roughness: 0.6, metalness: 0.5 }), brass: new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.9 }),
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), ring: new THREE.RingGeometry(0.42, 0.5, 32),
    glowG: new THREE.MeshBasicMaterial({ color: 0x5fe35f, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
    glowY: new THREE.MeshBasicMaterial({ color: 0xf2c84b, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }) };
})();
function pkPart(g, geo, mat, x, y, z, sx, sy, sz) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; }
function makeMedkit() { // white case, red cross on every side, dark handle, green glow ring underneath
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  pkPart(body, PKM.box, PKM.medMat, 0, 0, 0, 0.46, 0.3, 0.34); pkPart(body, PKM.box, PKM.trim, 0, 0, 0, 0.47, 0.03, 0.35);
  pkPart(body, PKM.box, PKM.trim, 0, 0.19, 0, 0.2, 0.03, 0.04); pkPart(body, PKM.box, PKM.trim, -0.09, 0.165, 0, 0.025, 0.05, 0.04); pkPart(body, PKM.box, PKM.trim, 0.09, 0.165, 0, 0.025, 0.05, 0.04);
  const ring = new THREE.Mesh(PKM.ring, PKM.glowG); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.33; g.add(ring); g.userData.body = body; return g;
}
function makeAmmoBox(glow = true) { // olive ammo can with stencil, lid latch, brass rounds on top, gold glow ring
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  pkPart(body, PKM.box, PKM.ammoMat, 0, 0, 0, 0.46, 0.26, 0.24); pkPart(body, PKM.box, PKM.trim, 0, 0.14, 0, 0.48, 0.03, 0.26); pkPart(body, PKM.box, PKM.trim, 0.2, 0.08, 0.125, 0.05, 0.08, 0.015);
  for (let k = 0; k < 5; k++) { const r = pkPart(body, PKM.cyl, PKM.brass, -0.14 + k * 0.07, 0.2, 0, 0.014, 0.09, 0.014); r.rotation.z = 0.15; }
  if (glow) { const ring = new THREE.Mesh(PKM.ring, PKM.glowY); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.18; g.add(ring); }
  g.userData.body = body; return g;
}
function dropPickup(pos) {
  const m = makeMedkit(); m.position.set(pos.x, 0.35, pos.z); scene.add(m); pickups.push({ m, life: 20, id: COOP.zid++ });
}
function oldDropPickup(pos) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.3), new THREE.MeshStandardMaterial({ color: 0x3d4a33, emissive: 0x2f6b2a, emissiveIntensity: 0.6 }));
  m.position.set(pos.x, 0.4, pos.z); scene.add(m); pickups.push({ m, life: 15 });
}
function killDrone(e) {
  spark(e.g.position, e.color, 18); sfx.kill(); hitMarker('kill');
  score += e.points * (1 + Math.floor(wave / 5)); addXP(12); addWeaponKill(); addCoins(4); onMyKill(false); salvageDrop(e.g.position.x, e.g.position.z, hasPerk('salvager'));
  if (Math.random() < 0.25) dropPickup(e.g.position);
  scene.remove(e.g); enemies.splice(enemies.indexOf(e), 1); updHud();
}
function pickKind() { const r = Math.random(); if (wave >= 3 && r < 0.15 + wave * 0.01) return 'heavy'; if (wave >= 2 && r < 0.45) return 'fast'; return 'basic'; }
function stepSiege(dt) {
  if (rng) { stepRange(dt); return; }
  if (toSpawn === 0 && enemies.length === 0) { betweenWaves -= dt; if (betweenWaves <= 0) { if (wave > 0) { addXP(30); dailyProgress('waves', 1); P.nades = Math.min(nadesPerLife() + 1, (P.nades || 0) + 1); updNade(); } wave++; toSpawn = 3 + wave * 2; spawnTimer = 0; banner('WAVE ' + wave, 'Drones inbound'); updHud(); betweenWaves = 3; } }
  if (toSpawn > 0) { spawnTimer -= dt; if (spawnTimer <= 0 && enemies.length < 6 + wave) { makeDrone(pickKind()); toSpawn--; spawnTimer = Math.max(0.35, 1.4 - wave * 0.08); } }
  for (const e of enemies) {
    e.t += dt; const g = e.g;
    tmpV.set(P.pos.x - g.position.x, 0, P.pos.z - g.position.z);
    const dist = tmpV.length(); tmpV.normalize();
    const want = dist > 10 ? 1 : dist < 5 ? -0.6 : 0;
    g.position.x += (tmpV.x * want - tmpV.z * e.strafe * 0.6) * e.speed * dt;
    g.position.z += (tmpV.z * want + tmpV.x * e.strafe * 0.6) * e.speed * dt;
    if (Math.random() < dt * 0.3) e.strafe *= -1;
    const bx = g.position.x, bz = g.position.z; collide(g.position, e.radius);
    if ((bx - g.position.x) ** 2 + (bz - g.position.z) ** 2 > 1e-6 && Math.random() < dt * 3) e.strafe *= -1;
    for (const o of enemies) { if (o === e) continue; const dx = g.position.x - o.g.position.x, dz = g.position.z - o.g.position.z, d = Math.hypot(dx, dz), m = e.radius + o.radius; if (d > 0 && d < m) { g.position.x += dx / d * (m - d) * 0.5; g.position.z += dz / d * (m - d) * 0.5; } }
    g.position.y = e.hover + Math.sin(e.t * 2) * 0.15;
    g.lookAt(P.pos.x, 1.4, P.pos.z);
    e.rotors.forEach(r => { r.rotation.y += dt * 40; });
    e.flash = Math.max(0, e.flash - dt); e.mat.emissive.setHex(e.flash > 0 ? 0x555555 : 0x000000);
    e.cd -= dt;
    if (e.cd <= 0) {
      e.cd = e.fireRate * (0.7 + Math.random() * 0.6);
      if (dist < 34 && !losBlocked(g.position.x, g.position.z, P.pos.x, P.pos.z)) {
        tmpV2.set(P.pos.x, 1.3, P.pos.z).sub(g.position).normalize();
        const m = new THREE.Mesh(shotGeo, shotMat); m.position.copy(g.position).addScaledVector(tmpV2, e.radius + 0.2); scene.add(m);
        shots.push({ m, v: tmpV2.clone().multiplyScalar(14 + wave * 0.3), life: 4, dmg: e.points >= 300 ? 18 : 10, ox: g.position.x, oz: g.position.z });
        if (dist < 24) sfx.drone();
      }
    }
    if (dist < e.radius + 0.6) { siegeHurt(20 * dt); if (state !== 'play') return; }
  }
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.m.position.addScaledVector(s.v, dt); s.life -= dt; const p = s.m.position;
    const dx = p.x - P.pos.x, dz = p.z - P.pos.z, top = P.crouch || P.slideT > 0 ? 1.3 : 1.85;
    if (dx * dx + dz * dz < 0.25 && p.y < top && p.y > 0.1) { scene.remove(s.m); shots.splice(i, 1); siegeHurt(s.dmg, s.ox, s.oz); if (state !== 'play') return; continue; }
    if (s.life <= 0 || insideSolid(p) || p.y < 0) { if (s.life > 0) spark(p, 0xff6040, 3); scene.remove(s.m); shots.splice(i, 1); }
  }
  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i]; pk.life -= dt; pk.m.rotation.y += dt * 1.5;
    const near = Math.hypot(pk.m.position.x - P.pos.x, pk.m.position.z - P.pos.z) < 1.1;
    if (near && P.hp < 100) { P.hp = Math.min(100, P.hp + 30); sfx.heal(); updHud(); scene.remove(pk.m); pickups.splice(i, 1); }
    else if (pk.life <= 0) { scene.remove(pk.m); pickups.splice(i, 1); }
  }
}
/* =========================================================
   ZOMBIES: endless waves of the undead (solo, built on the Holdout engine)
   ========================================================= */
let zmb = false, zmbAtmo = false, zDouble = 0;
const POWS = [];
const ZM = { skins: [0x7a9a5a, 0x8aa070, 0x6a8a6a, 0x9aa080].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })),
  cloth: [0x3a3020, 0x2a3040, 0x40302a, 0x30302a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 })),
  eye: new THREE.MeshBasicMaterial({ color: 0xffe040, toneMapped: false }), bossEye: new THREE.MeshBasicMaterial({ color: 0xff2010, toneMapped: false }), blood: new THREE.MeshStandardMaterial({ color: 0x5a0a08, roughness: 0.8 }) };
function zSpawnPoint() {
  const tg = coopTargets(), c = tg[Math.random() * tg.length | 0] || { x: P.pos.x, z: P.pos.z };
  for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 18, x = clamp(c.x + Math.cos(a) * d, -HALF + 2, HALF - 2), z = clamp(c.z + Math.sin(a) * d, -HALF + 2, HALF - 2);
    if (!insideSolid({ x, z }, 0.8) && tg.every(t => Math.hypot(x - t.x, z - t.z) > 14)) return { x, z }; }
  return randomOpenPoint();
}
function makeZombie(rep) {
  const R = wave, g = new THREE.Group(), skin = ZM.skins[rep ? rep.id % 4 : Math.random() * 4 | 0], cloth = ZM.cloth[rep ? (rep.id >> 2) % 4 : Math.random() * 4 | 0];
  const runner = rep ? !!rep.r : R >= 4 && Math.random() < Math.min(0.45, 0.08 + R * 0.03);
  const e = { kind: 'zombie', g, hp: 60 + 45 * R, speed: (runner ? 1.8 : 1) * Math.min(4.2, 1.5 + R * 0.22) * (0.85 + Math.random() * 0.3), radius: 0.42, aimY: 1.3, cd: 0.5, t: Math.random() * 9, flash: 0, strafe: Math.random() < 0.5 ? 1 : -1, stuck: 0, runner };
  const part = (geo, mat, parent, x, y, z, sx, sy, sz, p = 'body') => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.userData.ent = e; m.userData.part = p; parent.add(m); return m; };
  const hipL = new THREE.Group(), hipR = new THREE.Group(); hipL.position.set(-0.11, 0.88, 0); hipR.position.set(0.11, 0.88, 0); g.add(hipL, hipR);
  [hipL, hipR].forEach(h => { part(SG2.box, cloth, h, 0, -0.22, 0, 0.17, 0.45, 0.19, 'leg'); part(SG2.box, cloth, h, 0, -0.62, 0, 0.15, 0.4, 0.17, 'leg'); part(SG2.box, skin, h, 0, -0.85, -0.04, 0.15, 0.08, 0.24, 'leg'); });
  const up = new THREE.Group(); up.position.y = 0.9; up.rotation.x = 0.25; g.add(up);
  part(SG2.box, cloth, up, 0, 0.3, 0, 0.46, 0.56, 0.25); part(SG2.box, ZM.blood, up, 0.08, 0.25, -0.13, 0.14, 0.18, 0.02);
  part(SG2.sph, skin, up, 0, 0.74, -0.02, 0.15, 0.17, 0.15, 'head'); part(SG2.sph, ZM.eye, up, -0.05, 0.76, -0.14, 0.025, 0.02, 0.02, 'head'); part(SG2.sph, ZM.eye, up, 0.05, 0.76, -0.14, 0.025, 0.02, 0.02, 'head');
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.29, 0.52, 0); armR.position.set(0.29, 0.52, 0); up.add(armL, armR);
  [armL, armR].forEach(a => { part(SG2.box, cloth, a, 0, 0, -0.16, 0.12, 0.12, 0.32); part(SG2.box, skin, a, 0, 0, -0.43, 0.1, 0.1, 0.26); });
  armL.rotation.x = -0.2; armR.rotation.x = -0.1;
  Object.assign(e, { hipL, hipR, armL, armR, up });
  const sp = rep ? { x: rep.x, z: rep.z } : zSpawnPoint(); g.position.set(sp.x, -1.6, sp.z); e.rise = 1; // climbs out of the ground
  e.zid = rep ? rep.id : COOP.zid++; if (rep) { e.rep = true; e.rise = rep.rs; g.position.y = -1.6 * rep.rs; }
  scene.add(g); enemies.push(e); return e;
}
function zPts(n) { score += n * (zDouble > 0 ? 2 : 1); updHud(); updZBuy(); }
function hitZombie(e, dmg, head) {
  if (e.rep && COOP.on && !COOP.host) { COOP.zd[e.zid] = Math.round((COOP.zd[e.zid] || 0) + dmg); if (head) COOP.zh[e.zid] = 1; e.flash = 0.08; zPts(10); if (head) sfx.head(); else sfx.hit(); hitMarker(head ? 'head' : ''); return; }
  e.hp -= dmg; e.flash = 0.08; zPts(10);
  if (e.hp <= 0) killZombie(e, head); else { if (head) sfx.head(); else sfx.hit(); hitMarker(head ? 'head' : ''); }
}
function killZombie(e, head, by) {
  if (!enemies.includes(e)) return;
  if (e.rep && COOP.on && !COOP.host) { dmgEnemy(e, 9999); return; }
  spark(new THREE.Vector3(e.g.position.x, 1.2, e.g.position.z), 0x6a1010, 16);
  if (by && COOP.on) { COOP.kl.push([++COOP.kseq, by, head ? 1 : 0]); if (COOP.kl.length > 30) COOP.kl.shift(); }
  if (e.final) zEggReward();
  if (e.boss && !(by && COOP.on)) { zPts(1000); banner('BOSS DOWN', '+1,000 points', 3); addCoins(100); }
  else if (e.boss && by && COOP.on) COOP.kl[COOP.kl.length - 1].push(1);
  if (!(by && COOP.on)) { try { sfx.kill(); noise(0.4, 0.15, 300); } catch (er) {} hitMarker('kill');
  C.zKills = (C.zKills || 0) + 1; zPts(head ? 100 : 60); addXP(12); addWeaponKill(); addCoins(4); onMyKill(!!head); if (hasPerk('salvager')) salvageDrop(e.g.position.x, e.g.position.z); }
  if (Math.random() < 0.06) zDropPower(e.g.position);
  else if (Math.random() < (P.hp < 60 ? 0.14 : 0.07)) dropPickup(e.g.position);
  scene.remove(e.g); enemies.splice(enemies.indexOf(e), 1);
}
function killEnemy(e) { if (e.kind === 'zombie') killZombie(e, false); else killDrone(e); }
const POW_TYPES = { ammo: { n: 'FULL AMMO', c: 0x5fe35f }, double: { n: '2X POINTS', c: 0xf2c84b }, blast: { n: 'BLAST', c: 0xff5a3a } };
function zDropPower(pos) {
  const keys = Object.keys(POW_TYPES), k = keys[Math.random() * keys.length | 0], t = POW_TYPES[k];
  let m; if (k === 'ammo') { m = makeAmmoBox(); m.scale.setScalar(1.3); } else m = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), new THREE.MeshBasicMaterial({ color: t.c, toneMapped: false }));
  m.position.set(pos.x, 1, pos.z); scene.add(m);
  POWS.push({ m, k, life: 25, id: COOP.zid++ });
}
function zPickup(k) {
  banner(POW_TYPES[k].n, k === 'ammo' ? 'Max ammo and grenades' : k === 'double' ? 'Double points for 30 seconds' : 'Every zombie nearby is gone', 2);
  try { tone(660, 0.12, 'triangle', 0.14); tone(990, 0.2, 'triangle', 0.12, null, 0.1); } catch (e) {}
  if (k === 'ammo') { P.ammo = magOf(P.w); P.res = reserveOf(P.w); P.reloading = 0; P.nades = nadesPerLife() + 1; updNade(); updHud(); }
  else if (k === 'double') zDouble = 30;
  else { for (const e of [...enemies]) if (Math.hypot(e.g.position.x - P.pos.x, e.g.position.z - P.pos.z) < 45) { explosionFX(e.g.position.x, 0, e.g.position.z, 0.6); killZombie(e, false); } zPts(400); }
}
function updZBuy() { const b = $('zBuy'); if (!b) return; const it = zmb ? zNear() : null, cost = it ? it.cost : 1500;
  b.classList.toggle('off', score < cost); b.querySelector('span').textContent = it ? it.short : 'CRATE'; b.querySelector('small').textContent = '◎ ' + cost.toLocaleString();
  const pr = $('zPrompt'); if (pr) { pr.hidden = !it || state !== 'play'; if (it) pr.textContent = (isTouch ? 'Tap ' + it.short : 'B') + ' · ' + it.label + ' · ◎ ' + cost.toLocaleString() + (score < cost ? ' (not enough points)' : ''); } }
function zBuyGun() {
  if (zmb && state === 'play' && P.alive && zInteract()) return;
  if (!zmb || state !== 'play' || !P.alive || score < 1500) return;
  score -= 1500; updHud(); updZBuy();
  const pool = Object.keys(WEAPONS).filter(k => !WEAPONS[k].premium && k !== P.w), k = pool[Math.random() * pool.length | 0];
  equip(k); banner('MYSTERY CRATE', 'You got the ' + WEAPONS[k].name + '!', 2.2);
  try { for (let i = 0; i < 5; i++) tone(400 + i * 120, 0.08, 'triangle', 0.1, null, i * 0.07); } catch (e) {}
}
function zAtmosphere() { // dark, foggy night on whichever map you picked
  scene.fog.color.setHex(0x0d140f); scene.background.setHex(0x0d140f); scene.fog.near = 10; scene.fog.far = 75;
  sky.material.color.setHex(0x1a2420); sun.intensity = 0.3; sun.color.setHex(0x9ab0a0); hemi.intensity = 0.4; hemi.color.setHex(0x5a7060); renderer.toneMappingExposure = 0.95; zmbAtmo = true;
}
function startZombies() {
  partyAnnounce({ k: 'zmb', r: FOLLOW.room || '' });
  ensureAudio(); leaveBattle(); clearSiege(); POWS.forEach(p => scene.remove(p.m)); POWS.length = 0;
  mode = 'siege'; duel = false; zmb = true; buildMap(selMap); zAtmosphere(); equip('pst');
  Object.assign(P, { yaw: 0, pitch: 0, hp: 100, alive: true, vx: 0, vz: 0, jy: 0, jvy: 0, crouch: false, ads: false, stamina: 100, kick: 0, bloom: 0, prot: 0, lastHurt: 99 });
  P.pos.set(0, 1.6, 9); if (insideSolid(P.pos, 0.6)) { const o = randomOpenPoint(); P.pos.set(o.x, 1.6, o.z); }
  hud.death.hidden = true; zDouble = 0;
  score = 0; wave = 0; betweenWaves = 2; toSpawn = 0; P.nades = nadesPerLife(); updNade(); P.ks = {}; clearKS(); updKS(); P.streak = 0; P.mCoins = 0; scanT = 0;
  state = 'play'; hideMenu(); updHud(); updZBuy(); lockPointer();
  banner('ZOMBIES · ' + MAPS[curMap].name.toUpperCase(), 'You start with a pistol. Earn points and open the Mystery Crate (◎ 1,500) for a better gun.', 4);
  P.downed = false; P.out = false; P.brew = false; P.forged = {}; try { zSetup(); } catch (e) {} coopJoin(); try { if (S.voice !== 'off') vcApply(); } catch (e) {}
}
function stepZombies(dt) {
  if (COOP.on) { coopTick(dt); if (state !== 'play') return; if (!COOP.host) { coopClientStep(dt); return; } }
  if (toSpawn === 0 && enemies.length === 0) { betweenWaves -= dt; if (betweenWaves <= 0) {
    coopWaveStart(wave + 1);
    if (wave > 0) { addXP(40); dailyProgress('waves', 1); P.nades = Math.min(nadesPerLife() + 1, (P.nades || 0) + 1); updNade(); }
    wave++; toSpawn = 5 + wave * 3; spawnTimer = 0; if (wave % 10 === 0) try { zBoss(); } catch (e) {} banner('WAVE ' + wave, wave === 1 ? 'They are coming…' : 'Zombies get tougher and faster', 2.5);
    try { tone(110, 1.2, 'sawtooth', 0.06, 70); tone(82, 1.4, 'sine', 0.12, 55, 0.2); } catch (e) {} updHud(); } }
  if (toSpawn > 0) { spawnTimer -= dt; if (spawnTimer <= 0 && enemies.length < Math.min(24, 8 + wave)) { makeZombie(); toSpawn--; spawnTimer = Math.max(0.4, 1.6 - wave * 0.08); if (toSpawn === 0) betweenWaves = 6; } }
  if (zDouble > 0) { zDouble -= dt; $('zPow').hidden = false; $('zPow').textContent = '2X POINTS · ' + Math.ceil(zDouble) + 's'; } else if (!$('zPow').hidden) $('zPow').hidden = true;
  for (const e of enemies) {
    if (e.kind !== 'zombie') continue;
    e.t += dt; const g = e.g;
    if (e.rise > 0) { e.rise = Math.max(0, e.rise - dt * 0.9); g.position.y = -1.6 * e.rise; continue; }
    const tgt = coopNearest(g.position.x, g.position.z);
    const dx = tgt.x - g.position.x, dz = tgt.z - g.position.z, dist = Math.hypot(dx, dz) || 1, ux = dx / dist, uz = dz / dist;
    const mv = dist > 1.0 && !tgt.none ? 1 : 0, ox = g.position.x, oz = g.position.z;
    let mx = ux, mz = uz; if (e.stuck > 0.25) { mx = -uz * e.strafe; mz = ux * e.strafe; }
    g.position.x += mx * e.speed * mv * dt; g.position.z += mz * e.speed * mv * dt;
    collide(g.position, e.radius);
    for (const o of enemies) { if (o === e || o.rise > 0) continue; const ddx = g.position.x - o.g.position.x, ddz = g.position.z - o.g.position.z, d = Math.hypot(ddx, ddz), m = e.radius + o.radius; if (d > 0 && d < m) { g.position.x += ddx / d * (m - d) * 0.5; g.position.z += ddz / d * (m - d) * 0.5; } }
    const moved = Math.hypot(g.position.x - ox, g.position.z - oz);
    if (mv && moved < e.speed * dt * 0.3) { e.stuck += dt; if (e.stuck > 1.2) { e.strafe *= -1; e.stuck = 0.3; } } else e.stuck = Math.max(0, e.stuck - dt);
    g.rotation.y = Math.atan2(-dx, -dz);
    const sw = Math.sin(e.t * e.speed * 2.6) * 0.5 * mv; e.hipL.rotation.x = sw; e.hipR.rotation.x = -sw; e.up.rotation.z = Math.sin(e.t * 1.7) * 0.08;
    e.armL.rotation.x = -0.2 + Math.sin(e.t * 3) * 0.15; e.armR.rotation.x = -0.1 - Math.sin(e.t * 3) * 0.15;
    if (Math.random() < dt * 0.15 && dist < 20) try { tone(70 + Math.random() * 40, 0.6, 'sawtooth', 0.025 * (1 - dist / 20), 50); } catch (er) {}
    e.cd -= dt;
    if (dist < 1.25 && e.cd <= 0 && !tgt.none) { e.cd = 0.9; e.armL.rotation.x = e.armR.rotation.x = -0.9; const dmz = e.boss ? 55 : e.runner ? 22 : 28;
      if (tgt.peer) { COOP.hu[tgt.peer] = (COOP.hu[tgt.peer] || 0) + dmz; } else if (P.alive) { siegeHurt(dmz, g.position.x, g.position.z); if (state !== 'play') return; } }
  }
  for (let i = POWS.length - 1; i >= 0; i--) { const pw = POWS[i]; pw.life -= dt; pw.m.rotation.y += dt * 2; pw.m.position.y = 1 + Math.sin(pw.life * 3) * 0.15; pw.m.visible = pw.life > 5 || Math.sin(pw.life * 12) > 0;
    if (Math.hypot(pw.m.position.x - P.pos.x, pw.m.position.z - P.pos.z) < 1.3) { zPickup(pw.k); pw.life = 0; }
    if (pw.life <= 0) { scene.remove(pw.m); POWS.splice(i, 1); } }
  // no health regen in Zombies: only health packs (dropped by zombies) heal you
  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i]; pk.life -= dt; pk.m.rotation.y += dt * 1.5; pk.m.position.y = 0.35 + Math.sin(pk.life * 3) * 0.06; pk.m.visible = pk.life > 4 || Math.sin(pk.life * 12) > 0;
    if (Math.hypot(pk.m.position.x - P.pos.x, pk.m.position.z - P.pos.z) < 1.2 && P.hp < 100) { P.hp = Math.min(100, P.hp + 40); sfx.heal(); banner('HEALTH PACK', '+40 health', 1.2); updHud(); scene.remove(pk.m); pickups.splice(i, 1); }
    else if (pk.life <= 0) { scene.remove(pk.m); pickups.splice(i, 1); }
  }
}
function siegeHurt(dmg, sx, sz) {
  if (S.god && isAdmin()) return;
  if (P.downed || P.out) return;
  if (zmb && P.brew) dmg *= 0.65;
  haptic('hurt');
  if (sx != null) showDmgDir(sx, sz);
  P.lastHurt = 0; P.shake = Math.max(P.shake, 0.25); P.hp -= dmg; hurtT = 0.35; sfx.hurt(); updHud();
  if (P.hp < 1) { P.hp = 0; updHud(); if (zmb && COOP.on && coopMateCount() > 0) coopDown(); else siegeOver(); }
}
function siegeOver() {
  state = 'over';
  const lbl = document.querySelectorAll('#playOver .stats .label');
  if (zmb) { C.bestRound = Math.max(C.bestRound || 0, wave); if (lbl[0]) { lbl[0].textContent = 'Points'; lbl[1].textContent = 'Wave'; } $('overMsg').textContent = COOP.on && Object.keys(COOP.mates).length ? 'Your squad fell on wave ' + wave + '.' : 'The horde got you on wave ' + wave + '.'; try { if (COOP.on && COOP.host) { COOP.go = 1; coopSend(); } } catch (e) {} $('zBestChip').textContent = 'Best wave ' + C.bestRound; }
  else { if (lbl[0]) { lbl[0].textContent = 'Score'; lbl[1].textContent = 'Wave'; } $('overMsg').textContent = 'The outpost has fallen.'; }
  if (!C.maps || typeof C.maps !== 'object') C.maps = {}; C.maps[curMap] = (C.maps[curMap] || 0) + 1;
  if (!zmb) { C.bestWave = Math.max(C.bestWave, wave); C.bestScore = Math.max(C.bestScore, score); } C.deaths++; saveC();
  if (!zmb) lbAdd('holdout', { s: score, wv: wave, m: curMap, t: Date.now() }, (a, b) => b.s - a.s || b.wv - a.wv || b.t - a.t);
  $('finalScore').textContent = score.toLocaleString(); $('finalWave').textContent = wave; $('bestScore').textContent = C.bestScore.toLocaleString(); $('finalCoins').textContent = '◎ ' + (P.mCoins || 0);
  showMenu('over');
}
function clearSiege() {
  try { coopLeave(); } catch (e) {}
  clearNades();
  if (missile) { scene.remove(missile.m); missile = null; } scanT = 0; clearKS();
  [...enemies.map(e => e.g), ...shots.map(s => s.m), ...pickups.map(p => p.m), ...POWS.map(p => p.m)].forEach(o => scene.remove(o)); POWS.length = 0; zDouble = 0;
  enemies.length = shots.length = pickups.length = 0;
}

/* =========================================================
   TEAM BATTLE 5v5 (online, bots fill empty slots)
   ========================================================= */
let SCORE_LIMIT = 65, gg = false, ranked = false, dom = false, snd = false, rng = false, kcf = false, hpt = false; // gg = Gun Game (offline free-for-all)
const GG_GUNS = ['smg', 'pdw', 'ar', 'br', 'lmg', 'sg', 'dmr', 'snp', 'rev', 'pst'];
const isFoe = e => gg || br || e.team !== P.team; const TEAM_SIZE = 5; let duel = false;
const BOT_NAMES = { b0: 'Hayes', b1: 'Okafor', b2: 'Lindqvist', b3: 'Moreau', b4: 'Tanaka', r0: 'Vance', r1: 'Petrov', r2: 'Silva', r3: 'Kade', r4: 'Ibarra' };
// big pool of callsigns; every match picks 10 (everyone in the same lobby gets the same names, seeded by the hour)
const BOT_POOL = ['Hayes', 'Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Vance', 'Petrov', 'Silva', 'Kade', 'Ibarra', 'Reyes', 'Novak', 'Brennan', 'Castillo', 'Nakamura', 'Ortega', 'Kowalski', 'Mercer', 'Adeyemi', 'Holt', 'Sato', 'Varga', 'Dalton', 'Rourke', 'Fischer', 'Mendez', 'Kaplan', 'Osei', 'Ward', 'Ivanova',
  'Ghost', 'Viper', 'Rook', 'Blaze', 'Nomad', 'Havoc', 'Reaper', 'Saber', 'Jackal', 'Falcon', 'Frost', 'Raven', 'Specter', 'Talon', 'Wraith', 'Bishop', 'Cobalt', 'Diesel', 'Echo', 'Maverick', 'Onyx', 'Phantom', 'Quill', 'Ranger', 'Striker', 'Titan', 'Vortex', 'Warden', 'Yankee', 'Zulu',
  'Ash', 'Cinder', 'Ember', 'Flint', 'Grit', 'Hex', 'Ion', 'Jinx', 'Kilo', 'Lynx', 'Mako', 'Nyx', 'Odin', 'Pike', 'Rex', 'Scout', 'Tank', 'Volt', 'Wolf', 'Axel', 'Boone', 'Colt', 'Dash', 'Fox', 'Gunner', 'Hawk', 'Jett', 'Knox', 'Maddox', 'Ryker'];
function rollBotNames(seed) {
  let sd = (seed >>> 0) || 1; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const pool = BOT_POOL.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
  Object.keys(BOT_NAMES).forEach((k, i) => { BOT_NAMES[k] = pool[i]; });
}
rollBotNames(Math.floor(Date.now() / 6e5));
const TEAM_COL = { b: 0x6aa8e0, r: 0xe0603f }, TEAM_NAME = { b: 'DELTA', r: 'VIPER' };
const other = t => t === 'b' ? 'r' : 'b';
let room = null, troom = null, myPeer = 'me', lobbyPeers = [];
const T = { gg: {}, ggWin: '', ents: new Map(), bots: [], botMap: {}, isHost: false, hostPeer: null, sc: { b: 0, r: 0 }, ep: 0, win: '', winT: 0, prevWin: '',
  myDm: {}, seenDm: {}, seenHd: {}, hd: {}, hk: {}, lastDeaths: {}, beats: {}, names: {}, kf: [], kfSeq: 0, shownSeq: 0, lastHb: null, sendT: 0, beat: 0, frame: 0, humans: [] };

const SG = { torso: new THREE.BoxGeometry(0.54, 0.64, 0.3), vest: new THREE.BoxGeometry(0.6, 0.44, 0.4), pouch: new THREE.BoxGeometry(0.46, 0.14, 0.1),
  head: new THREE.BoxGeometry(0.24, 0.28, 0.26), helmet: new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), goggles: new THREE.BoxGeometry(0.22, 0.07, 0.04),
  leg: new THREE.BoxGeometry(0.2, 0.78, 0.23), boot: new THREE.BoxGeometry(0.21, 0.12, 0.32), arm: new THREE.BoxGeometry(0.14, 0.52, 0.14), band: new THREE.BoxGeometry(0.155, 0.07, 0.155),
  gun: new THREE.BoxGeometry(0.07, 0.11, 0.8), pack: new THREE.BoxGeometry(0.4, 0.48, 0.18), mark: new THREE.OctahedronGeometry(0.11, 0) };
const vestMat = new THREE.MeshStandardMaterial({ color: 0x2d2f28, roughness: 0.85 });
const fabricTex = canvasTex(128, 128, (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 2) { g.fillStyle = `rgba(255,255,255,${i % 4 ? 0.08 : 0.16})`; g.fillRect(i, 0, 1, s); g.fillStyle = `rgba(0,0,0,${i % 4 ? 0.08 : 0.16})`; g.fillRect(0, i, s, 1); } grain(g, s, s, 1500, 0.15); });
fabricTex.repeat.set(3, 3);
const faceMat = new THREE.MeshStandardMaterial({ color: 0x24231f, bumpMap: fabricTex, bumpScale: 0.004, roughness: 0.95 });
const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1a17, roughness: 0.9 });
const sGunMat = new THREE.MeshStandardMaterial({ color: 0x1d1f21, roughness: 0.5, metalness: 0.6 });
const gogMat = new THREE.MeshStandardMaterial({ color: 0x10161a, roughness: 0.15, metalness: 0.8 });
const camoMat = { b: new THREE.MeshStandardMaterial({ map: camoTex.b, bumpMap: fabricTex, bumpScale: 0.004, roughness: 0.95 }), r: new THREE.MeshStandardMaterial({ map: camoTex.r, bumpMap: fabricTex, bumpScale: 0.004, roughness: 0.95 }) };
const helmMat = { b: new THREE.MeshStandardMaterial({ color: 0x4d5a68, bumpMap: fabricTex, bumpScale: 0.006, roughness: 0.8 }), r: new THREE.MeshStandardMaterial({ color: 0x8c7a58, bumpMap: fabricTex, bumpScale: 0.006, roughness: 0.8 }) }; // helmet with fabric cover
const skinMatCache = new Map();
function skinMats(team, sk, sv) {
  if (sv) { const key = 'v' + sk + team + sv; if (skinMatCache.has(key)) return skinMatCache.get(key); const b = skinMats(team, sk, 0);
    const m = { torso: b.torso, vest: b.vest.clone(), helm: b.helm.clone() };
    if (sv === 1) { m.vest.color.multiplyScalar(0.55); m.helm.color.lerp(new THREE.Color(0x3a3226), 0.6); m.helm.metalness = 0.5; m.helm.roughness = 0.45; }
    else { m.vest.color.setHex(0x0a0a0c); m.helm.color.setHex(0xd8aa48).convertSRGBToLinear(); m.helm.metalness = 0.95; m.helm.roughness = 0.25; m.helm.emissive = new THREE.Color(0x3a2a06); m.helm.emissiveIntensity = 0.6; m.helm.envMapIntensity = 0.9; }
    skinMatCache.set(key, m); return m; }
  const d = SKINS[sk]; if (!d || sk === 'std') return { torso: camoMat[team], vest: vestMat, helm: helmMat[team] };
  const key = sk + team; if (skinMatCache.has(key)) return skinMatCache.get(key);
  const m = {
    torso: d.solid != null ? new THREE.MeshStandardMaterial({ color: d.solid, roughness: 0.9, envMapIntensity: 0.25 }) : new THREE.MeshStandardMaterial({ map: camoTex[team], color: d.tint, roughness: 0.95, envMapIntensity: 0.25 }),
    vest: new THREE.MeshStandardMaterial({ color: d.vest, roughness: d.metal ? 0.5 : 0.85, metalness: d.metal ? 0.4 : 0, envMapIntensity: d.metal ? 0.7 : 0.22 }),
    helm: new THREE.MeshStandardMaterial({ color: d.helm, roughness: d.metal ? 0.3 : 0.7, metalness: d.metal ? 0.85 : 0, envMapIntensity: d.metal ? 0.9 : 0.25, emissive: d.glow || 0x000000, emissiveIntensity: d.glow ? 0.8 : 0 }),
  };
  for (const k of ['torso', 'vest', 'helm']) m[k].color.convertSRGBToLinear();
  skinMatCache.set(key, m); return m;
}
const BOT_SKINS = ['std', 'std', 'desert', 'forest', 'urban', 'arctic', 'crimson', 'shadow'];
function botSkin(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return BOT_SKINS[Math.abs(h) % BOT_SKINS.length]; }
// detailed soldier geometry (shared by every soldier)
const SG2 = { box: (() => { const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), r = 0.16, k = 0.5 - r; // rounded box: softer, more natural shapes
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-k, Math.min(k, v.x)), Math.max(-k, Math.min(k, v.y)), Math.max(-k, Math.min(k, v.z))); v.sub(c).normalize().multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g; })(), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), sph: new THREE.SphereGeometry(1, 14, 10),
  helm: new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2) };
const strapMat = new THREE.MeshStandardMaterial({ color: 0x1e1f1a, roughness: 0.9 });
const gloveMat = new THREE.MeshStandardMaterial({ color: 0x23211d, roughness: 0.75 });
const padMat = new THREE.MeshStandardMaterial({ color: 0x2a2b26, roughness: 0.6 });
const _up = new THREE.Vector3(0, 1, 0);
// v124: human parts
const HUM = (() => {
  const lathe = pts => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 14); g.computeVertexNormals(); return g; };
  const skin = [0xe2b896, 0xc99572, 0xa87455, 0x7e5238, 0x5a3a26, 0xf0cdb0].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0, envMapIntensity: 0.4 }));
  const hair = [0x1c140e, 0x3a2616, 0x5a3c22, 0x2a2420, 0x6a5a48].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  return {
    torso: lathe([[0, 0], [0.33, 0.01], [0.37, 0.1], [0.35, 0.22], [0.32, 0.36], [0.36, 0.55], [0.41, 0.72], [0.43, 0.84], [0.38, 0.93], [0.2, 0.99], [0, 1]]),
    limb: lathe([[0, -0.5], [0.3, -0.48], [0.45, -0.42], [0.5, -0.3], [0.48, -0.05], [0.43, 0.22], [0.38, 0.4], [0.3, 0.47], [0, 0.5]]),
    skin, hair,
    eyeW: new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.3 }), iris: new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.2 }),
    lip: new THREE.MeshStandardMaterial({ color: 0x6a3a30, roughness: 0.7 }), gaiter: new THREE.MeshStandardMaterial({ color: 0x3a3a32, bumpMap: fabricTex, bumpScale: 0.004, roughness: 1 }),
    sole: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 1 }),
    gloves: [gloveMat, ...[0x8a7350, 0x4a5236].map(c => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: 0.8, envMapIntensity: 0.22 }))],
  };
})();
// gear was mirroring the bright sky and looked almost white: keep reflections subtle
[vestMat, bootMat, gogMat, strapMat, gloveMat, padMat, faceMat, camoMat.b, camoMat.r, helmMat.b, helmMat.r].forEach(m => { m.envMapIntensity = 0.22; }); sGunMat.envMapIntensity = 0.45;
// these colours were picked as screen colours: convert them so dark gear really looks dark and skin looks like skin
[vestMat, bootMat, gogMat, strapMat, gloveMat, padMat, faceMat, sGunMat, helmMat.b, helmMat.r, HUM.eyeW, HUM.iris, HUM.lip, HUM.gaiter, HUM.sole, ...HUM.skin, ...HUM.hair].forEach(m => m.color.convertSRGBToLinear());
// v125: a soldier is ~100 small parts; merge the parts that share a material and body part into one mesh
// (same look, ~6x fewer draw calls, so iPads stay smooth with 10 soldiers on screen)
function mergeParts(grp, ent) {
  const buckets = new Map();
  for (const m of [...grp.children]) {
    if (!m.isMesh || m.userData.keep || !m.geometry || !m.geometry.attributes.uv) continue;
    const k = m.material.uuid + '|' + m.userData.part + '|' + (m.castShadow ? 1 : 0);
    if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(m);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const pos = [], nor = [], uv = [];
    for (const m of list) {
      m.updateMatrix(); let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); geo.applyMatrix4(m.matrix);
      pos.push(geo.attributes.position.array); nor.push(geo.attributes.normal.array); uv.push(geo.attributes.uv.array); geo.dispose();
      grp.remove(m);
    }
    const cat = arrs => { const out = new Float32Array(arrs.reduce((n, a) => n + a.length, 0)); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cat(pos), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(cat(nor), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(cat(uv), 2));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mm = new THREE.Mesh(geo, list[0].material); mm.castShadow = list[0].castShadow; mm.receiveShadow = list[0].receiveShadow;
    mm.userData.ent = ent; mm.userData.part = list[0].userData.part; mm.userData.merged = true; grp.add(mm);
  }
}
function makeSoldier(team, ent) {
  const SM = skinMats(team, (ent && ent.sk) || 'std', (ent && +ent.sv) || 0);
  const g = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const bandMat = new THREE.MeshBasicMaterial({ color: TEAM_COL[team] });
  const mk = (geo, mat, parent, x, y, z, sx, sy, sz, part = 'body', shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.userData.ent = ent; m.userData.part = part; m.castShadow = shadow; parent.add(m); return m; };
  // limb segment between two points (in the parent's space)
  const seg = (parent, a, b, w, mat, part = 'body', shadow = true) => { const pa = new THREE.Vector3(...a), pb = new THREE.Vector3(...b), d = pb.clone().sub(pa), L = d.length();
    const m = mk(SG2.box, mat, parent, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, (pa.z + pb.z) / 2, w, L, w, part, shadow); m.quaternion.setFromUnitVectors(_up, d.normalize()); return m; };
  // v124: human proportions, a real face and varied looks (skin tone, beard or face mask) per operator
  let hh = 7; for (const ch of String((ent && (ent.id || ent.n || ent.name)) || Math.random())) hh = (hh * 31 + ch.charCodeAt(0)) >>> 0;
  const lk = ent && typeof ent.lk === 'string' ? ent.lk.split(',').map(Number) : null; // v129: your own look (tone-beard-mask-headgear-gloves)
  const pick = (i, auto) => lk && lk[i] >= 0 ? lk[i] : auto;
  const skinM = HUM.skin[pick(0, hh % HUM.skin.length) % HUM.skin.length], hairM = HUM.hair[(hh >>> 4) % HUM.hair.length];
  const masked = !!pick(2, (hh >>> 7) % 3 === 0 ? 1 : 0), beard = !masked && !!pick(1, (hh >>> 9) % 3 !== 0 ? 1 : 0), headgear = pick(3, 0), gloveM = HUM.gloves[pick(4, 0) % HUM.gloves.length];
  const up = new THREE.Group(); up.position.y = 0.92; g.add(up);
  mk(HUM.torso, SM.torso, up, 0, -0.05, 0, 0.56, 0.68, 0.36);                     // shaped torso: hips, waist, chest, shoulders
  mk(SG2.box, SM.torso, up, 0, 0.0, 0, 0.36, 0.2, 0.25);                          // pelvis
  mk(SG2.box, SM.vest, up, 0, 0.36, -0.005, 0.47, 0.34, 0.31);                    // plate carrier
  mk(SG2.box, padMat, up, 0, 0.37, -0.16, 0.36, 0.26, 0.02, 'body', false);       // front plate
  [-0.12, 0, 0.12].forEach(x => mk(SG2.box, SM.vest, up, x, 0.24, -0.18, 0.1, 0.14, 0.06, 'body', false)); // mag pouches
  [-1, 1].forEach(sd => mk(SG2.box, strapMat, up, sd * 0.13, 0.53, -0.02, 0.06, 0.05, 0.3, 'body', false)); // shoulder straps
  mk(SG2.box, strapMat, up, 0, 0.05, 0, 0.4, 0.06, 0.27);                         // belt
  mk(SG2.box, gogMat, up, 0, 0.05, -0.14, 0.05, 0.04, 0.012, 'body', false);      // buckle
  [-0.19, 0.19].forEach(x => mk(SG2.box, SM.vest, up, x, 0.04, 0.03, 0.07, 0.11, 0.12, 'body', false)); // belt pouches
  mk(SG2.box, SM.vest, up, 0, 0.36, 0.19, 0.3, 0.32, 0.1);                        // slim assault pack
  mk(SG2.box, strapMat, up, -0.15, 0.44, -0.18, 0.06, 0.1, 0.04, 'body', false);  // chest radio
  mk(SG2.cyl, strapMat, up, -0.16, 0.54, -0.18, 0.007, 0.1, 0.007, 'body', false);
  mk(SG2.sph, SM.vest, up, 0.16, 0.44, -0.19, 0.04, 0.05, 0.04, 'body', false);   // frag
  [-1, 1].forEach(sd => mk(SG2.box, bandMat, up, sd * 0.255, 0.43, -0.01, 0.012, 0.065, 0.08, 'body', false)); // team patches
  // neck and head
  mk(HUM.limb, skinM, up, 0, 0.6, 0, 0.1, 0.14, 0.1, 'head');
  if (masked) mk(HUM.limb, HUM.gaiter, up, 0, 0.6, -0.005, 0.12, 0.13, 0.12, 'head', false);
  const hd = new THREE.Group(); hd.position.set(0, 0.75, -0.01); up.add(hd);
  mk(SG2.sph, skinM, hd, 0, 0, 0, 0.1, 0.122, 0.112, 'head');                     // skull
  mk(SG2.box, skinM, hd, 0, -0.065, -0.02, 0.145, 0.085, 0.15, 'head', false);    // jaw
  mk(SG2.sph, skinM, hd, 0, -0.098, -0.075, 0.045, 0.035, 0.04, 'head', false);   // chin
  [-1, 1].forEach(sd => { mk(SG2.sph, HUM.eyeW, hd, sd * 0.038, 0.018, -0.094, 0.017, 0.011, 0.01, 'head', false); mk(SG2.sph, HUM.iris, hd, sd * 0.038, 0.018, -0.102, 0.008, 0.008, 0.005, 'head', false);
    const br = mk(SG2.box, hairM, hd, sd * 0.04, 0.042, -0.1, 0.042, 0.011, 0.014, 'head', false); br.rotation.z = sd * 0.12; });
  mk(SG2.box, skinM, hd, 0, 0.03, -0.098, 0.1, 0.022, 0.02, 'head', false);       // brow ridge
  if (masked) {
    mk(SG2.box, HUM.gaiter, hd, 0, -0.062, -0.025, 0.16, 0.115, 0.165, 'head', false); // face mask over nose and mouth
    mk(SG2.box, HUM.gaiter, hd, 0, -0.01, -0.09, 0.05, 0.035, 0.04, 'head', false);
  } else {
    const ns = mk(SG2.box, skinM, hd, 0, -0.012, -0.112, 0.026, 0.05, 0.03, 'head', false); ns.rotation.x = -0.25; // nose
    mk(SG2.sph, skinM, hd, 0, -0.036, -0.118, 0.017, 0.013, 0.014, 'head', false);
    mk(SG2.box, HUM.lip, hd, 0, -0.064, -0.101, 0.042, 0.009, 0.012, 'head', false); // mouth
    if (beard) { mk(SG2.box, hairM, hd, 0, -0.075, -0.026, 0.152, 0.075, 0.152, 'head', false); mk(SG2.box, hairM, hd, 0, -0.055, -0.107, 0.05, 0.012, 0.014, 'head', false); }
  }
  // helmet, headset, goggles pushed up
  if (headgear === 0) {
    mk(SG2.helm, SM.helm, hd, 0, 0.0, 0.008, 0.128, 0.15, 0.138, 'head');
    mk(SG2.cyl, SM.helm, hd, 0, 0.004, 0.008, 0.131, 0.016, 0.141, 'head', false);
    mk(SG2.box, strapMat, hd, 0, 0.1, -0.11, 0.045, 0.04, 0.03, 'head', false);     // NVG mount
    { const gg2 = mk(SG2.box, gogMat, hd, 0, 0.06, -0.122, 0.15, 0.04, 0.035, 'head', false); gg2.rotation.x = -0.35; } // goggles pushed up
  } else if (headgear === 1) { // ball cap
    mk(SG2.helm, SM.helm, hd, 0, 0.028, 0.006, 0.112, 0.105, 0.122, 'head');
    { const br = mk(SG2.box, SM.helm, hd, 0, 0.03, -0.13, 0.15, 0.012, 0.09, 'head', false); br.rotation.x = 0.12; }
  } else { // no headgear: short hair
    mk(SG2.helm, hairM, hd, 0, 0.012, 0.008, 0.106, 0.12, 0.118, 'head');
  }
  [-1, 1].forEach(sd => { const e = mk(SG2.cyl, padMat, hd, sd * 0.108, -0.005, 0.005, 0.045, 0.04, 0.05, 'head', false); e.rotation.z = Math.PI / 2; });
  { const mic = mk(SG2.box, strapMat, hd, -0.09, -0.05, -0.06, 0.01, 0.01, 0.1, 'head', false); mic.rotation.y = -0.6; }
  // arms: shoulders, tapered upper arms and forearms, gloved hands on the rifle
  const shR = [0.235, 0.5, 0], elR = [0.27, 0.25, -0.13], hR = [0.12, 0.31, -0.35];
  const shL = [-0.235, 0.5, 0], elL = [-0.22, 0.28, -0.28], hL = [0.05, 0.34, -0.6];
  [shR, shL].forEach(sh => mk(SG2.sph, SM.torso, up, sh[0], sh[1], sh[2], 0.085, 0.08, 0.09, 'body', false));
  const limb = (a, b2, w, mat) => { const m = seg(up, a, b2, w, mat); m.geometry = HUM.limb; return m; };
  limb(shR, elR, 0.11, SM.torso); limb(elR, hR, 0.095, SM.torso); limb(shL, elL, 0.11, SM.torso); limb(elL, hL, 0.095, SM.torso);
  [[elR, hR], [elL, hL]].forEach(([e2, h2]) => { const t = 0.72, c = e2.map((v, i) => v + (h2[i] - v) * t); limb(c, h2, 0.085, gloveM); }); // glove cuffs
  [hR, hL].forEach((h2, i) => { mk(SG2.box, gloveM, up, h2[0], h2[1], h2[2], 0.075, 0.06, 0.09, 'body', false); mk(SG2.box, gloveM, up, h2[0] + (i ? 0.02 : -0.02), h2[1] - 0.04, h2[2] - 0.01, 0.06, 0.05, 0.07, 'body', false); });
  const band = seg(up, [0.255, 0.42, -0.04], [0.262, 0.36, -0.075], 0.125, bandMat, 'body', false); // team armband
  // rifle
  mk(SG2.box, sGunMat, up, 0.1, 0.37, -0.42, 0.06, 0.09, 0.4);
  mk(SG2.box, sGunMat, up, 0.1, 0.38, -0.7, 0.06, 0.07, 0.22, 'body', false);
  const brl = mk(SG2.cyl, sGunMat, up, 0.1, 0.38, -0.92, 0.016, 0.26, 0.016, 'body', false); brl.rotation.x = Math.PI / 2;
  const mag = mk(SG2.box, sGunMat, up, 0.1, 0.26, -0.45, 0.045, 0.16, 0.075, 'body', false); mag.rotation.x = 0.25;
  mk(SG2.box, sGunMat, up, 0.1, 0.35, -0.13, 0.05, 0.1, 0.2, 'body', false);
  mk(SG2.box, gogMat, up, 0.1, 0.44, -0.45, 0.035, 0.045, 0.08, 'body', false);
  // legs: tapered thighs and shins, knee pads, boots with soles
  const hipL = new THREE.Group(), hipR = new THREE.Group(), kneeL = new THREE.Group(), kneeR = new THREE.Group();
  hipL.position.set(-0.105, 0.9, 0); hipR.position.set(0.105, 0.9, 0); g.add(hipL, hipR);
  [[hipL, kneeL, -1], [hipR, kneeR, 1]].forEach(([hip, knee, sd]) => {
    const th = mk(HUM.limb, SM.torso, hip, 0, -0.21, 0, 0.175, 0.5, 0.19, 'leg'); th.rotation.x = Math.PI; // thigh (wide at the hip)
    mk(SG2.box, SM.torso, hip, sd * 0.085, -0.22, 0.0, 0.05, 0.13, 0.12, 'leg', false); // cargo pocket
    mk(SG2.box, strapMat, hip, -sd * 0.0, -0.12, 0.09, 0.1, 0.1, 0.04, 'leg', false);   // thigh pouch
    knee.position.y = -0.44; hip.add(knee);
    mk(SG2.box, padMat, knee, 0, 0, -0.085, 0.13, 0.12, 0.05, 'leg', false);       // knee pad
    const sh = mk(HUM.limb, SM.torso, knee, 0, -0.2, 0, 0.14, 0.44, 0.15, 'leg'); sh.rotation.x = Math.PI; // shin
    mk(HUM.limb, bootMat, knee, 0, -0.33, 0, 0.13, 0.14, 0.14, 'leg');             // boot shaft
    mk(SG2.box, bootMat, knee, 0, -0.4, -0.045, 0.12, 0.1, 0.27, 'leg');            // boot
    mk(SG2.box, HUM.sole, knee, 0, -0.45, -0.045, 0.125, 0.025, 0.28, 'leg', false); // sole
  });
  const mark = new THREE.Mesh(SG.mark, new THREE.MeshBasicMaterial({ color: TEAM_COL[team], toneMapped: false })); mark.position.y = 2.2; mark.raycast = () => {}; g.add(mark);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.9, 0.5), flashMat); fl.position.y = 0.95; fl.raycast = () => {}; g.add(fl);
  band.userData.keep = true;
  for (const grp of [up, hd, hipL, hipR, kneeL, kneeR]) mergeParts(grp, ent);
  scene.add(g);
  return { g, up, hipL, hipR, kneeL, kneeR, mark, flashMat, bandMat, flashT: 0, band };
}
function freeSoldier(v) { try { v.g.traverse(o => { if (o.userData && o.userData.merged && o.geometry) o.geometry.dispose(); }); } catch (e) {} }
function removeEnt(e) { scene.remove(e.v.g); freeSoldier(e.v); e.v.flashMat.dispose(); e.v.bandMat.dispose(); T.ents.delete(e.id); }
function nameOf(id) { if (!id) return 'Someone'; if (id === myPeer) return playerName; if (BOT_NAMES[id]) return BOT_NAMES[id]; return T.names[id] || 'Someone'; }
function teamOf(id) { if (id === myPeer) return P.team; if (BOT_NAMES[id]) return id[0]; const e = T.ents.get(id); return e ? e.team : ''; }

function collectHumans() {
  if (troom) { const meTr = troom.peers().find(p => p.sameTab); if (meTr) myPeer = meTr.peer; }
  const now = performance.now(), list = SPV ? [] : [{ peer: myPeer, me: true, pr: { tm: P.team, x: P.pos.x, z: P.pos.z, y: P.yaw, a: P.alive ? 1 : 0, h: P.hp, n: playerName } }];
  if (troom) {
    for (const p of troom.peers()) {
      if (p.sameTab) continue;
      const pr = p.presence;
      if (!pr || (pr.tm !== 'b' && pr.tm !== 'r')) continue;
      const bt = T.beats[p.peer];
      if (!bt || bt.t !== pr.t) T.beats[p.peer] = { t: pr.t, at: now };
      if (now - T.beats[p.peer].at > 4000) continue;
      T.names[p.peer] = String(pr.n || 'Player').slice(0, 16);
      list.push({ peer: p.peer, me: false, pr });
    }
  }
  return list;
}
function makeBot(id, from) {
  const sp = spawnPoint(id[0]);
  const b = { id, team: id[0], x: sp.x, z: sp.z, yaw: id[0] === 'b' ? 0 : Math.PI, hp: 100, alive: true, respawn: 0, shots: 0, vx: 0, vz: 0,
    cd: 0, burst: 4, react: 0, think: 0, target: null, vis: false, wp: null, stuck: 0, strafe: Math.random() < 0.5 ? 1 : -1 };
  if (from) Object.assign(b, { x: +from[1] || sp.x, z: +from[2] || sp.z, yaw: +from[3] || 0, hp: +from[4] || 100, alive: !!from[5], respawn: from[5] ? 0 : 3, shots: +from[6] || 0 });
  T.bots.push(b); T.botMap[id] = b; return b;
}
function ensureRoster(hs) {
  if (duel) { // v143: no bots once a real rival is here; if nobody comes for 12 s, fight one bot until someone joins
    const wantBot = hs.length < 2 && (T.duelWait || 0) > 12, bid = (P.team === 'b' ? 'r' : 'b') + '0';
    for (const id in T.botMap) if (!wantBot || id !== bid) { T.bots.splice(T.bots.indexOf(T.botMap[id]), 1); delete T.botMap[id]; }
    if (wantBot && !T.botMap[bid]) { makeBot(bid); banner('NO RIVAL YET', 'Fighting a bot until a real player joins your duel', 3); }
    return; }
  const counts = { b: 0, r: 0 }; hs.forEach(h => counts[h.pr.tm]++);
  for (const team of ['b', 'r']) {
    const need = PRIV && PRIV.bots === 'o' ? 0 : Math.max(0, TEAM_SIZE - counts[team]);
    for (let i = 0; i < TEAM_SIZE; i++) {
      const id = team + i;
      if (i < need && !T.botMap[id]) makeBot(id);
      if (i >= need && T.botMap[id]) { T.bots.splice(T.bots.indexOf(T.botMap[id]), 1); delete T.botMap[id]; }
    }
  }
}
function becomeHost() {
  T.kfSeq = T.shownSeq; T.kf = []; T.hd = {}; T.hk = {}; T.bots = []; T.botMap = {};
  if (T.lastHb) T.lastHb.forEach(row => { if (Array.isArray(row) && BOT_NAMES[row[0]]) makeBot(row[0], row); });
}
function onDeath(victim, killer, vteam) {
  if (T.win) return;
  const winner = other(vteam);
  if (br) { setTimeout(brCheckWin, 50); }
  if (!gg && !dom && !snd && !kcf && !hpt && !br) T.sc[winner]++;
  if (kcf) { const vb = victim === myPeer ? { x: P.pos.x, z: P.pos.z } : T.botMap[victim]; if (vb) kcfTag(vb.x, vb.z, vteam); }
  (T.st[victim] = T.st[victim] || [0, 0])[1]++; if (killer && killer !== victim) (T.st[killer] = T.st[killer] || [0, 0])[0]++;
  T.kf.push({ s: ++T.kfSeq, k: nameOf(killer).slice(0, 16), kt: teamOf(killer) || winner, v: nameOf(victim).slice(0, 16), vt: vteam, ki: killer || '' });
  if (T.kf.length > 5) T.kf.shift();
  showFeed(T.kf);
  if (gg) ggKill(victim, killer);
  else if (!dom && !snd && !kcf && !hpt && T.sc[winner] >= SCORE_LIMIT) { T.win = winner; T.winT = duel ? 20 : 5; }
}
function identOf(id, name) { // calling card for any player or bot
  if (id === myPeer) return { n: playerName, bn: IDN.bn, em: IDN.em };
  const h = (T.humans || []).find(x => !x.me && (x.peer === id || (name && String(x.pr.n || '') === name)));
  if (h && BANNERS[h.pr.bn]) return { n: String(h.pr.n || name || 'Player').slice(0, 16), bn: h.pr.bn, em: EMBLEMS[h.pr.em] ? h.pr.em : 'star' };
  const nm = name || nameOf(id); return { n: nm, bn: hashPick(nm + 'b', BANNERS), em: hashPick(nm + 'e', EMBLEMS) };
}
function popCard(id, name, sub, cls, ms) {
  const box = $('cardPop'); box.textContent = ''; const c = identOf(id, name); box.appendChild(cardEl(c.n, c.bn, c.em, sub, cls)); box.hidden = false; box.classList.remove('show'); void box.offsetWidth; box.classList.add('show');
  clearTimeout(popCard.t); if (ms) popCard.t = setTimeout(() => { box.hidden = true; }, ms);
}
function showMVP() {
  const st = T.st || {}, rows = Object.entries(st).filter(([, v]) => Array.isArray(v)).map(([id, v]) => ({ id, k: +v[0] || 0, d: +v[1] || 0 }));
  let best = gg && T.ggWin ? rows.find(r => nameOf(r.id) === T.ggWin) : null;
  if (!best) best = rows.sort((a, b) => b.k - a.k || a.d - b.d)[0];
  if (!best) return;
  const kd = r => (r.d ? r.k / r.d : r.k).toFixed(1), me = rows.find(r => r.id === myPeer) || { k: P.kills, d: P.matchDeaths };
  const tm = teamOf(best.id);
  $('mvpName').textContent = (best.id === myPeer ? '⭐ ' : '') + nameOf(best.id);
  $('mvpName').style.color = gg ? '#f2c84b' : tm === 'r' ? 'var(--red)' : 'var(--blue)';
  $('mvpStats').textContent = best.k + ' eliminations · ' + best.d + ' deaths · K/D ' + kd(best);
  $('mvpYou').textContent = best.id === myPeer ? 'That\'s you! +100 coin MVP bonus' : 'You: ' + me.k + ' / ' + me.d + ' · K/D ' + kd(me);
  if (best.id === myPeer) { addCoins(50); C.mvps = (C.mvps || 0) + 1; saveC(); }
  // full-screen MVP moment with the best play
  const c = identOf(best.id), mf = $('mvpFull'), card = $('mvpCard'); card.textContent = ''; card.appendChild(cardEl(c.n, c.bn, c.em, best.id === myPeer ? 'THAT\'S YOU!' : TEAM_NAME[tm] || 'MVP', 'big'));
  const sk = best.id === myPeer ? mySkin : (T.ents.get(best.id) || {}).sk || (BOT_NAMES[best.id] ? botSkin(best.id) : 'std');
  $('mvpSkin').src = SKINPREV[sk] || SKINPREV.std || ''; $('mvpSkin').hidden = !$('mvpSkin').src;
  let play = '';
  if (best.id === myPeer && P.killLog && P.killLog.length) {
    let bestN = 1, bi = 0, bj = 0; const L = P.killLog;
    for (let i = 0, j = 0; j < L.length; j++) { while (L[j].t - L[i].t > 8000) i++; if (j - i + 1 > bestN) { bestN = j - i + 1; bi = i; bj = j; } }
    const secs = ((L[bj].t - L[bi].t) / 1000).toFixed(1), gunN = WEAPONS[L[bj].w] ? WEAPONS[L[bj].w].name : 'gun';
    play = bestN >= 2 ? '🎬 BEST PLAY · ' + (bestN >= 5 ? 'RAMPAGE' : bestN === 4 ? 'QUAD KILL' : bestN === 3 ? 'TRIPLE KILL' : 'DOUBLE KILL') + ' · ' + bestN + ' eliminations in ' + secs + 's with the ' + gunN : '🎬 BEST PLAY · ' + (P.mBestStreak || 1) + '-elimination streak';
    if ((P.mBestStreak || 0) >= 5) play += ' · longest streak ' + P.mBestStreak;
  } else play = '🎬 BEST PLAY · Top fragger with ' + best.k + ' eliminations';
  $('mvpPlay').textContent = play;
  $('mvpSt').textContent = best.k + ' eliminations · ' + best.d + ' deaths · K/D ' + kd(best) + (best.id === myPeer ? ' · +100 coin MVP bonus' : '');
  mf.hidden = false; mf.classList.remove('go'); void mf.offsetWidth; mf.classList.add('go');
  try { tone(392, 0.25, 'triangle', 0.12); tone(523, 0.25, 'triangle', 0.12, null, 0.2); tone(659, 0.25, 'triangle', 0.12, null, 0.4); tone(784, 0.6, 'triangle', 0.14, null, 0.6); } catch (e) {}
  clearTimeout(showMVP.t); showMVP.t = setTimeout(() => { mf.hidden = true; $('mvp').hidden = false; }, 4200);
}
$('mvpFull').addEventListener('click', () => { $('mvpFull').hidden = true; $('mvp').hidden = false; });
$('mvpFull').addEventListener('touchstart', ev => { ev.stopPropagation(); $('mvpFull').hidden = true; $('mvp').hidden = false; }, { passive: true });
function ggKill(victim, killer) {
  if (!killer || killer === victim) return;
  const lv = T.gg[killer] = (T.gg[killer] || 0) + 1;
  if (killer === myPeer && lv < GG_GUNS.length) { equip(GG_GUNS[lv]); banner('GUN ' + (lv + 1) + ' / ' + GG_GUNS.length, WEAPONS[GG_GUNS[lv]].name, 1.4); }
  T.sc.b = T.gg[myPeer] || 0; T.sc.r = Math.max(0, ...Object.entries(T.gg).filter(([k]) => k !== myPeer).map(([, v]) => v));
  if (lv >= GG_GUNS.length) { T.win = killer === myPeer ? P.team : other(P.team); T.winT = 6; T.ggWin = nameOf(killer); if (killer === myPeer) { C.ggWins = (C.ggWins || 0) + 1; saveC(); } }
}
function showFeed(list) {
  for (const e of list) {
    if (!e || !(e.s > T.shownSeq)) continue;
    T.shownSeq = e.s;
    const row = document.createElement('div'), k = document.createElement('span'), v = document.createElement('span');
    k.className = 't-' + (e.kt === 'r' ? 'r' : 'b'); v.className = 't-' + (e.vt === 'r' ? 'r' : 'b');
    k.textContent = String(e.k || '?'); v.textContent = String(e.v || '?');
    row.append(k, '  ✕  ', v);
    if (e.ki === myPeer) { popCard(null, String(e.v || ''), 'ELIMINATED', 'victim', 1600); (P.killLog = P.killLog || []).push({ t: performance.now(), w: P.w });
      const hd = !!(P.lastHead && performance.now() - P.lastHead < 1500); row.classList.add('me'); P.kills++; C.kills++; saveC(); updHud(); addXP(50 + (hd ? 15 : 0)); addWeaponKill(); addCoins(4 + (hd ? 2 : 0)); onMyKill(hd); } // coins tuned down: they came too easily
    hud.feed.prepend(row);
    while (hud.feed.children.length > 4) hud.feed.lastChild.remove();
    setTimeout(() => row.remove(), 6000);
  }
}
function botDamage(id, dmg, src) {
  if (hcore) dmg *= 3;
  const b = T.botMap[id];
  if (!b || !b.alive || T.win) return;
  b.hp -= dmg;
  if (b.hp <= 0) { b.hp = 0; b.alive = false; b.respawn = 3; onDeath(id, src, b.team); }
}
function takeDamage(dmg, src) {
  if (hcore) dmg *= 3;
  try { if (P.alive && !(P.prot > 0) && !T.win && mode === 'tdm') { const L = P.dlog || (P.dlog = {}); const r = L[src || '?'] || (L[src || '?'] = { d: 0, n: 0 }); r.d += Math.min(dmg, P.hp); r.n++; } } catch (e) {}
  if (S.god && isAdmin()) return;
  if (!P.alive || T.win || P.prot > 0 || mode !== 'tdm') return;
  P.hp -= dmg; P.lastHurt = 0; hurtT = 0.35; sfx.hurt(); haptic('hurt'); P.shake = Math.max(P.shake, 0.25);
  const se = T.ents.get(src); if (se) showDmgDir(se.rx, se.rz);
  if (P.hp < 1) {
    P.hp = 0; P.alive = false; P.deaths++; P.matchDeaths++; P.killer = src || ''; P.respawn = 3; P.ads = false; P.streak = 0; scanT = 0; adNote(false);
    C.deaths++; saveC();
    if (T.isHost) onDeath(myPeer, src, P.team);
    hud.death.hidden = false;
    if (src) popCard(src, null, 'KILLED BY', 'killer', 0);
    try { showRecap(src); } catch (e) {}
  }
  updHud();
}
function respawnPlayer() {
  P.dlog = {}; try { $('recap').hidden = true; } catch (e) {}
  const sp = spawnPoint(P.team);
  P.pos.set(sp.x, 1.6, sp.z); P.yaw = gg ? Math.atan2(sp.x, sp.z) : P.team === 'b' ? 0 : Math.PI; P.pitch = 0;
  const want = gg ? GG_GUNS[Math.min(GG_GUNS.length - 1, T.gg[myPeer] || 0)] : loadout;
  if (P.w !== want) equip(want); else { P.ammo = magOf(P.w); P.res = reserveOf(P.w); P.reloading = 0; }
  P.nades = nadesPerLife(); updNade();
  Object.assign(P, { hp: 100, alive: true, prot: 1.5, lastHurt: 99, vx: 0, vz: 0, jy: 0, jvy: 0, crouch: false, ads: false, stamina: 100, kick: 0, bloom: 0, slideT: 0, slideCd: 0, vault: null });
  hud.death.hidden = true; updHud(); { const cp = $('cardPop'); if (cp && cp.querySelector('.killer')) cp.hidden = true; }
}
function newMatchLocal() {
  P.killLog = []; P.mBestStreak = 0; $('mvpFull').hidden = true;
  P.ks = {}; clearKS(); updKS();
  if (gg) { T.gg = {}; T.ggWin = ''; T.sc = { b: 0, r: 0 }; }
  if (dom) { T.sc = { b: 0, r: 0 }; try { domBuild(); } catch (e) {} DOM.tick = 0; }
  if (snd) { T.sc = { b: 0, r: 0 }; SND.attack = 'b'; try { sndRound(true); } catch (e) {} }
  try { kcfClear(); } catch (e) {} if (kcf) T.sc = { b: 0, r: 0 };
  if (hpt) { T.sc = { b: 0, r: 0 }; try { hptSetup(); } catch (e) {} }
  P.kills = 0; P.matchDeaths = 0; P.streak = 0; P.mCoins = 0; scanT = 0; respawnPlayer();
  hud.feed.textContent = '';
  banner('MATCH START', TEAM_NAME[P.team] + ' · first to ' + SCORE_LIMIT);
}
function damageTarget(t, dmg, src) {
  if (t.bot) botDamage(t.id, dmg, src);
  else if (t.id === myPeer) takeDamage(dmg, src);
  else { T.hd[t.id] = (T.hd[t.id] || 0) + dmg; T.hk[t.id] = src; }
}
function botStep(b, dt, targets) {
  if (!b.alive) { if (snd || br) return; b.respawn -= dt; if (b.respawn <= 0 && !T.win) { const sp = spawnPoint(b.team); Object.assign(b, { x: sp.x, z: sp.z, hp: 100, alive: true, target: null, wp: null, vx: 0, vz: 0 }); } return; }
  b.think -= dt;
  if (b.think <= 0) {
    b.think = 0.25 + Math.random() * 0.15;
    let best = null, bs = 1e9, vis = false;
    for (const t of targets) {
      if ((gg || br ? t.id === b.id : t.team === b.team) || !t.alive) continue;
      const d = Math.hypot(t.x - b.x, t.z - b.z), v = d < 80 && !losBlocked(b.x, b.z, t.x, t.z), s = d - (v ? 100 : 0);
      if (s < bs) { bs = s; best = t; vis = v; }
    }
    if (best && vis && (!b.vis || !b.target || b.target.id !== best.id)) b.react = (0.18 + Math.random() * 0.22) / (best.id === myPeer ? botSkill() : 1) + (best.id === myPeer && hasAtt(P.w, 'supp') ? 0.25 : 0);
    b.target = best; b.vis = vis;
    if (vis && best) b.seen = { x: best.x, z: best.z, t: 4 };
    if (b.seen) b.seen.t -= 0.3;
    // v145 smarter bots: friendly bots call out enemies on your minimap, hurt bots take cover, some flank, and they throw grenades at hidden enemies
    if (vis && best && b.team === P.team && !gg) { const e = T.ents.get(best.id); if (e) e.trackT = Math.max(e.trackT || 0, 1.2); if (!b.called && Math.random() < 0.08 && mode === 'tdm') { b.called = 1; try { chatLine(nameOf(b.id), ['Contact!', 'Enemy spotted!', 'Eyes on one!', 'Hostile here!'][Math.random() * 4 | 0]); } catch (e2) {} } }
    if (!vis) b.called = 0;
    b.coverT = (b.coverT || 0) - 0.3; b.nadeCd = (b.nadeCd || 0) - 0.3;
    if (vis && best && b.hp < 45 && b.coverT <= 0 && !snowb) { const cv = botCover(b, best); if (cv) { b.cover = cv; b.coverT = 4; } }
    if (!vis && b.seen && b.seen.t > 0 && b.seen.t < 3.2 && b.nadeCd <= 0 && !gg && !snowb && Math.random() < 0.35) { const d0 = Math.hypot(b.seen.x - b.x, b.seen.z - b.z); if (d0 > 7 && d0 < 26) { botNade(b, b.seen.x, b.seen.z); b.nadeCd = 14 + Math.random() * 8; } }
    if (!vis && b.seen && b.seen.t > 0 && b.stuck <= 0.8 && (!b.wp || !b.wp.chase)) { const fl = (b.id.charCodeAt(1) || 0) % 3 === 0; // every third bot flanks around the side
      if (fl) { const dx = b.seen.x - b.x, dz = b.seen.z - b.z, d = Math.hypot(dx, dz) || 1, sd = b.strafe; b.wp = { x: clamp(b.seen.x - dz / d * 12 * sd, -HALF + 3, HALF - 3), z: clamp(b.seen.z + dx / d * 12 * sd, -HALF + 3, HALF - 3), chase: true }; }
      else b.wp = { x: b.seen.x, z: b.seen.z, chase: true }; b.stuck = 0; }
    if (!vis && (!b.wp || Math.hypot(b.wp.x - b.x, b.wp.z - b.z) < 2 || b.stuck > 0.8)) {
      const L = HALF - 4;
      b.wp = hpt && HPT.spot && Math.random() < 0.8 ? { x: HPT.spot.x + (Math.random() - 0.5) * 8, z: HPT.spot.z + (Math.random() - 0.5) * 8 } : kcf && KCF.tags.length && Math.random() < 0.6 ? kcfGoal(b) : snd && SND.sites.length ? sndGoal(b) : dom && DOM.flags.length && Math.random() < 0.75 ? domGoal(b) : best && Math.random() < 0.7 && b.stuck <= 0.8 ? { x: clamp(best.x + (Math.random() - .5) * 14, -L, L), z: clamp(best.z + (Math.random() - .5) * 14, -L, L) } : randomOpenPoint();
      b.stuck = 0; if (b.seen) b.seen.t = 0;
    }
    if (Math.random() < 0.15) b.strafe *= -1;
  }
  const t = b.target ? targets.find(x => x.id === b.target.id) : null;
  let mx = 0, mz = 0, face = b.yaw;
  if (b.cover && b.coverT > 0 && t && t.alive) { // run to cover, then hold there while healing
    const dx = b.cover.x - b.x, dz = b.cover.z - b.z, d = Math.hypot(dx, dz);
    if (d > 0.6) { mx = dx / d; mz = dz / d; } face = Math.atan2(-(t.x - b.x), -(t.z - b.z));
    if (d <= 0.6) b.hp = Math.min(100, b.hp + 22 * dt);
  } else if (t && b.vis && t.alive) {
    const dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, hurt = b.hp < 35, fwd = hurt ? -0.6 : d > 22 ? 1 : d < 8 ? -0.5 : 0, sw = hurt ? 0.9 : 0.65;
    mx = ux * fwd - uz * b.strafe * sw; mz = uz * fwd + ux * b.strafe * sw; face = Math.atan2(-dx, -dz);
  } else if (b.wp) {
    const dx = b.wp.x - b.x, dz = b.wp.z - b.z, d = Math.hypot(dx, dz) || 1;
    mx = dx / d; mz = dz / d; face = Math.atan2(-dx, -dz);
    if (b.stuck > 0.3) { const t2 = mx; mx = -mz * b.strafe; mz = t2 * b.strafe; }
  }
  const sp = 4.2, ka = Math.min(1, dt * 7);
  b.vx += (mx * sp - b.vx) * ka; b.vz += (mz * sp - b.vz) * ka;
  const ox = b.x, oz = b.z, p = { x: b.x + b.vx * dt, z: b.z + b.vz * dt };
  collide(p, 0.4);
  for (const o of T.bots) { if (o === b || !o.alive) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d > 0 && d < 0.8) { p.x += dx / d * (0.8 - d) * 0.5; p.z += dz / d * (0.8 - d) * 0.5; } }
  b.x = clamp(p.x, -HALF + 0.5, HALF - 0.5); b.z = clamp(p.z, -HALF + 0.5, HALF - 0.5);
  if ((mx || mz) && Math.hypot(b.x - ox, b.z - oz) < sp * dt * 0.3) { b.stuck += dt; if (b.stuck > 0.5) b.strafe *= -1; }
  const turn = angDiff(b.yaw, face); b.yaw += clamp(turn, -6 * dt, 6 * dt);
  b.cd -= dt; b.react -= dt;
  if (t && b.vis && t.alive && b.react <= 0 && b.cd <= 0 && Math.abs(turn) < 0.25 && !T.win) {
    b.cd = 0.1; if (--b.burst <= 0) { b.cd = (0.34 + Math.random() * 0.44) / (t.id === myPeer ? botSkill() : 1); b.burst = 4 + (Math.random() * 4 | 0); }
    b.shots++;
    const d = Math.hypot(t.x - b.x, t.z - b.z);
    const acc = clamp(0.77 - d * 0.0095, 0.18, 0.77) * (t.bot ? 1 : 0.75 * (t.id === myPeer ? botSkill() : 1));
    const from = new THREE.Vector3(b.x - Math.sin(b.yaw) * 0.6, 1.3, b.z - Math.cos(b.yaw) * 0.6);
    const dmg = snowb ? 50 : 10 + (Math.random() * 6 | 0); if (snowb) { b.cd = 0.8 + Math.random() * 0.9; b.burst = 1; }
    if (t.id === myPeer) {
      const miss = (1 - acc) * 2.4;
      const aim = new THREE.Vector3(t.x + (P.vx || 0) * 0.05 + (Math.random() - .5) * miss, 1.1 + P.jy + (Math.random() - .5) * 0.5, t.z + (P.vz || 0) * 0.05 + (Math.random() - .5) * miss);
      fireBullet(from, aim, dmg, b.id, snowb);
    } else {
      const hit = Math.random() < acc;
      const to = new THREE.Vector3(t.x + (hit ? 0 : (Math.random() - .5) * 2), 1.2 + (hit ? 0 : Math.random()), t.z + (hit ? 0 : (Math.random() - .5) * 2));
      tracer(from, to, 0xffd9a0);
      if (hit) damageTarget(t, dmg, b.id);
    }
    sfx.far(Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
  }
}
function syncEnt(id, kind, team, s) {
  const now = performance.now();
  let e = T.ents.get(id);
  const sk = SKINS[s.sk] ? s.sk : 'std', lk = typeof s.lk === 'string' && s.lk.length < 30 ? s.lk : undefined, sv = s.sv === 1 || s.sv === 2 ? s.sv : 0;
  if (e && (e.team !== team || e.sk !== sk || e.lk !== lk || (e.sv || 0) !== sv)) { removeEnt(e); e = null; }
  if (!e) { e = { id, kind, team, sk, lk, sv, x: s.x, z: s.z, yaw: s.yaw, hp: s.hp, alive: s.alive, shots: s.shots, rx: s.x, rz: s.z, ryaw: s.yaw, walk: 0, vx: 0, vz: 0, t: now, jy: 0, ry: 0, c: 0, rc: 0 }; e.v = makeSoldier(team, e); T.ents.set(id, e); }
  if (e.alive && !s.alive) { spark(new THREE.Vector3(e.rx, 1.1, e.rz), 0x7a1a12, 16); }
  if (!e.alive && s.alive) { e.rx = s.x; e.rz = s.z; }
  if (s.shots > e.shots && s.alive) try { muzzleLight(e.rx - Math.sin(e.ryaw) * 0.8, 1.35, e.rz - Math.cos(e.ryaw) * 0.8); } catch (er) {}
  if (s.shots > e.shots && s.alive && (kind === 'human' || !T.isHost)) {
    const from = new THREE.Vector3(e.rx, kind === 'human' ? 1.45 : 1.3, e.rz), cp = Math.cos(s.pitch || 0);
    const dir = new THREE.Vector3(-Math.sin(s.yaw) * cp, Math.sin(s.pitch || 0), -Math.cos(s.yaw) * cp);
    ray.set(from, dir); ray.far = 70; const h = ray.intersectObjects(solids, false); ray.far = Infinity;
    tracer(from, h.length ? h[0].point : from.clone().addScaledVector(dir, 40), 0xffd9a0);
    sfx.far(Math.hypot(e.rx - P.pos.x, e.rz - P.pos.z));
  }
  if (s.x !== e.x || s.z !== e.z) {
    const el = Math.max(16, now - e.t) / 1000;
    if (el < 0.5 && s.alive && e.alive) { e.vx = (s.x - e.x) / el; e.vz = (s.z - e.z) / el; } else { e.vx = e.vz = 0; }
    e.t = now;
  } else if (now - e.t > 250) { e.vx = e.vz = 0; }
  Object.assign(e, { x: s.x, z: s.z, yaw: s.yaw, hp: s.hp, alive: s.alive, shots: s.shots, jy: s.jy || 0, c: s.c ? 1 : 0, seen: T.frame });
}
function renderEnts(dt) {
  const now = performance.now();
  for (const e of T.ents.values()) {
    const v = e.v, k = Math.min(1, dt * 14), ox = e.rx, oz = e.rz, ahead = Math.min((now - e.t) / 1000, 0.12);
    e.rx += (e.x + e.vx * ahead - e.rx) * k; e.rz += (e.z + e.vz * ahead - e.rz) * k; e.ryaw += angDiff(e.ryaw, e.yaw) * k;
    e.ry += (e.jy - e.ry) * k; e.rc += (e.c - e.rc) * k;
    const sp = Math.hypot(e.rx - ox, e.rz - oz) / Math.max(dt, 1e-3);
    e.walk += sp * dt * 2.2;
    const mv = Math.min(1, sp / 3), sw = Math.sin(e.walk) * mv * 0.6;
    v.hipL.rotation.x = sw; v.hipR.rotation.x = -sw;
    v.kneeL.rotation.x = -Math.max(0, Math.sin(e.walk + 1.6)) * mv * 0.9 - e.rc * 0.6; v.kneeR.rotation.x = -Math.max(0, Math.sin(e.walk + 1.6 + Math.PI)) * mv * 0.9 - e.rc * 0.6;
    v.up.rotation.x = -Math.min(1, sp / 7) * 0.14 + Math.sin(now / 900 + e.walk * 0.1) * 0.012; v.up.rotation.z = Math.sin(e.walk) * mv * 0.03;
    v.g.position.set(e.rx, e.ry + Math.abs(Math.sin(e.walk)) * 0.03 * Math.min(1, sp / 3), e.rz);
    v.g.scale.y = 1 - e.rc * 0.28;
    v.g.rotation.y = e.ryaw;
    if (e.alive) { if (e.deadT != null) { e.deadT = null; v.g.rotation.x = 0; v.g.rotation.z = 0; } v.g.visible = true; }
    else { // v145: fall over instead of vanishing
      if (e.deadT == null) { e.deadT = 0; e.fallX = Math.random() < 0.6 ? 1 : -1; e.fallZ = (Math.random() - 0.5) * 0.6; }
      e.deadT += dt; const k = Math.min(1, e.deadT * 2.6), kk = k * k;
      v.g.rotation.x = e.fallX * kk * 1.45; v.g.rotation.z = e.fallZ * kk; v.g.position.y = e.ry + 0.08 * kk; v.up.rotation.x = -0.3 * k; v.hipL.rotation.x = 0.4 * k; v.hipR.rotation.x = -0.2 * k;
      v.g.visible = e.deadT < 2.4;
    }
    v.mark.visible = !isFoe(e); if (e.trackT > 0) e.trackT -= dt; v.mark.rotation.y += dt * 2;
    v.flashT = Math.max(0, v.flashT - dt); v.flashMat.opacity = v.flashT > 0 ? 0.35 : 0;
  }
}
function updNetStat(hs){
  const el = document.getElementById('netstat');
  const rivals = hs.length - 1;
  const waiting = troom && state === 'play' && (duel ? rivals < 1 && !(T.duelWait > 12) : false);
  if (!waiting || !troom){ el.hidden = true; return; }
  const st = (window.__dsStat && window.__dsStat.state) || 'connecting';
  let msg, sub = party ? 'Party ' + party + ' · your party member must tap Duel 1v1 too' : 'Anyone who taps Duel 1v1 will be matched with you';
  if (st === 'no-webrtc'){ msg = 'Online play not supported here'; sub = 'Try another browser'; }
  else if (st === 'matched'){ el.hidden = true; return; }
  else if (st === 'hosting'){ msg = 'Waiting for your rival…'; }
  else if (st === 'joining' || st === 'server' || st === 'connecting'){ msg = 'Linking up…'; }
  else if (st && st.indexOf('error') === 0){ msg = 'Connection blocked'; sub = (window.__dsStat.err || '') + ' · your network may block P2P — try cellular'; }
  else { msg = 'Connecting…'; }
  el.innerHTML = ''; el.appendChild(document.createTextNode(msg));
  const sm = document.createElement('small'); sm.textContent = sub; el.appendChild(sm);
  el.hidden = false;
}
function netTick(dt) {
  T.frame++;
  const hs = collectHumans();
  T.humans = hs;
  updNetStat(hs);
  let host = null;
  if (myPeer === 'me' && hs.length > 1) host = hs.filter(h => !h.me).sort((a, b) => a.peer < b.peer ? -1 : 1)[0];
  else for (const h of hs) if (!host || h.peer < host.peer) host = h;
  const wasHost = T.isHost;
  T.isHost = !!(host && host.me); T.hostPeer = host ? host.peer : null;
  if (T.isHost && !wasHost) becomeHost();
  if (duel) T.duelWait = hs.length < 2 ? (T.duelWait || 0) + dt : 0;
  if (duel) {
    const opp = hs.find(h => !h.me);
    if (opp) { const want = myPeer < opp.peer ? 'b' : 'r'; if (P.team !== want) { P.team = want; respawnPlayer(); banner('RIVAL FOUND', TEAM_NAME[P.team] + ' · first to ' + SCORE_LIMIT, 2.5); } }
  } else if (party) {
    const mates = hs.filter(h => !h.me && h.pr.pt === party && (h.pr.tm === 'b' || h.pr.tm === 'r')).sort((a, b) => a.peer < b.peer ? -1 : 1);
    const lead = mates[0];
    if (lead && lead.peer < myPeer && P.team !== lead.pr.tm) { P.team = lead.pr.tm; respawnPlayer(); banner('SQUAD UP', 'With ' + String(lead.pr.n || 'your party').slice(0, 16) + ' on ' + TEAM_NAME[P.team], 2.5); }
  }
  if (!T.isHost && host) {
    const hp = host.pr;
    if (MAPS[hp.mp] && hp.mp !== curMap) { buildMap(hp.mp); if (P.alive && insideSolid(P.pos, 0.3)) respawnPlayer(); }
    if (Array.isArray(hp.sc)) { T.sc.b = +hp.sc[0] || 0; T.sc.r = +hp.sc[1] || 0; }
    if (dom && Array.isArray(hp.ob)) { hp.ob.forEach((o, i) => { const f = DOM.flags[i]; if (!f || !Array.isArray(o)) return; if (Math.abs(f.x - o[0]) > 0.5 || Math.abs(f.z - o[1]) > 0.5) { f.x = +o[0]; f.z = +o[1]; DOM.group.children[i].position.set(f.x, 0, f.z); } f.p = +o[2] || 0; const ow = o[3] === 'b' || o[3] === 'r' ? o[3] : null; if (ow !== f.owner) { f.owner = ow; domColor(); if (ow) banner('FLAG ' + f.n + (ow === P.team ? ' SECURED' : ' LOST'), '', 1.5); } }); }
    if (gg && hp.ob && typeof hp.ob === 'object' && !Array.isArray(hp.ob)) { // Gun Game levels come from the host
      const g = hp.ob.g && typeof hp.ob.g === 'object' ? hp.ob.g : {}, mine = +g[myPeer] || 0, prev = +T.gg[myPeer] || 0; T.gg = g; T.ggWin = String(hp.ob.w || '');
      if (mine !== prev && mine < GG_GUNS.length) { equip(GG_GUNS[mine]); if (mine > prev) banner('GUN ' + (mine + 1) + ' / ' + GG_GUNS.length, WEAPONS[GG_GUNS[mine]].name, 1.4); }
      T.sc.b = mine; T.sc.r = Math.max(0, ...Object.entries(g).filter(([k]) => k !== myPeer).map(([, v]) => +v || 0));
      if (T.win) { const iWon = T.ggWin && T.ggWin === playerName; T.win = iWon ? P.team : other(P.team); if (iWon && !T.ggCounted) { T.ggCounted = true; C.ggWins = (C.ggWins || 0) + 1; saveC(); } } else T.ggCounted = false;
    }
    if (snd && hp.ob) sndApply(hp.ob);
    if (kcf && hp.ob) kcfApply(hp.ob);
    if (hpt && hp.ob) hptApply(hp.ob);
    if (typeof hp.ep === 'number' && hp.ep !== T.ep) { T.ep = hp.ep; newMatchLocal(); }
    T.win = hp.w === 'b' || hp.w === 'r' ? hp.w : ''; T.winT = +hp.wt || 0;
    if (Array.isArray(hp.kf)) showFeed(hp.kf);
    if (hp.st && typeof hp.st === 'object' && !Array.isArray(hp.st)) T.st = hp.st;
    if (Array.isArray(hp.hb)) T.lastHb = hp.hb;
    const hd = +((hp.hd || {})[myPeer]) || 0, key = host.peer;
    if (T.seenHd[key] == null) T.seenHd[key] = hd;
    else if (hd > T.seenHd[key]) { const d = hd - T.seenHd[key]; T.seenHd[key] = hd; takeDamage(d, (hp.hk || {})[myPeer] || ''); }
  }
  for (const h of hs) {
    if (h.me) continue;
    const dm = h.pr.dm && typeof h.pr.dm === 'object' ? h.pr.dm : {};
    let seen = T.seenDm[h.peer]; const first = !seen; if (first) seen = T.seenDm[h.peer] = {};
    for (const k in dm) {
      const v = +dm[k] || 0, delta = v - (seen[k] || 0); seen[k] = v;
      if (first || delta <= 0 || delta > 300) continue;
      if (k === myPeer) { if (h.pr.tm !== P.team) takeDamage(delta, h.peer); }
      else if (T.isHost && T.botMap[k] && T.botMap[k].team !== h.pr.tm) botDamage(k, delta, h.peer);
    }
    const d = +h.pr.d || 0, ld = T.lastDeaths[h.peer]; T.lastDeaths[h.peer] = d;
    if (ld != null && d > ld && T.isHost) onDeath(h.peer, String(h.pr.kb || ''), h.pr.tm);
  }
  if (T.isHost) {
    ensureRoster(hs);
    const targets = hs.map(h => ({ id: h.peer, team: h.pr.tm, x: +h.pr.x || 0, z: +h.pr.z || 0, alive: h.me ? P.alive : !!h.pr.a, bot: false }))
      .concat(T.bots.map(b => ({ id: b.id, team: b.team, x: b.x, z: b.z, alive: b.alive, bot: true })));
    try { stepBotNades(dt); } catch (e) {}
    if (!T.win) for (const b of T.bots) botStep(b, dt, targets);
    else { T.winT -= dt; const rmAll = duel && hs.length && hs.every(h => (h.me ? T.rmReady : +h.pr.rm) === T.ep); if (rmAll) T.winT = 0; if (T.winT <= 0) { buildMap(rmAll ? curMap : pickNextMap(hs)); T.ep++; T.sc = { b: 0, r: 0 }; T.win = ''; T.kf = []; T.st = {}; T.bots.forEach(b => { b.alive = false; b.respawn = 0.01; }); newMatchLocal(); } }
  }
  if (T.win && !T.prevWin) { try { startFKC(); } catch (e) { FKC = null; showMVP(); } if (ranked) rankResult(T.win === P.team); }
  if (!T.win && T.prevWin) { T.rankDelta = 0; T.rankMsg = ''; }
  if (!T.win && T.prevWin) $('mvp').hidden = true;
  if (T.win && !T.prevWin) { if (!C.maps || typeof C.maps !== 'object') C.maps = {}; C.maps[curMap] = (C.maps[curMap] || 0) + 1; C.matches++; if (T.win === P.team) { C.wins++; addCoins(25); dailyProgress('wins', 1); if (snowb) xmasProg('swins', 1); } dailyProgress('matches', 1); if (snowb) xmasProg('splay', 1); saveC(); addXP(80 + (T.win === P.team ? 150 : 0));
    lbAdd('battles', { k: P.kills, d: P.matchDeaths, r: T.win === P.team ? 'Win' : 'Loss', m: curMap, du: duel ? 1 : 0, t: Date.now() }, (a, b) => b.k - a.k || a.d - b.d || b.t - a.t); }
  if (!T.win && T.prevWin) myVote = null;
  T.prevWin = T.win;
  updVote(hs);
  for (const h of hs) if (!h.me) syncEnt(h.peer, 'human', h.pr.tm, { x: +h.pr.x || 0, z: +h.pr.z || 0, yaw: +h.pr.y || 0, hp: +h.pr.h || 0, alive: !!h.pr.a, shots: +h.pr.sh || 0, pitch: +h.pr.p || 0, jy: +h.pr.j || 0, c: !!h.pr.c, sk: h.pr.sk, lk: h.pr.lk, sv: +h.pr.sv || 0 });
  if (T.isHost) T.bots.forEach(b => syncEnt(b.id, 'bot', b.team, { x: b.x, z: b.z, yaw: b.yaw, hp: b.hp, alive: b.alive, shots: b.shots, sk: botSkin(b.id) }));
  else if (T.lastHb) T.lastHb.forEach(r => { if (Array.isArray(r) && BOT_NAMES[r[0]]) syncEnt(r[0], 'bot', r[0][0], { x: +r[1] || 0, z: +r[2] || 0, yaw: +r[3] || 0, hp: +r[4] || 0, alive: !!r[5], shots: +r[6] || 0, sk: botSkin(r[0]) }); });
  for (const e of [...T.ents.values()]) if (e.seen !== T.frame) removeEnt(e);
  try { netQc(hs); } catch (e) {}
  if (SPV) { hud.death.hidden = true; }
  else if (!P.alive) {
    P.respawn -= dt;
    hud.death.textContent = (P.killer ? 'Killed by ' + nameOf(P.killer) : 'Killed in action') + ' · redeploying in ' + Math.max(0, Math.ceil(P.respawn));
    if (snd) hud.death.textContent = (P.killer ? 'Killed by ' + nameOf(P.killer) : 'Killed in action') + ' · out until next round';
    if (br) hud.death.textContent = 'Eliminated · #' + (brAlive() + 1) + ' of ' + BR.n + ' · pause to leave';
    if (P.respawn <= 0 && !T.win && !snd && !br) respawnPlayer();
  } else {
    P.prot = Math.max(0, P.prot - dt); P.lastHurt += dt;
    if (P.lastHurt > (hasPerk('toughskin') ? 4.5 : 7) && P.hp < 100) { P.hp = Math.min(100, P.hp + (hasPerk('toughskin') ? 10 : 6) * dt); if (T.frame % 10 === 0) updHud(); }
  }
  $('scB').textContent = T.sc.b; $('scR').textContent = T.sc.r;
  updBoard(dt);
  if (T.win) banner(gg ? String(T.ggWin || 'Someone').toUpperCase() + ' WINS' : TEAM_NAME[T.win] + ' WINS', (T.win === P.team ? 'Victory · +50 coin win bonus' : 'Defeat') + (ranked && T.rankDelta ? ' · ' + (T.rankDelta > 0 ? '+' : '') + T.rankDelta + ' RP' + (T.rankMsg ? ' · ' + T.rankMsg : '') : '') + ' · ◎ ' + (P.mCoins || 0) + ' coins this match · next match in ' + Math.max(0, Math.ceil(T.winT)), 1);
  T.sendT -= dt;
  if (troom && T.sendT <= 0) {
    T.sendT = 0.05; T.beat = (T.beat + 1) % 1000;
    const keys = Object.keys(T.myDm);
    if (keys.length > 24) keys.forEach(k => { if (!BOT_NAMES[k] && !hs.some(h => h.peer === k)) delete T.myDm[k]; });
    const pr = { sv: mySV(), rm: T.rmReady != null ? T.rmReady : -1, gw: P.w, lk: LOOK, qc: QC.msg, pg: QC.ping, n: playerName, tm: P.team, x: r2(P.pos.x), z: r2(P.pos.z), y: r2(P.yaw), p: r2(P.pitch), j: r2(P.jy), c: P.crouch || P.slideT > 0 ? 1 : 0, h: Math.round(P.hp), a: P.alive ? 1 : 0, d: P.deaths, kb: P.killer || null, sh: P.shots, dm: T.myDm, mv: T.win ? (myVote || null) : null, sk: mySkin, pt: party || null, rk: rankIdx(), bn: IDN.bn, em: IDN.em, t: T.beat };
    if (T.isHost) Object.assign(pr, { ob: gg ? { g: T.gg, w: T.ggWin || '' } : dom ? DOM.flags.map(f => [r2(f.x), r2(f.z), r2(f.p), f.owner || '']) : snd ? sndPack() : kcf ? KCF.tags.map(t => [t.id, r2(t.x), r2(t.z), t.team]) : hpt ? [HPT.i, r2(HPT.t), HPT.spots.map(p => [r2(p.x), r2(p.z)])] : null, hb: T.bots.map(b => [b.id, r2(b.x), r2(b.z), r2(b.yaw), Math.round(b.hp), b.alive ? 1 : 0, b.shots]), hd: T.hd, hk: T.hk, sc: [T.sc.b, T.sc.r], ep: T.ep, w: T.win || null, wt: r2(T.winT), kf: T.kf, mp: curMap, st: T.st });
    else Object.assign(pr, { ob: null, hb: null, hd: null, hk: null, sc: null, ep: null, w: null, wt: null, kf: null, mp: null, st: null });
    if (SPV) troom.presence({ spec: 1, n: playerName }).catch(() => {}); else troom.presence(pr).catch(() => {});
  }
}
function resetTDM() {
  rollBotNames(Math.floor(Date.now() / 6e5)); // same names for everyone in the lobby; new set every 10 minutes
  $('mvpFull').hidden = true; $('cardPop').hidden = true;
  if (ranked && mode === 'tdm' && !T.win && (P.kills || P.matchDeaths)) rankResult(false, true); // quitting a ranked match counts as a loss
  ranked = false; T.rankDelta = 0;
  $('mvp').hidden = true; $('killcam').hidden = true;
  gg = false; T.gg = {}; T.ggWin = ''; clearNades();
  if (missile) { scene.remove(missile.m); missile = null; } scanT = 0;
  for (const e of [...T.ents.values()]) removeEnt(e);
  Object.assign(T, { bots: [], botMap: {}, isHost: false, hostPeer: null, sc: { b: 0, r: 0 }, ep: 0, win: '', winT: 0, prevWin: '', myDm: {}, seenDm: {}, seenHd: {}, hd: {}, hk: {},
    lastDeaths: {}, beats: {}, kf: [], kfSeq: 0, shownSeq: 0, lastHb: null, sendT: 0, humans: [], st: {}, bdT: 0 });
  boardTap = false; $('board').hidden = true; $('hud').classList.remove('board-on');
  P.kills = 0; P.matchDeaths = 0; P.killer = ''; myVote = null; voteEl.hidden = true; clearBullets();
  hud.feed.textContent = '';
}

/* ---------- online lobby ---------- */
function setLobby() {
  if (!room) return;
  room.presence({ n: playerName, st: state === 'play' || state === 'paused' ? (ranked ? 'ranked' : gg ? 'gg' : mode) : 'menu', rk: rankIdx(), bn: IDN.bn, em: IDN.em }).catch(() => {});
}
function renderOnline() {
  const el = $('online');
  if (!room) { el.textContent = 'Offline · bots fill every slot'; el.classList.remove('live'); return; }
  const n = lobbyPeers.length || 1, inBattle = lobbyPeers.filter(p => !p.sameTab && p.presence && p.presence.st === 'tdm').length;
  el.classList.toggle('live', n > 1);
  const fo = FRIENDS.filter(f => friendStatus(f).on).length;
  el.textContent = (n > 1 ? `${n} online${inBattle ? ' · ' + inBattle + ' in battle' : ''}` : 'Only you online · bots fill every slot') + (fo ? ' · ' + fo + ' friend' + (fo > 1 ? 's' : '') + ' online' : '');
}
(async () => {
  try { room = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { room = null; }
  if (!room) { renderOnline(); return; }
  room.onPeers(ch => { lobbyPeers = ch.peers; const me = ch.peers.find(p => p.sameTab); if (me && !troom) myPeer = me.peer; renderOnline(); if (!$('pane-career').hidden) renderFriends(); }, () => { room = null; renderOnline(); });
  setLobby(); renderOnline();
  if (party) enterParty(party);
})();
setTimeout(() => { if (!room) renderOnline(); }, 2500);

/* ---------- menu: tabs, loadout, settings, career ---------- */
let menuMode = 'main';
function showTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
  ['play', 'loadout', 'pass', 'shop', 'settings', 'career'].forEach(n => { $('pane-' + n).hidden = n !== name; });
  if (name === 'career') { renderCareer(); try { renderPShop(); } catch (e) {} cloudUI(); glbLoad(); try { friendsRefresh(); cwLoad(); } catch (e) {} }
  if (name === 'settings') renderAdmin();
  if (name === 'play') { try { renderRank(); renderProfile(); } catch (e) {} }
  if (name === 'pass') renderPass();
  if (name === 'shop') renderShop();
  if (name === 'play') renderDaily();
  if (name === 'loadout') renderLoadout();
}
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));
function showMenu(which) {
  try { $('recap').hidden = true; } catch (e) {}
  if (which === 'main') { SPV = null; document.body.classList.remove('spectating'); }
  try { closePW(false); } catch (e) {}
  document.body.classList.remove('hardcore');
  try { if (FKC) { scene.remove(FKC.ksol.g); scene.remove(FKC.vsol.g); FKC = null; } if (FIN) { scene.remove(FIN.me.g); scene.remove(FIN.vic.g); FIN = null; } $('finBars').hidden = true; $('hud').style.visibility = ''; } catch (e) {}
  window.__dlBusy = false; setTimeout(() => { try { window.__dlUpd && window.__dlUpd(); } catch (e) {} }, 1500);
  try { $('rangeHud').hidden = true; TUT.on = false; $('tutBox').hidden = true; $('rangeGun').hidden = false; $('tutNote').hidden = !!store.get('tutDone', false) || !!store.get('tutSkip', false) || (C && C.kills > 20); } catch (e) {}
  document.body.classList.remove('ingame');
  menuMode = which;
  $('menu').hidden = false; $('hud').hidden = true;
  if (which === 'main') { renderDaily(); renderRank(); showGift(); try { renderXmas(); } catch (e) {} }
  try { renderChip(); } catch (e) {}
  $('playMain').hidden = which !== 'main'; $('playPause').hidden = which !== 'pause'; $('playOver').hidden = which !== 'over';
  $('tabPlay').textContent = which === 'pause' ? 'Match' : 'Play';
  showTab('play');
  input.fire = false; input.mx = input.mz = 0; input.ldx = input.ldy = 0; input.jump = false; stickId = lookId = fireId = adsId = null; P.ads = false;
  fireBtn.classList.remove('on'); stickEl.style.opacity = 0;
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
  setLobby();
}
// iPad: the keyboard or a stray swipe can leave the page shifted up, hiding the top of the HUD. Snap it back.
function fixViewport() {
  try { if (document.activeElement && document.activeElement.blur && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) document.activeElement.blur(); } catch (e) {}
  const se = document.scrollingElement || document.documentElement;
  if (window.scrollX || window.scrollY || se.scrollTop || document.body.scrollTop) { window.scrollTo(0, 0); se.scrollTop = 0; document.body.scrollTop = 0; }
}
window.addEventListener('orientationchange', () => setTimeout(fixViewport, 300));
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (state === 'play') setTimeout(fixViewport, 100); });
function hideMenu() {
  window.__dlBusy = true; document.body.classList.toggle('hardcore', hcore && mode === 'tdm');
  try { if (MOP.sol) MOP.sol.g.visible = false; if (MOP.light) MOP.light.visible = false; } catch (e) {}
  fixViewport(); resize();
  const ns=document.getElementById('netstat'); if(ns)ns.hidden=true;
  $('menu').hidden = true; $('hud').hidden = false; document.body.classList.add('ingame'); document.body.classList.toggle('hq', S.quality === 'high' || S.quality === 'ultra');
  const tdm = mode === 'tdm';
  if (tdm) { const bl = document.querySelector('#scorebar .tn.t-b'), rl = document.querySelector('#scorebar .tn.t-r'); if (bl && rl) { bl.textContent = gg ? 'YOU' : duel ? (P.team === 'b' ? 'YOU' : 'RIVAL') : 'DELTA'; rl.textContent = gg ? 'LEADER' : duel ? (P.team === 'r' ? 'YOU' : 'RIVAL') : 'VIPER'; } }
  $('scorebar').hidden = !tdm; $('waveTag').hidden = tdm; hud.kd.hidden = !tdm;
  $('statLabel').textContent = tdm ? 'Eliminations' : zmb ? 'Points' : 'Score';
  $('zBuy').hidden = !zmb; $('zPow').hidden = true;
  $('scGoal').textContent = gg ? 'OF ' + GG_GUNS.length : 'TO ' + SCORE_LIMIT;
  setLobby();
}
let PREV = {};
function renderMaps() {
  const box = $('mapList'); box.textContent = '';
  for (const [k, m] of Object.entries(MAPS)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mcard'; b.setAttribute('aria-pressed', String(selMap === k));
    b.innerHTML = '<i></i><b></b><span></span>'; b.children[0].style.background = m.col; b.children[1].textContent = m.name; b.children[2].textContent = m.desc;
    b.addEventListener('click', () => { selMap = k; store.set('map', k); renderMaps(); if (state === 'menu' || state === 'over') buildMap(k); });
    box.appendChild(b);
  }
}
const voteEl = $('vote'), voteRow = $('voteRow'); let myVote = null;
$('voteTitle').textContent = isTouch ? 'Tap to vote for the next map' : 'Vote for the next map: press 1 to ' + Math.min(9, Object.keys(MAPS).length) + ' (0 = 10)';
Object.keys(MAPS).forEach((k, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'vbtn'; b.dataset.map = k;
  b.innerHTML = '<b></b><span></span><em>0</em>'; b.children[0].textContent = (i + 1) + '. ' + MAPS[k].name; b.children[1].textContent = MAPS[k].desc;
  b.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); castVote(k); });
  voteRow.appendChild(b);
});
function castVote(k) { if (mode !== 'tdm' || !T.win || !MAPS[k]) return; myVote = k; sfx.hit(); }
function voteCounts(hs) { const c = {}; hs.forEach(h => { const v = h.me ? myVote : h.pr.mv; if (MAPS[v]) c[v] = (c[v] || 0) + 1; }); return c; }
function updVote(hs) {
  const show = mode === 'tdm' && !!T.win && state === 'play';
  voteEl.hidden = !show; if (!show) return;
  const c = voteCounts(hs);
  voteRow.querySelectorAll('.vbtn').forEach(b => { b.querySelector('em').textContent = c[b.dataset.map] || 0; b.setAttribute('aria-pressed', String(myVote === b.dataset.map)); });
}
function pickNextMap(hs) {
  const c = voteCounts(hs), top = Math.max(0, ...Object.values(c));
  let opts = top > 0 ? Object.keys(c).filter(k => c[k] === top) : Object.keys(MAPS).filter(k => k !== curMap);
  return opts[Math.floor(Math.random() * opts.length)] || curMap;
}
function renderLoadout() {
  const box = $('weaponList'); box.textContent = '';
  for (const [key, w] of Object.entries(WEAPONS)) {
    const owned = weaponOwned(key);
    if (w.premium && w.premium > SEASON && !owned) continue; // next season's premium weapon stays hidden
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wcard' + (w.premium ? ' prem' : '') + (owned ? '' : ' locked'); b.setAttribute('aria-pressed', String(loadout === key));
    const statNames = ['Damage', 'Fire rate', 'Range', 'Handling'];
    b.innerHTML = `<div class="wtop"><span class="wname"></span><span class="equipped">EQUIPPED</span></div><span class="wcls"></span>
      ${PREV[key] ? `<img alt="" src="${PREV[key]}">` : '<span class="ph"></span>'}
      <div class="bars">${statNames.map((n, i) => `<span class="label">${n}</span><span class="bar"><i style="width:${Math.round(w.stats[i] * 100)}%"></i></span>`).join('')}<span class="label">Level ${wLevel(key)}</span><span class="bar lv"><i style="width:${wLevel(key) >= WLV_MAX ? 100 : Math.round(((WL[key] || 0) - WLV_KILLS[wLevel(key) - 1]) / (WLV_KILLS[wLevel(key)] - WLV_KILLS[wLevel(key) - 1]) * 100)}%"></i></span><span class="label">Magazine</span><span class="num">${w.mag}</span></div>
      <small class="wlvtxt">${wLevel(key) >= WLV_MAX ? 'Max level · ' + (WL[key] || 0) + ' kills' : (WL[key] || 0) + ' / ' + WLV_KILLS[wLevel(key)] + ' kills to level ' + (wLevel(key) + 1)}</small>`;
    b.querySelector('.wname').textContent = w.name; b.querySelector('.wcls').textContent = w.cls + (owned ? '' : w.premium === SEASON ? ' · Premium pass, reach tier ' + BP_TIERS : ' · Season ' + w.premium + ' Premium reward');
    if (!owned) { b.setAttribute('aria-disabled', 'true'); b.addEventListener('click', () => { banner('LOCKED', w.premium === SEASON ? 'Reach tier ' + BP_TIERS + ' with the Premium pass to unlock the ' + w.name : 'The ' + w.name + ' was the Season ' + w.premium + ' Premium reward', 2.5); showTab('pass'); }); box.appendChild(b); continue; }
    b.addEventListener('click', () => { loadout = key; store.set('loadout', key); renderLoadout(); if (state === 'menu' || state === 'over') equip(key); });
    box.appendChild(b);
  }
  renderSecondary(); renderSkins(); renderTitles();
}
function renderSecondary() {
  const box = $('secList'); if (!box) return; box.textContent = '';
  for (const key of SECONDARIES) { const w = WEAPONS[key]; if (!w || !weaponOwned(key)) continue;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wcard'; b.setAttribute('aria-pressed', String(secondary === key));
    b.innerHTML = `<div class="wtop"><span class="wname"></span><span class="equipped">EQUIPPED</span></div><span class="wcls"></span>${PREV[key] ? `<img alt="" src="${PREV[key]}">` : '<span class="ph"></span>'}`;
    b.querySelector('.wname').textContent = w.name; b.querySelector('.wcls').textContent = w.cls + ' · secondary';
    b.addEventListener('click', () => { secondary = key; store.set('secondary', key); renderSecondary(); }); box.appendChild(b); }
}
function swatchCard(label, colors, pressed, locked, lockTxt, onPick) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'skin'; b.setAttribute('aria-pressed', String(pressed));
  b.innerHTML = '<span class="sw">' + colors.map(c => '<i style="background:' + SW(c) + '"></i>').join('') + '</span><span></span><small></small>';
  b.children[1].textContent = label; b.children[2].textContent = locked ? lockTxt : (pressed ? 'Equipped' : 'Tap to equip');
  if (locked) b.disabled = true; else b.addEventListener('click', onPick);
  return b;
}
function unlockTier(kind, id) { for (const [t, r] of Object.entries(BP_REWARDS)) if (r[0] === kind && r[1] === id) return +t; return 1; }
function perkCard(it, pressed, onPick) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'perk'; b.setAttribute('aria-pressed', String(pressed));
  b.innerHTML = '<span class="pi"></span><b></b><small></small>'; b.children[0].textContent = it.i; b.children[1].textContent = it.n; b.children[2].textContent = it.d;
  b.addEventListener('click', onPick); return b;
}
function renderBlueprint() {
  const box = $('bpList'); if (!box) return; box.textContent = ''; const w = loadout, d = BP_DEFS[w];
  if (!d) { const s2 = document.createElement('span'); s2.className = 'amsg'; s2.textContent = 'This gun has no blueprint.'; box.appendChild(s2); return; }
  const sw = '#' + d.g.toString(16).padStart(6, '0');
  box.appendChild(perkCard({ i: '✦', n: 'Standard', d: 'The normal look (camos work).' }, !WBP[w], () => { delete WBP[w]; store.set('wbp', WBP); if (P.w === w) { buildGun(w); applyCamo(); } renderBlueprint(); }));
  const c = perkCard({ i: '◆', n: WEAPONS[w].name + ' “' + d.n + '”', d: bpUnlocked(w) ? 'Custom colours with glowing accents.' : 'Reach level ' + BP_LV + ' with the ' + WEAPONS[w].name + ' to unlock (now level ' + wLevel(w) + ').' }, bpActive(w), () => { if (!bpUnlocked(w)) return; WBP[w] = 1; store.set('wbp', WBP); if (P.w === w) { buildGun(w); applyCamo(); } renderBlueprint(); });
  c.querySelector('.pi').style.color = sw; c.querySelector('.pi').style.textShadow = '0 0 10px ' + sw; if (!bpUnlocked(w)) c.classList.add('locked'); box.appendChild(c);
}
function renderAtts() {
  try { renderBlueprint(); } catch (e) {}
  const w = loadout, lv = wLevel(w), box = $('attList'); box.textContent = '';
  const cur = Array.isArray(WATT[w]) ? WATT[w] : [];
  $('attHead').textContent = 'Attachments · ' + WEAPONS[w].name + ' (level ' + lv + ') · up to 2';
  for (const a of ATTS) {
    const locked = lv < a.lvl, it = { i: locked ? '🔒' : a.i, n: a.n, d: locked ? 'Unlocks at ' + WEAPONS[w].name + ' level ' + a.lvl + '.' : a.d };
    const b = perkCard(it, cur.includes(a.id), () => {
      if (locked) { banner('LOCKED', 'Get ' + WEAPONS[w].name + ' to level ' + a.lvl + ' to unlock the ' + a.n, 2.2); return; }
      let l = cur.filter(x => x !== a.id); if (!cur.includes(a.id)) { l.push(a.id); while (l.length > 2) l.shift(); }
      WATT[w] = l; store.set('watt', WATT); if (P.w === w) { buildGun(w); applyCamo(); P.ammo = Math.min(P.ammo, magOf(w)); updHud(); } renderAtts();
    });
    if (locked) b.classList.add('locked');
    box.appendChild(b);
  }
}
function renderPerks() {
  renderAtts(); try { renderKSList(); } catch (e) {}
  const wl = $('wcList'); wl.textContent = '';
  WILDCARDS.forEach(w => wl.appendChild(perkCard(w, PK.wc === w.id, () => { PK.wc = w.id; normalizePerks(); store.set('perks', PK); renderPerks(); })));
  const rows = $('perkRows'); rows.textContent = '';
  $('perkHead').textContent = PK.wc === 'rulebreaker' ? 'Perks · pick any 3' : PK.wc === 'hoarder' ? 'Perks · 2 per slot' : 'Perks · 1 per slot';
  for (const t of [1, 2, 3]) {
    const lab = document.createElement('span'); lab.className = 'label'; lab.textContent = 'Perk ' + t; rows.appendChild(lab);
    const g = document.createElement('div'); g.className = 'perks';
    PERKS.filter(p => p.t === t).forEach(p => g.appendChild(perkCard(p, hasPerk(p.id), () => {
      let sel = PK.sel.filter(x => x !== p.id);
      if (hasPerk(p.id)) { if (PK.wc === 'rulebreaker' || (PK.wc === 'hoarder' && PK.sel.filter(x => perkTier(x) === t).length > 1)) PK.sel = sel; }
      else if (PK.wc === 'rulebreaker') { sel.push(p.id); PK.sel = sel.slice(-3); }
      else { const max = PK.wc === 'hoarder' ? 2 : 1, same = sel.filter(x => perkTier(x) === t); if (same.length >= max) sel = sel.filter(x => x !== same[0]); sel.push(p.id); PK.sel = sel; }
      normalizePerks(); store.set('perks', PK); renderPerks();
    })));
    rows.appendChild(g);
  }
}
function renderIdent() {
  const pv = $('ccPrev'); pv.textContent = ''; pv.appendChild(cardEl(playerName, IDN.bn, IDN.em, 'Your calling card · ◎ ' + WALLET.coins.toLocaleString()));
  const tile = (box, own, sel, label, price, html, onTap) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cctile' + (sel ? ' sel' : '') + (own ? '' : ' lock');
    b.innerHTML = html + '<span class="ccl"></span><span class="ccp"></span>'; b.querySelector('.ccl').textContent = label; b.querySelector('.ccp').textContent = sel ? 'Equipped' : own ? 'Tap to equip' : '◎ ' + price.toLocaleString(); b.addEventListener('click', onTap); box.appendChild(b); };
  const buy = (list, k, price, name) => { if (WALLET.coins < price) { banner('NOT ENOUGH COINS', 'You need ◎ ' + price.toLocaleString() + ' for ' + name, 2); return false; } WALLET.coins -= price; list.push(k); saveWallet(); updCoins(); try { sfx.head(); } catch (e) {} return true; };
  const bl = $('bnList'); bl.textContent = '';
  for (const [k, b] of Object.entries(BANNERS)) tile(bl, ownsBanner(k), IDN.bn === k, b.n, b.p, '<span class="ccsw" style="background:' + b.css + '"></span>', () => {
    if (!ownsBanner(k) && !buy(WALLET.banners, k, b.p, b.n)) return; IDN.bn = k; store.set('ident', IDN); renderIdent(); try { setLobby(); } catch (e) {} });
  const el = $('emList'); el.textContent = '';
  for (const [k, m] of Object.entries(EMBLEMS)) tile(el, ownsEmblem(k), IDN.em === k, m.n, m.p, '<span class="ccem">' + m.e + '</span>', () => {
    if (!ownsEmblem(k) && !buy(WALLET.emblems, k, m.p, m.n)) return; IDN.em = k; store.set('ident', IDN); renderIdent(); try { setLobby(); } catch (e) {} });
}
// ---------- playtime rewards: time spent in matches (saved in your career, so it travels with your account) ----------
function fmtPlay(sec) { sec = Math.max(0, sec | 0); const h = sec / 3600 | 0, m = (sec % 3600) / 60 | 0; return h ? h + 'h' + (m ? ' ' + m + 'm' : '') : Math.max(1, m) + 'm'; }
setInterval(() => { if (state !== 'play' || document.hidden) return; const before = C.playT || 0; C.playT = before + 5; if ((C.playT / 5 | 0) % 6 === 0) saveC();
  for (const d of Object.values(SKINS)) if (d.play && before < d.play && C.playT >= d.play) { saveC(); try { banner('PLAYTIME REWARD', d.name + ' skin unlocked · check Loadout', 3.5); } catch (e) {} } }, 5000);
function renderSkins() {
  renderPerks(); renderIdent(); try { renderOPM(); } catch (e) {}
  const sb = $('skinList'), cb = $('camoList'); if (!sb) return; sb.textContent = ''; cb.textContent = ''; const pt = $('playTimeNote'); if (pt) pt.textContent = '⏱ Time played: ' + fmtPlay(C.playT || 0) + ' · Recruit, Veteran, Elite Ops, Warlord and Immortal unlock free the longer you play';
  for (const [k, d] of Object.entries(SKINS)) {
    const locked = !bpOwned('skin', k), pressed = mySkin === k;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'skin'; b.setAttribute('aria-pressed', String(pressed));
    const sw = '<span class="sw">' + [d.helm == null ? 0x4d5a68 : d.helm, d.vest, d.solid != null ? d.solid : (d.tint || 0x5f6b78)].map(c => '<i style="background:' + SW(c) + '"></i>').join('') + '</span>';
    b.innerHTML = (SKINPREV[k] ? '<img class="skinimg" alt="" src="' + SKINPREV[k] + '">' : sw) + '<span></span><small></small>';
    b.children[1].textContent = d.name; b.children[2].textContent = locked ? (d.ny ? '🎆 Free Dec 31 – Jan 2' : d.play ? '⏱ ' + fmtPlay(d.play - (C.playT || 0)) + ' left' : d.pass ? 'Season ' + d.pass + ' pass' : d.pshop ? '★ Prestige shop' : d.crate ? (d.only ? 'Vault crate' : 'Shop crate') : PREMIUM_SKINS.has(k) ? 'Premium pass' : 'Locked') : (pressed ? 'Equipped' : 'Tap to equip');
    if (locked) b.disabled = true; else b.addEventListener('click', () => { mySkin = k; store.set('skin', k); renderSkins(); });
    sb.appendChild(b);
  }
  const w = loadout, cur = camoOf(w);
  $('camoHead').textContent = 'Weapon camo · ' + WEAPONS[w].name + ' · Level ' + wLevel(w);
  for (const [k, d] of Object.entries(CAMOS)) cb.appendChild(swatchCard(d.name, k === 'none' ? [0x2a2c2e, 0x55595d, 0x8a7a5a] : d.c.map(c => c === 0xffffff ? 0x555a5e : c), cur === k, !camoOwned(k, w), d.pshop ? '★ Prestige shop' : d.crate ? (d.only ? 'Vault crate' : 'Shop crate') : d.season && d.season !== SEASON ? 'Season ' + d.season + ' pass' : d.kills ? (d.kills === 'all' ? 'Mastery: 100 kills with every gun (' + Object.keys(WEAPONS).filter(q => !WEAPONS[q].premium && (WL[q] || 0) >= 100).length + '/' + Object.keys(WEAPONS).filter(q => !WEAPONS[q].premium).length + ')' : d.kills + ' kills with this gun (' + (WL[w] || 0) + ')') : d.lvl ? 'Gun level ' + d.lvl : 'Pass tier ' + unlockTier('camo', k),
    () => { WCAMO[w] = k; store.set('wcamo', WCAMO); if (P.w === w) applyCamo(); renderSkins(); }));
}
function ownedTitles() { const l = [''].concat(BP.owned.filter(k => k.startsWith('title:')).map(k => k.slice(6))); for (const [t, r] of Object.entries(BP_REWARDS)) if (r[0] === 'title' && bpTier() >= +t && !l.includes(r[1])) l.push(r[1]); if (everPremium()) l.push('VIP'); return l; }
function renderTitles() {
  const box = $('titleList'); if (!box) return; box.textContent = '';
  const list = ownedTitles();
  list.forEach(tt => { const b = document.createElement('button'); b.type = 'button'; b.className = 'skin'; b.setAttribute('aria-pressed', String(myTitle === tt));
    b.innerHTML = '<span></span><small></small>'; b.children[0].textContent = tt || 'No title'; b.children[1].textContent = myTitle === tt ? 'Equipped' : 'Tap to equip';
    b.addEventListener('click', () => { myTitle = tt; store.set('title', tt); renderTitles(); if (!$('pane-pass').hidden) renderPass(); }); box.appendChild(b); });
  if (list.length <= 1) { const sm = document.createElement('small'); sm.style.cssText = 'opacity:.7;grid-column:1/-1'; sm.textContent = 'Rank up the battle pass to earn titles, then equip them here.'; box.appendChild(sm); }
}
const RAR = { common: { n: 'Common', refund: 50 }, rare: { n: 'Rare', refund: 100 }, epic: { n: 'Epic', refund: 200 }, legendary: { n: 'Legendary', refund: 400 } };
const RAR_COL = { common: '#c8c8c0', rare: '#4aa8ff', epic: '#c08aff', legendary: '#ffb02e' };
const CRATES = {
  field: { name: 'Field Crate', icon: '📦', price: 320, odds: { common: 55, rare: 28, epic: 13, legendary: 4 } },
  elite: { name: 'Elite Crate', icon: '🎁', price: 750, odds: { common: 20, rare: 40, epic: 28, legendary: 12 } },
  vault: { name: 'Vault Crate', icon: '💎', price: 1000, odds: { rare: 25, epic: 45, legendary: 30 }, note: 'No commons. Only crate with Phantom, Voidwalker and Aurora.' },
};
function crateItems() {
  return [...Object.entries(SKINS).filter(([k, d]) => d.crate).map(([k, d]) => ({ kind: 'skin', id: k, name: d.name, r: d.crate, only: d.only })),
          ...Object.entries(CAMOS).filter(([k, d]) => d.crate).map(([k, d]) => ({ kind: 'camo', id: k, name: d.name, r: d.crate, only: d.only }))];
}
const itemOwned = it => (it.kind === 'skin' ? WALLET.skins : WALLET.camos).includes(it.id);
function itemVisual(it) {
  if (it.kind === 'skin' && SKINPREV[it.id]) return '<img alt="" src="' + SKINPREV[it.id] + '">';
  const d = it.kind === 'skin' ? SKINS[it.id] : CAMOS[it.id];
  const cols = it.kind === 'skin' ? [d.helm, d.vest, d.tint] : d.c;
  return '<span class="sw">' + cols.map(c => '<i style="background:' + SW(c) + '"></i>').join('') + '</span>';
}
const PITY = 10; // a Legendary is guaranteed on the 10th crate (per crate type) without one
const DAILY_PRICE = { common: 400, rare: 800, epic: 1300, legendary: 2000 };
function dailyShopItem() { const d = Math.floor(Date.now() / 864e5), all = crateItems(); return all[(d * 7 + 3) % all.length]; }
function rollCrate(key) {
  const o = CRATES[key].odds; let x = Math.random() * 100, r = 'common';
  for (const [k, v] of Object.entries(o)) { if ((x -= v) < 0) { r = k; break; } }
  if ((WALLET.pity[key] || 0) >= PITY - 1) r = 'legendary';
  const pool = cratePool(key, r);
  return pool[Math.floor(Math.random() * pool.length)];
}
function cratePool(key, r) { return crateItems().filter(i => i.r === r && (!i.only || i.only === key)); }
function showOdds(key) {
  const c = CRATES[key], box = $('oddsList'); box.textContent = '';
  $('oddsTitle').textContent = c.name + ' · ◎ ' + c.price;
  $('oddsNote').textContent = c.note || 'Duplicates refund coins: Common 50 · Rare 100 · Epic 200 · Legendary 400.';
  for (const [r, v] of Object.entries(c.odds)) {
    const pool = cratePool(key, r); if (!v || !pool.length) continue;
    const h = document.createElement('div'); h.className = 'orar rar-' + r; h.innerHTML = '<span></span><span></span>';
    h.children[0].textContent = RAR[r].n; h.children[1].textContent = v + '%'; box.appendChild(h);
    pool.forEach(it => {
      const row = document.createElement('div'); row.className = 'oitem' + (itemOwned(it) ? ' own' : '');
      row.innerHTML = '<span class="ov">' + itemVisual(it) + '</span><span class="on"></span><span class="op"></span>';
      row.children[1].textContent = it.name + (it.kind === 'skin' ? ' · skin' : ' · camo') + (it.only ? ' ★' : '') + (itemOwned(it) ? ' ✓' : '');
      row.children[2].textContent = (Math.round(v / pool.length * 100) / 100) + '%';
      box.appendChild(row);
    });
  }
  $('oddsBox').hidden = false;
}
let revealItem = null, revealForced = false;
function openCrate(key) {
  const c = CRATES[key]; if (WALLET.coins < c.price) return;
  WALLET.coins -= c.price; C.crates = (C.crates || 0) + 1; saveC();
  const forced = (WALLET.pity[key] || 0) >= PITY - 1;
  const it = rollCrate(key), list = it.kind === 'skin' ? WALLET.skins : WALLET.camos, dupe = list.includes(it.id);
  WALLET.pity[key] = it.r === 'legendary' ? 0 : (WALLET.pity[key] || 0) + 1; revealForced = forced;
  if (dupe) WALLET.coins += RAR[it.r].refund; else list.push(it.id);
  saveWallet(); updCoins(); renderShop();
  // little roll animation, then the reveal
  const all = crateItems().filter(i => !i.only || i.only === key), rv = $('reveal'); rv.hidden = false; revealItem = null;
  $('rvEquip').hidden = true; $('rvClose').hidden = true; $('rvMsg').textContent = 'Opening ' + c.name + '…';
  let n = 0; const spin = setInterval(() => {
    const f = all[Math.floor(Math.random() * all.length)];
    $('rvImg').innerHTML = itemVisual(f); $('rvName').textContent = f.name; $('rvRar').textContent = RAR[f.r].n; $('rvRar').style.color = RAR_COL[f.r]; $('rvBox').style.borderColor = RAR_COL[f.r];
    try { sfx.hit(); } catch (e) {}
    if (++n >= 16) { clearInterval(spin); showReveal(it, dupe); }
  }, 85);
}
function showReveal(it, dupe) {
  revealItem = it;
  $('rvImg').innerHTML = itemVisual(it); $('rvName').textContent = it.name + (it.kind === 'skin' ? ' skin' : ' camo');
  $('rvRar').textContent = RAR[it.r].n; $('rvRar').style.color = RAR_COL[it.r]; $('rvBox').style.borderColor = RAR_COL[it.r];
  $('rvMsg').textContent = (revealForced ? 'Bad-luck protection: guaranteed Legendary! ' : '') + (dupe ? 'Duplicate — you already own it. Refunded ' + RAR[it.r].refund + ' coins.' : 'NEW! Added to your collection.' + (it.kind === 'camo' ? ' Equip puts it on your ' + WEAPONS[loadout].name + '.' : ''));
  $('rvEquip').hidden = false; $('rvClose').hidden = false;
  try { sfx.head(); } catch (e) {}
}
$('rvClose').addEventListener('click', () => { $('reveal').hidden = true; });
$('oddsClose').addEventListener('click', () => { $('oddsBox').hidden = true; });
$('oddsBox').addEventListener('click', ev => { if (ev.target.id === 'oddsBox') $('oddsBox').hidden = true; });
$('rvEquip').addEventListener('click', () => {
  const it = revealItem; if (!it) return;
  if (it.kind === 'skin') { mySkin = it.id; store.set('skin', it.id); }
  else { WCAMO[loadout] = it.id; store.set('wcamo', WCAMO); if (P.w === loadout) applyCamo(); }
  $('rvEquip').hidden = true; $('rvMsg').textContent = 'Equipped.'; renderSkins();
});
function renderShop() {
  updCoins(); bjRender(BJ.live);
  { const it = dailyShopItem(), own = itemOwned(it), price = DAILY_PRICE[it.r], box = $('dailyItem');
    const ms = 864e5 - Date.now() % 864e5;
    box.innerHTML = '<span class="dv">' + itemVisual(it) + '</span><div style="display:grid;gap:3px"><span class="label">Daily item · new in ' + Math.floor(ms / 36e5) + 'h ' + Math.floor(ms / 6e4) % 60 + 'm</span><span class="dn"></span><span class="pmsg"></span></div><button class="btn go" type="button"></button>';
    box.querySelector('.dn').textContent = it.name; box.querySelector('.pmsg').innerHTML = '<span class="rar-' + it.r + '">' + RAR[it.r].n + '</span> ' + (it.kind === 'skin' ? 'skin' : 'camo') + ' · buy it directly, no crate';
    const b = box.querySelector('.btn');
    if (own) { b.textContent = 'Owned ✓'; b.disabled = true; }
    else if (WALLET.coins < price) { b.textContent = 'Need ◎ ' + price; b.disabled = true; }
    else { b.textContent = 'Buy · ◎ ' + price; b.addEventListener('click', () => {
      if (itemOwned(it) || WALLET.coins < price) return;
      WALLET.coins -= price; (it.kind === 'skin' ? WALLET.skins : WALLET.camos).push(it.id); saveWallet(); updCoins(); renderShop();
      revealForced = false; $('reveal').hidden = false; showReveal(it, false); $('rvMsg').textContent = 'Bought! ' + $('rvMsg').textContent;
    }); } }
  const cl = $('crateList'); cl.textContent = '';
  for (const [key, c] of Object.entries(CRATES)) {
    const d = document.createElement('div'); d.className = 'crate' + (key === 'field' ? '' : ' ' + key);
    d.innerHTML = '<div class="chead"><span class="cname"></span><button class="qbtn" type="button" aria-label="Show odds and items">?</button></div><div class="cbox"></div><div class="odds"></div><button class="btn go" type="button"></button>';
    d.querySelector('.qbtn').addEventListener('click', () => showOdds(key));
    d.querySelector('.cname').textContent = c.name; d.querySelector('.cbox').textContent = c.icon;
    const od = d.querySelector('.odds');
    for (const [r, v] of Object.entries(c.odds)) { const a = document.createElement('span'), b = document.createElement('span'); a.className = 'rar-' + r; a.textContent = RAR[r].n; b.textContent = v + '%'; od.append(a, b); }
    const left = PITY - (WALLET.pity[key] || 0), pe = document.createElement('span'); pe.className = 'pity';
    pe.textContent = left <= 1 ? '★ Next crate is a guaranteed Legendary!' : 'Legendary guaranteed within ' + left + ' crates'; od.after(pe);
    const btn = d.querySelector('.btn'); btn.textContent = 'Open · ◎ ' + c.price;
    if (WALLET.coins < c.price) { btn.disabled = true; btn.textContent = 'Need ◎ ' + c.price + ' (' + (c.price - WALLET.coins) + ' more)'; }
    btn.addEventListener('click', () => openCrate(key));
    cl.appendChild(d);
  }
  const box = $('crateItems'); box.textContent = '';
  const order = { legendary: 0, epic: 1, rare: 2, common: 3 };
  crateItems().sort((a, b) => order[a.r] - order[b.r]).forEach(it => {
    const own = itemOwned(it), b = document.createElement('div'); b.className = 'skin rb-' + it.r + (own ? '' : ' notown');
    b.innerHTML = (it.kind === 'skin' && SKINPREV[it.id] ? '<img class="skinimg" alt="" src="' + SKINPREV[it.id] + '">' : itemVisual(it)) + '<span></span><small></small>';
    b.children[1].textContent = it.name; b.children[2].innerHTML = '<span class="rar-' + it.r + '">' + RAR[it.r].n + '</span> ' + (it.kind === 'skin' ? 'skin' : 'camo') + ' · ' + (own ? 'Owned' : 'Not owned');
    box.appendChild(b);
  });
}
function renderDaily() {
  dailyRoll();
  const can = DAILY.claimed !== dayKey(), y = dayKey(Date.now() - 864e5);
  const next = can ? (DAILY.claimed === y ? DAILY.streak + 1 : 1) : DAILY.streak, amt = DAILY_COINS[Math.min(Math.max(next, 1), 7) - 1];
  $('dailyStreak').textContent = 'Day ' + Math.max(next, 1) + (next >= 7 ? ' 🔥' : '');
  $('dailyRwTxt').textContent = can ? 'Login reward: ◎ ' + amt + ' coins. Come back every day for bigger rewards (up to 400).' : 'Claimed ◎ ' + amt + ' today. Come back tomorrow for ◎ ' + DAILY_COINS[Math.min(next + 1, 7) - 1] + '.';
  const b = $('dailyClaim'); b.disabled = !can; b.textContent = can ? 'Claim ◎ ' + amt : 'Claimed ✓';
  const day = ((Math.max(next, 1) - 1) % 7) + 1; $('dailyRow').innerHTML = DAILY_COINS.map((c, i) => '<div class="' + (i + 1 < day || (!can && i + 1 === day) ? 'got' : i + 1 === day ? 'now' : '') + '">D' + (i + 1) + '<br>' + c + '</div>').join('');
  const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), ms = mid - now;
  $('dailyReset').textContent = 'New challenges in ' + Math.floor(ms / 36e5) + 'h ' + Math.floor(ms / 6e4) % 60 + 'm';
  const box = $('dailyCh'); box.textContent = '';
  for (const c of DAILY.ch) {
    const d = document.createElement('div'); d.className = 'dch' + (c.done ? ' done' : '');
    d.innerHTML = '<span class="t"></span><span class="rw"></span><span class="bar"><i></i></span>';
    d.children[0].textContent = (c.done ? '✓ ' : '') + c.t + ' (' + c.p + '/' + c.n + ')';
    d.children[1].textContent = c.xp ? '+' + c.xp.toLocaleString() + ' XP' : '◎ ' + c.coins; if (c.coins) d.children[1].classList.add('cn');
    d.querySelector('i').style.width = Math.round(c.p / c.n * 100) + '%';
    box.appendChild(d);
  }
}
$('dailyClaim').addEventListener('click', () => {
  if (DAILY.claimed === dayKey()) return;
  DAILY.streak = DAILY.claimed === dayKey(Date.now() - 864e5) ? DAILY.streak + 1 : 1; DAILY.claimed = dayKey();
  store.set('daily', DAILY); const amt = DAILY_COINS[Math.min(DAILY.streak, 7) - 1]; addCoins(amt); try { sfx.head(); } catch (e) {}
  renderDaily();
});
/* ---------- blackjack (game coins only) ---------- */
const BJ = { bet: 25, shoe: [], p: [], d: [], live: false, dbl: false };
const BJ_MAX = 250;
function bjShoe() { const s = []; for (let k = 0; k < 6; k++) for (const su of ['♠', '♥', '♦', '♣']) for (const r of ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']) s.push({ r, su }); for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } return s; }
function bjDraw() { if (BJ.shoe.length < 60) BJ.shoe = bjShoe(); return BJ.shoe.pop(); }
function bjVal(h) { let v = 0, a = 0; for (const c of h) { v += c.r === 'A' ? 11 : 'JQK'.includes(c.r) || c.r === '10' ? 10 : +c.r; if (c.r === 'A') a++; } while (v > 21 && a) { v -= 10; a--; } return v; }
const bjBJ = h => h.length === 2 && bjVal(h) === 21;
function bjRender(hide) {
  const draw = (el, h, hideSecond) => { el.textContent = ''; h.forEach((c, i) => { const d = document.createElement('div'); if (hideSecond && i === 1) d.className = 'card back'; else { d.className = 'card' + ('♥♦'.includes(c.su) ? ' red' : ''); d.innerHTML = '<small></small><span></span>'; d.children[0].textContent = c.r; d.children[1].textContent = c.su; } el.appendChild(d); }); };
  draw($('bjD'), BJ.d, hide); draw($('bjP'), BJ.p, false);
  $('bjDv').textContent = BJ.d.length ? (hide ? '?' : bjVal(BJ.d)) : ''; $('bjPv').textContent = BJ.p.length ? bjVal(BJ.p) : '';
  $('bjBet').hidden = BJ.live; $('bjAct').hidden = !BJ.live;
  $('bjBet').querySelectorAll('[data-bet]').forEach(b => { b.setAttribute('aria-pressed', String(+b.dataset.bet === BJ.bet)); b.disabled = +b.dataset.bet > WALLET.coins; });
  $('bjDeal').disabled = WALLET.coins < BJ.bet; $('bjDeal').textContent = WALLET.coins < BJ.bet ? 'Need ◎ ' + BJ.bet : 'Deal · ◎ ' + BJ.bet;
  $('bjDbl').disabled = !(BJ.live && BJ.p.length === 2 && WALLET.coins >= BJ.bet);
}
function bjEnd(msg, payout) {
  BJ.live = false;
  if (payout > 0) { WALLET.coins += payout; saveWallet(); }
  updCoins(); $('bjMsg').textContent = msg; bjRender(false);
  { const sc = $('shopCoins'); if (sc) sc.textContent = WALLET.coins.toLocaleString(); }
  try { payout > BJ.bet * (BJ.dbl ? 2 : 1) ? sfx.head() : payout > 0 ? sfx.hit() : sfx.empty(); } catch (e) {}
}
function bjSettle() {
  const stake = BJ.bet * (BJ.dbl ? 2 : 1), pv = bjVal(BJ.p);
  if (pv > 21) return bjEnd('Bust! You lose ◎ ' + stake, 0);
  while (bjVal(BJ.d) < 17) BJ.d.push(bjDraw());
  const dv = bjVal(BJ.d);
  if (dv > 21) return bjEnd('Dealer busts! You win ◎ ' + stake, stake * 2);
  if (pv > dv) return bjEnd('You win ◎ ' + stake + '!', stake * 2);
  if (pv === dv) return bjEnd('Push — your ◎ ' + stake + ' bet is returned', stake);
  return bjEnd('Dealer wins. You lose ◎ ' + stake, 0);
}
$('bjBet').addEventListener('click', ev => { const b = ev.target.closest('[data-bet]'); if (!b || BJ.live) return; BJ.bet = Math.min(BJ_MAX, +b.dataset.bet); bjRender(false); });
$('bjDeal').addEventListener('click', () => {
  if (BJ.live || WALLET.coins < BJ.bet) return;
  WALLET.coins -= BJ.bet; saveWallet(); updCoins(); BJ.dbl = false; BJ.live = true;
  BJ.p = [bjDraw(), bjDraw()]; BJ.d = [bjDraw(), bjDraw()];
  if (bjBJ(BJ.p) || bjBJ(BJ.d)) {
    if (bjBJ(BJ.p) && bjBJ(BJ.d)) return bjEnd('Both blackjack — push', BJ.bet);
    if (bjBJ(BJ.p)) return bjEnd('BLACKJACK! You win ◎ ' + Math.floor(BJ.bet * 1.5), BJ.bet + Math.floor(BJ.bet * 1.5));
    return bjEnd('Dealer has blackjack. You lose ◎ ' + BJ.bet, 0);
  }
  $('bjMsg').textContent = 'Hit or stand?'; bjRender(true);
});
$('bjHit').addEventListener('click', () => { if (!BJ.live) return; BJ.p.push(bjDraw()); if (bjVal(BJ.p) >= 21) return bjSettle(); $('bjMsg').textContent = 'Hit or stand?'; bjRender(true); });
$('bjStand').addEventListener('click', () => { if (BJ.live) bjSettle(); });
$('bjDbl').addEventListener('click', () => { if (!BJ.live || BJ.p.length !== 2 || WALLET.coins < BJ.bet) return; WALLET.coins -= BJ.bet; saveWallet(); updCoins(); BJ.dbl = true; BJ.p.push(bjDraw()); bjSettle(); });
function renderPass() {
  $('premInfo').innerHTML = 'Each season has its own Premium code. Premium unlocks 3 exclusive operator skins — Gold Rush, Obsidian, Prism — plus the VIP title and +25% battle-pass XP for the season. Reach tier ' + BP_TIERS + ' with Premium to earn this season\'s weapon' + (PREM_W ? ': the <b>' + WEAPONS[PREM_W].name + '</b>.' : '.') + ' Skins, title and weapons you earn stay yours.';
  const pw = $('premWho'); if (pw) { pw.textContent = BP.premium ? 'Premium active ✓ — all premium skins and the VIP title are unlocked, with +25% XP.' : 'Not active. Enter a premium code to unlock the exclusive skins, VIP title and +25% XP.'; }
  if ($('premCode')) $('premCode').placeholder = BP.premium ? 'Gift code' : 'Premium or gift code';
  const t = bpTier(), into = t >= BP_TIERS ? BP_XP : BP.xp % BP_XP;
  { const ms = Math.max(0, seasonEnd(SEASON) - Date.now()), dd = Math.floor(ms / 864e5), hh = Math.floor(ms / 36e5) % 24; $('bpSeason').textContent = 'Season ' + SEASON + ' · ' + THEME.name + ' · free battle pass · ends in ' + dd + 'd ' + hh + 'h' + (BP.hist && BP.hist[SEASON - 1] ? ' · you finished Season ' + (SEASON - 1) + ' at tier ' + BP.hist[SEASON - 1] : ''); }
  $('bpTier').textContent = 'Tier ' + t + ' / ' + BP_TIERS;
  $('bpXp').textContent = BP.xp.toLocaleString() + ' XP' + (myTitle ? ' · “' + myTitle + '”' : '');
  $('bpFill').style.width = (t >= BP_TIERS ? 100 : Math.round(into / BP_XP * 100)) + '%';
  let nx = null; for (let i = t + 1; i <= BP_TIERS; i++) if (BP_REWARDS[i]) { nx = i; break; }
  const PWN = PREM_W ? WEAPONS[PREM_W].name : 'season weapon'; const vxLine = $('bpVx'); if (vxLine) vxLine.textContent = !PREM_W ? '' : weaponOwned(PREM_W) ? PWN + ' unlocked — equip it in the Loadout tab.' : 'Season ' + SEASON + ' Premium reward: the ' + PWN + ' at tier ' + BP_TIERS + (BP.premium ? ' — ' + (BP_TIERS - t) + ' tiers to go.' : ' — needs the Premium pass.');
  $('bpNext').textContent = t >= BP_TIERS ? 'Battle pass complete. Every reward is yours.' : (BP_XP - into) + ' XP to tier ' + (t + 1) + (nx ? ' · next reward at tier ' + nx + ': ' + rewardName(BP_REWARDS[nx]) : '');
  const box = $('bpTiers'); box.textContent = '';
  for (let i = 1; i <= BP_TIERS; i++) {
    const r = BP_REWARDS[i], d = document.createElement('div'); d.className = 'bp-tier' + (i <= t ? ' got' : '') + (i === t + 1 ? ' next' : '');
    let cols = [];
    if (r && r[0] === 'skin') { const s = SKINS[r[1]]; cols = [s.helm, s.vest, s.solid != null ? s.solid : s.tint]; }
    else if (r && r[0] === 'coins') cols = [0xf2c84b, 0x8a6a1a, 0xf2c84b];
    else if (r && r[0] === 'camo') cols = CAMOS[r[1]].c.map(c => c === 0xffffff ? 0x555a5e : c);
    d.innerHTML = '<span class="tn"></span>' + (cols.length ? '<span class="sw">' + cols.map(c => '<i style="background:' + SW(c) + '"></i>').join('') + '</span>' : '') + '<span class="rw"></span><span class="st"></span>';
    d.querySelector('.tn').textContent = 'TIER ' + i;
    d.querySelector('.rw').textContent = (i === 1 ? 'Standard skin + Factory camo' : r ? rewardName(r) : '+ Pass XP badge') + (i === BP_TIERS && PREM_W ? ' · PREMIUM: ' + WEAPONS[PREM_W].name : '');
    if (i === BP_TIERS && PREM_W) { d.classList.add('prem'); if (PREV[PREM_W]) { const im = document.createElement('img'); im.src = PREV[PREM_W]; im.alt = WEAPONS[PREM_W].name; d.insertBefore(im, d.querySelector('.rw')); } }
    const st = d.querySelector('.st'); st.style.opacity = '.7';
    if (r && r[0] === 'title' && i <= t) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.style.cssText = 'padding:4px 8px;font-size:11px'; b.textContent = myTitle === r[1] ? 'Shown' : 'Show title'; b.addEventListener('click', () => { myTitle = r[1]; store.set('title', myTitle); renderPass(); }); st.appendChild(b); }
    else st.textContent = i <= t ? 'Unlocked' : 'Locked';
    box.appendChild(d);
  }
}
/* ---------- party ---------- */
const PARTY_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function renderParty() {
  $('partyOut').hidden = !!party; $('partyInside').hidden = !party;
  if (!party) return;
  $('partyCode').textContent = party;
  const box = $('partyMembers'); box.textContent = '';
  const names = [playerName + ' (you)'];
  for (const p of partyPeers) if (!p.sameTab && p.presence && p.presence.n) names.push(String(p.presence.n).slice(0, 16) + (p.presence.st && p.presence.st !== 'menu' ? ' · in game' : ''));
  for (const n of names) { const c = document.createElement('span'); c.className = 'chip' + (n.endsWith('(you)') ? '' : ' hot'); c.textContent = n; box.appendChild(c); }
  const pm = $('partyMsg'); pm.style.color = '';
  if (names.length > 1) { pm.textContent = 'Party connected ✓ — ' + (names.length) + ' here. ' + (PLEAD ? 'You lead: whatever mode you start, your party joins you automatically.' : 'The party leader picks the mode: you join their game automatically.'); return; }
  const st = (window.__dsStat && window.__dsStat.state) || (room ? 'connecting' : 'offline');
  if (!room || st === 'offline') pm.textContent = 'Offline. The party code still works once you are back online.';
  else if (st === 'no-webrtc') { pm.style.color = 'var(--accent)'; pm.textContent = 'This browser cannot make online connections. Open the game in Safari or Chrome.'; }
  else if (st.indexOf('error') === 0) { pm.style.color = 'var(--accent)'; pm.textContent = 'Can\'t reach the match server right now — your Wi-Fi or school/work network may block it. Try again, or switch between Wi-Fi and cellular data.'; }
  else if (st === 'connecting' || st === 'joining') pm.textContent = 'Connecting to the match server…';
  else pm.textContent = 'Party ready — code ' + party + '. Waiting for your friend to join. They must type this exact code and tap Join on their own device.';
}
async function enterParty(code) {
  code = String(code || '').replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase();
  if (code.length < 4) { $('partyMsg').textContent = 'Party codes are 4 to 6 letters or numbers.'; return; }
  await leavePartyRoom(); party = code; store.set('party', party); partyPeers = []; renderParty();
  if (!room) return;
  try { proom = await Promise.race([room.join('party-' + party.toLowerCase()), sleep(6000).then(() => null)]); } catch (e) { proom = null; }
  if (proom && party === code) partyPresence();
}
function partyPresence() { if (proom) proom.presence({ pc: PCHAT.mine, n: playerName, st: state === 'play' || state === 'paused' ? mode : 'menu', sk: mySkin, lead: PLEAD ? 1 : 0, go: PLEAD ? PGO : null }).catch(() => {}); }
async function leavePartyRoom() { if (proom) { const r = proom; proom = null; try { await r.leave(); } catch (e) {} } }
setInterval(() => {
  if (!proom) return;
  try { partyPeers = proom.peers() || []; } catch (e) { partyPeers = []; }
  partyPresence(); if (state !== 'play') renderParty(); try { partyFollow(); pchatRead(); } catch (e) {}
}, 1500);
$('partyCreate').addEventListener('click', () => { PLEAD = true; store.set('partyLead', true); let c = ''; for (let i = 0; i < 5; i++) c += PARTY_CH[Math.floor(Math.random() * PARTY_CH.length)]; enterParty(c); });
$('partyJoin').addEventListener('click', () => { PLEAD = false; store.set('partyLead', false); enterParty($('partyIn').value); });
$('partyIn').addEventListener('keydown', e => { if (e.key === 'Enter') enterParty($('partyIn').value); e.stopPropagation(); });
$('partyLeave').addEventListener('click', async () => { await leavePartyRoom(); party = ''; store.set('party', ''); partyPeers = []; renderParty(); $('partyMsg').textContent = 'You left the party.'; });
$('partyCopy').addEventListener('click', () => { const b = $('partyCopy'); try { navigator.clipboard.writeText(party).then(() => { b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1500); }, () => {}); } catch (e) {} });
/* ---------- accounts + cloud saves (Firebase) ---------- */
const FB_CFG = { apiKey: 'AIzaSyAptGcd7k_mjVwkZPdnMLgR-4KPABtBOPU', authDomain: 'dustline-8da4d.firebaseapp.com', projectId: 'dustline-8da4d', storageBucket: 'dustline-8da4d.firebasestorage.app', messagingSenderId: '288529644668', appId: '1:288529644668:web:edb5d96554bc6d647eddf9' };
const FB_VER = '10.12.2';
try { const old = store.get('cloudHash', ''); if (old && !store.get('cloudLocal', '')) { store.set('cloudSeen', old); store.set('cloudLocal', '__v76'); } } catch (e) {}
const CLOUD = { ready: null, auth: null, db: null, user: null, busy: false, last: 0 };
const fnv = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };
const loadJs = src => new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = src; sc.async = true; sc.onload = ok; sc.onerror = () => no(new Error('load')); document.head.appendChild(sc); });
function cloudInit() {
  if (CLOUD.ready) return CLOUD.ready;
  const base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
  CLOUD.ready = loadJs(base + 'firebase-app-compat.js').then(() => Promise.all([loadJs(base + 'firebase-auth-compat.js'), loadJs(base + 'firebase-firestore-compat.js')])).then(() => {
    const app = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(FB_CFG);
    CLOUD.auth = firebase.auth(); CLOUD.db = firebase.firestore();
    CLOUD.auth.onAuthStateChanged(u => { CLOUD.user = u || null; store.set('cloudOn', !!u); cloudUI(); if (u) { cloudSync(true); presencePut(); friendsRefresh(); setTimeout(() => { try { cwReward(); } catch (e) {} }, 4000); } });
    return true;
  }).catch(e => { CLOUD.ready = null; cloudMsg('Could not reach the account server. Check your internet and try again.'); throw e; });
  return CLOUD.ready;
}
const cloudMsg = t => { const m = $('cloudMsg'); if (m) m.textContent = t || ''; };
function cloudUI() {
  if (!$('cloudBox')) return;
  const u = CLOUD.user; $('cloudOut').hidden = !!u; $('cloudIn').hidden = !u; try { $('frCodeBox').hidden = !u; $('frSignHint').hidden = !!u; $('frNameRow').hidden = !!u; $('frNameNote').hidden = !!u; renderFriends(); } catch (e) {}
  if (u) { const t = +store.get('cloudAt', 0); $('cloudWho').textContent = 'Signed in as ' + u.email + (t ? ' · saved to your account ' + new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''); }
  const pc = $('pcName'); if (pc) pc.textContent = playerName + (u ? ' ☁️' : '');
}
const ERRS = { 'auth/invalid-email': 'That email does not look right.', 'auth/missing-password': 'Type a password.', 'auth/weak-password': 'Password needs at least 6 characters.', 'auth/email-already-in-use': 'There is already an account with that email. Tap Sign in instead.', 'auth/invalid-credential': 'Wrong email or password, or there is no account with this email yet. Check the spelling. If you never made an account, tap Create account (your progress on this iPad gets saved to it).', 'auth/wrong-password': 'Wrong email or password, or there is no account with this email yet. Check the spelling. If you never made an account, tap Create account (your progress on this iPad gets saved to it).', 'auth/user-not-found': 'No account with that email. Tap Create account.', 'auth/too-many-requests': 'Too many tries. Wait a minute and try again.', 'auth/network-request-failed': 'No internet connection.', 'permission-denied': 'The account server refused the save (the database rules may not be published yet).' };
const errText = e => ERRS[e && e.code] || ('Something went wrong' + (e && e.code ? ' (' + e.code + ')' : '') + '. Try again.');
const summ = code => { try { const o = JSON.parse(decodeURIComponent(escape(atob(code.slice(4))))); const xp = (o.pass && +o.pass.xp) || 0, s = (o.pass && +o.pass.season) || SEASON; return (o.name || 'Operator') + ' · S' + s + ' tier ' + Math.min(seasonTiers(s), 1 + Math.floor(xp / seasonXP(s))) + ' · ◎ ' + ((o.wallet && +o.wallet.coins) || 0).toLocaleString() + ' · ' + ((o.career && +o.career.kills) || 0) + ' elims'; } catch (e) { return ''; } };
const progOf = code => { try { const o = JSON.parse(decodeURIComponent(escape(atob(code.slice(4))))), c = o.career || {}; return (+c.kills || 0) + (+c.matches || 0) * 3 + (+c.wins || 0) * 3 + (+c.zKills || 0); } catch (e) { return 0; } };
const localTrivial = () => !store.get('name', '') && !(C.kills > 0) && !(BP.xp > 0) && !(WALLET.coins > 0);
async function cloudPut(code, h, prev) {
  let hist = (prev && Array.isArray(prev.hist)) ? prev.hist.slice(0, 3) : [];
  if (prev && prev.code && progOf(prev.code) > progOf(code)) hist = [prev.code, ...hist].slice(0, 3); // never lose a bigger save
  await CLOUD.db.collection('saves').doc(CLOUD.user.uid).set({ code, hash: h, at: Date.now(), name: playerName, v: 1, hist }, { merge: true }); // merge: keeps Boltrush progress (br) in the same doc
  store.set('cloudLocal', h); store.set('cloudSeen', h); store.set('cloudAt', Date.now()); cloudUI();
  glbPut(); presencePut();
}
function cloudApply(code, h) {
  const err = loadBackup(code); if (err) { cloudMsg(err); return; }
  store.set('cloudSeen', h); store.set('cloudAdopt', true); store.set('cloudAt', Date.now()); store.frozen = true; banner('ACCOUNT LOADED', 'Getting your progress…', 2);
  setTimeout(() => location.reload(), 600);
}
async function cloudSync(startup) {
  if (!CLOUD.user || CLOUD.busy) return; CLOUD.busy = true;
  try {
    const code = makeBackup(); if (!code) return; const h = fnv(code);
    if (store.get('cloudAdopt', false)) { store.set('cloudAdopt', false); store.set('cloudLocal', h); cloudUI(); return; } // just loaded from the account: this is now the synced state
    const lastLocal = store.get('cloudLocal', ''), lastCloud = store.get('cloudSeen', '');
    const localChanged = h !== lastLocal;
    if (!startup && !localChanged) return; // nothing new to save
    const snap = await CLOUD.db.collection('saves').doc(CLOUD.user.uid).get();
    const cd = snap.exists ? snap.data() : null;
    CLOUD.prev = cd; try { $('cloudOld').hidden = !(cd && Array.isArray(cd.hist) && cd.hist.length); } catch (e) {}
    if (!cd || !cd.code) { await cloudPut(code, h, null); if (startup) { cloudMsg('This account (' + CLOUD.user.email + ') had no saved progress yet, so the progress on this device is now saved to it. If you expected your old progress, you may have used a different email before.'); banner('ACCOUNT CONNECTED', 'This account had no saved progress yet', 3); } return; }
    if (lastLocal === '__v76') store.set('cloudLocal', '');
    const cloudChanged = cd.hash !== lastCloud;
    if (cd.hash === h) { store.set('cloudLocal', h); store.set('cloudSeen', h); cloudUI(); if (startup) { glbPut(); if (/Checking/.test($('cloudMsg').textContent)) cloudMsg('Your progress matches your account ✓'); } return; }
    const behind = progOf(code) < progOf(cd.code); // this device has less career progress than the account: it was wiped or is out of date
    if (!cloudChanged && !behind) { if (localChanged) await cloudPut(code, h, cd); return; } // only this device changed
    if (behind && (!localChanged || localTrivial() || progOf(code) < 15)) { cloudApply(cd.code, cd.hash); return; } // account clearly has more: load it
    if (!localChanged || localTrivial()) { cloudApply(cd.code, cd.hash); return; } // only the account changed
    // both changed: ask (but never in the middle of a match)
    if (state === 'play') { CLOUD.last = Date.now() - 30000; return; }
    $('cloudPick').hidden = false; showTab('career'); banner('CHOOSE YOUR PROGRESS', 'Your account and this iPad have different progress', 3);
    $('cloudUseCloud').textContent = '☁️ Account: ' + summ(cd.code); $('cloudUseLocal').textContent = '📱 This device: ' + summ(code);
    $('cloudUseCloud').onclick = () => { $('cloudPick').hidden = true; cloudApply(cd.code, cd.hash); };
    $('cloudUseLocal').textContent = '📱 This device: ' + summ(code) + (behind ? ' ⚠️ LESS progress' : '');
    $('cloudUseLocal').onclick = async () => { if (behind && !confirm('This device has LESS progress than your account. Replace your account with this device’s progress? (Your account’s current save is kept as a backup.)')) return; $('cloudPick').hidden = true; try { await cloudPut(code, h, cd); cloudMsg('Saved this device’s progress to your account.'); } catch (e) { cloudMsg(errText(e)); } };
  } catch (e) { cloudMsg(errText(e)); } finally { CLOUD.busy = false; CLOUD.last = Date.now(); }
}
(function () {
  if (!$('cloudBox')) return;
  const creds = () => [($('cloudEmail').value || '').trim(), $('cloudPass').value || ''];
  const go = async (fn, msg) => { cloudMsg(msg); try { await cloudInit(); const [e, p] = creds(); await fn(e, p); $('cloudPass').value = ''; if ($('cloudMsg').textContent === msg) cloudMsg('Signed in ✓ Checking your saved progress…'); } catch (e) { if (e && e.message !== 'load') cloudMsg(errText(e)); } };
  $('cloudSignIn').addEventListener('click', () => go((e, p) => CLOUD.auth.signInWithEmailAndPassword(e, p), 'Signing in…'));
  $('cloudSignUp').addEventListener('click', () => go((e, p) => CLOUD.auth.createUserWithEmailAndPassword(e, p), 'Creating your account…'));
  $('cloudForgot').addEventListener('click', async () => { const e = creds()[0]; if (!e) { cloudMsg('Type your email first, then tap Forgot password.'); return; } try { await cloudInit(); await CLOUD.auth.sendPasswordResetEmail(e); cloudMsg('Password reset email sent to ' + e + '. Check your inbox (and spam).'); } catch (er) { if (er && er.message !== 'load') cloudMsg(errText(er)); } });
  $('cloudSync').addEventListener('click', async () => { cloudMsg('Syncing…'); await cloudSync(true); if (!$('cloudMsg').textContent || $('cloudMsg').textContent === 'Syncing…') cloudMsg('Up to date ✓'); });
  $('cloudOutBtn').addEventListener('click', async () => { try { await cloudSync(false); } catch (e) {} try { await CLOUD.auth.signOut(); } catch (e) {} store.set('cloudLocal', ''); store.set('cloudSeen', ''); cloudMsg('Signed out. Your progress stays on this device and in your account.'); });
  $('cloudPass').addEventListener('keydown', e => { if (e.key === 'Enter') $('cloudSignIn').click(); });
  $('cloudOld').addEventListener('click', () => {
    const cd = CLOUD.prev; if (!cd || !Array.isArray(cd.hist) || !cd.hist.length) { cloudMsg('No older save in your account.'); return; }
    const best = cd.hist.slice().sort((a, b) => progOf(b) - progOf(a))[0];
    if (!confirm('Restore your older account save?\n\n' + summ(best) + '\n\nThis replaces the progress on this device and in your account.')) return;
    const err = loadBackup(best); if (err) { cloudMsg(err); return; }
    store.set('cloudLocal', ''); store.set('cloudSeen', cd.hash); store.frozen = true; banner('OLDER SAVE RESTORED', 'Uploading it to your account…', 2); setTimeout(() => location.reload(), 700);
  });
  if (store.get('cloudOn', false)) cloudInit().catch(() => {});
  setInterval(() => { if (CLOUD.user && Date.now() - CLOUD.last > 40000) cloudSync(false); }, 10000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && CLOUD.user) cloudSync(false); });
})();
/* ---------- account friends: online status + one-tap party join ---------- */
const FR = { list: store.get('cfriends', []) || [], data: {}, beat: 0 };
const fcodeOf = uid => (uid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase();
function presencePut() {
  if (!CLOUD.user || !CLOUD.db) return;
  CLOUD.db.collection('presence').doc(CLOUD.user.uid).set({ name: String(playerName).slice(0, 16), code: fcodeOf(CLOUD.user.uid), at: Date.now(), party: party || '', playing: state === 'play' ? (mode === 'tdm' ? 'a battle' : zmb ? 'Zombies' : 'Holdout') : '', room: state === 'play' && mode === 'tdm' && !SPV && !duel && T.roomName ? T.roomName : '' }).catch(() => {});
}
async function friendsRefresh() {
  if (!CLOUD.user || !CLOUD.db || !$('onFriends')) return;
  $('myFcode').textContent = fcodeOf(CLOUD.user.uid);
  for (const uid of FR.list) { try { const d = await CLOUD.db.collection('presence').doc(uid).get(); if (d.exists) FR.data[uid] = d.data(); } catch (e) {} }
  renderOnFriends();
}
function renderOnFriends() {
  const box = $('onFriends'); if (!box) return; box.textContent = '';
  try { renderFriends(); } catch (e) {} // one shared count + one 'no friends' line for both friend lists
  if (!FR.list.length) return;
  for (const uid of FR.list) {
    const d = FR.data[uid] || {}, on = d.at && Date.now() - d.at < 150000, row = document.createElement('div'); row.className = 'ofr';
    const dot = document.createElement('i'); dot.className = 'dot' + (on ? ' on' : ''); row.appendChild(dot);
    const nm = document.createElement('b'); nm.textContent = (d.name || 'Friend') + (on ? (d.playing ? ' · playing ' + d.playing : ' · online') : ' · offline'); row.appendChild(nm);
    if (on && d.party) { const j = document.createElement('button'); j.className = 'btn go'; j.type = 'button'; j.textContent = 'Join party'; j.addEventListener('click', () => { $('partyIn').value = d.party; $('partyJoin').click(); showTab('play'); banner('JOINING ' + String(d.name || 'FRIEND').toUpperCase(), 'Party ' + d.party, 2); }); row.appendChild(j); }
    { const rm = on && typeof d.room === 'string' ? d.room.match(/^(ki|fs|si|br):([A-Z]{4})$/) : null; // a room in another Ninebolt game
      if (rm) { const g = { ki: ['Knockout Isles', '/Knockout-Isles/'], fs: ['Four Square Smash', '/4-square-smash/'], si: ['Send It', '/Send-It-/'], br: ['Boltrush', '/Boltrush/'] }[rm[1]], j = document.createElement('button'); j.className = 'btn go'; j.type = 'button'; j.textContent = 'Join in ' + g[0]; j.addEventListener('click', () => { location.href = g[1] + '?join=' + rm[2]; }); row.appendChild(j); } }
    if (on && d.room && !String(d.room).includes(':')) { const w = document.createElement('button'); w.className = 'btn ghost'; w.type = 'button'; w.textContent = '👁 Watch'; w.addEventListener('click', () => startSpectate(d.room, d.name || 'Friend')); row.appendChild(w); }
    const x = document.createElement('button'); x.className = 'btn ghost'; x.type = 'button'; x.textContent = '✕'; x.title = 'Remove'; x.addEventListener('click', () => { FR.list = FR.list.filter(u => u !== uid); store.set('cfriends', FR.list); renderOnFriends(); }); row.appendChild(x);
    box.appendChild(row);
  }
}
$('fcodeAdd').addEventListener('click', async () => {
  const code = ($('fcodeIn').value || '').trim().toUpperCase(); if (code.length < 6) { cloudMsg('Friend codes are 6 letters/numbers.'); return; }
  if (!CLOUD.user) { cloudMsg('Sign in first.'); return; }
  try {
    const q = await CLOUD.db.collection('presence').where('code', '==', code).limit(1).get();
    if (!q.docs.length) { cloudMsg('No player with that friend code (they need to sign in once).'); return; }
    const uid = q.docs[0].id; if (uid === CLOUD.user.uid) { cloudMsg('That’s your own code.'); return; }
    if (!FR.list.includes(uid)) { FR.list.push(uid); store.set('cfriends', FR.list); }
    FR.data[uid] = q.docs[0].data(); $('fcodeIn').value = ''; cloudMsg('Friend added: ' + (FR.data[uid].name || 'Player')); renderOnFriends();
  } catch (e) { cloudMsg(e && e.code === 'permission-denied' ? 'Friends need the database rules update (see the owner).' : errText(e)); }
});
setInterval(() => { if (CLOUD.user) { presencePut(); if ($('pane-career') && !$('pane-career').hidden) friendsRefresh(); } }, 45000);
/* ---------- global leaderboard ---------- */
const GLB = { by: 'kills', busy: false, period: 'all' };
const clanTag = () => myClan ? '[' + myClan + '] ' : '';
function renderClan() { if (!$('clanIn')) return; $('clanIn').value = myClan; $('clanMsg').textContent = myClan ? 'You are in clan [' + myClan + '].' : 'Not in a clan.'; $('clanLeave').hidden = !myClan; }
$('clanSave').addEventListener('click', () => { const t = ($('clanIn').value || '').replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase(); if (t.length < 2) { $('clanMsg').textContent = 'A clan tag needs 2-4 letters or numbers.'; return; } myClan = t; store.set('clan', myClan); renderClan(); try { renderChip(); glbPut(); } catch (e) {} banner('CLAN [' + myClan + ']', 'Your tag now shows next to your name', 2); });
$('clanLeave').addEventListener('click', () => { myClan = ''; store.set('clan', ''); renderClan(); try { renderChip(); glbPut(); } catch (e) {} });
renderClan();
// weekly board: weeks start Monday 00:00 UTC; this week's numbers = career now minus career at the start of the week
const WEEK0 = Date.UTC(2026, 0, 5, 6); // weekly boards reset Monday midnight Central time (Omaha)
const weekNum = () => Math.floor((Date.now() - WEEK0) / (7 * 864e5));
const WB = Object.assign({ w: -1, kills: 0, wins: 0, xp: 0 }, store.get('weekBase', {}));
const weekBase = () => { const n = weekNum(); if (WB.w !== n) { WB.w = n; WB.kills = C.kills | 0; WB.wins = C.wins | 0; WB.xp = C.xpTotal | 0; store.set('weekBase', WB); } return WB; };
weekBase();
const weekStats = () => { const b = weekBase(); return { kills: Math.max(0, (C.kills | 0) - b.kills), wins: Math.max(0, (C.wins | 0) - b.wins), xp: Math.max(0, (C.xpTotal | 0) - b.xp) }; };
const GLB_COL = { kills: 'Eliminations', wins: 'Wins', rp: 'Ranked RP', zwave: 'Best Zombies wave', xp: 'XP this week' };
function glbPut() {
  if (!CLOUD.user || !CLOUD.db) return;
  const e = { clan: myClan || '', name: String(playerName || 'Operator').slice(0, 16), kills: C.kills | 0, wins: C.wins | 0, rp: RANK.rp | 0, zwave: C.bestRound | 0, hwave: C.bestWave | 0, at: Date.now() };
  CLOUD.db.collection('leaderboard').doc(CLOUD.user.uid).set(e).catch(() => {});
  const ws = weekStats(); CLOUD.db.collection('lbw_' + weekNum()).doc(CLOUD.user.uid).set({ clan: e.clan, name: e.name, kills: ws.kills, wins: ws.wins, xp: ws.xp, at: Date.now() }).catch(() => {});
}
async function glbLoad() {
  if (GLB.busy || !$('glbTable')) return; GLB.busy = true;
  const msg = $('glbMsg'); msg.textContent = 'Loading the leaderboard…';
  try {
    await cloudInit();
    if (GLB.by === 'clan') { // clan board: add up the top players' eliminations by clan tag
      const sn = await CLOUD.db.collection(GLB.period === 'week' ? 'lbw_' + weekNum() : 'leaderboard').orderBy('kills', 'desc').limit(200).get(); const agg = {};
      sn.docs.forEach(d => { const v = d.data() || {}, c = String(v.clan || '').slice(0, 4); if (!c) return; (agg[c] = agg[c] || { k: 0, n: 0 }); agg[c].k += +v.kills || 0; agg[c].n++; });
      const rows = Object.entries(agg).sort((a, b) => b[1].k - a[1].k).slice(0, 25), tb = $('glbTable'); tb.textContent = '';
      const hr = document.createElement('tr'); ['#', 'Clan', 'Members', 'Eliminations'].forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); }); tb.appendChild(hr);
      rows.forEach(([c, a], i) => { const tr = document.createElement('tr'); if (c === myClan) tr.className = 'me'; [i + 1, '[' + c + ']', a.n, a.k.toLocaleString()].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.appendChild(td); }); tb.appendChild(tr); });
      msg.textContent = rows.length ? (myClan ? 'Your clan [' + myClan + '] is highlighted if it’s in the top 25.' : 'Set a clan tag on the Career tab to put your clan on the board.') : 'No clans on the board yet. Set a clan tag on the Career tab!';
      return;
    }
    const wk = GLB.period === 'week', by = wk && !['kills', 'wins', 'xp'].includes(GLB.by) ? 'kills' : GLB.by;
    const snap = await CLOUD.db.collection(wk ? 'lbw_' + weekNum() : 'leaderboard').orderBy(by, 'desc').limit(25).get();
    const tb = $('glbTable'); tb.textContent = '';
    const hr = document.createElement('tr'); ['#', 'Player', GLB_COL[by] + (wk && by !== 'xp' ? ' this week' : '')].forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); }); tb.appendChild(hr);
    let n = 0, mine = false;
    snap.docs.forEach(d => { const v = d.data() || {}; n++; const tr = document.createElement('tr'); if (CLOUD.user && d.id === CLOUD.user.uid) { tr.className = 'me'; mine = true; } [n, (v.clan ? '[' + String(v.clan).slice(0, 4) + '] ' : '') + String(v.name || 'Operator').slice(0, 16), (+v[by] || 0).toLocaleString()].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.appendChild(td); }); tb.appendChild(tr); });
    msg.textContent = !n ? (wk ? 'Nobody on this week’s board yet. It resets every Monday. Sign in and play to be first!' : 'Nobody on the board yet. Sign in and play to be first!') : CLOUD.user ? (mine ? 'You are on the board (highlighted). It updates every time your progress saves.' : 'You are not in the top 25 for this one yet. Keep playing!') : 'Sign in with an account (above) to put your name on the board.';
  } catch (e) { msg.textContent = e && e.code === 'permission-denied' ? 'The leaderboard is not switched on yet (the database rules need updating).' : 'Could not load the leaderboard. Check your internet and tap ↻.'; }
  finally { GLB.busy = false; }
}
document.addEventListener('click', ev => {
  const pb = ev.target.closest && ev.target.closest('[data-glbp]');
  if (pb) { GLB.period = pb.dataset.glbp; document.querySelectorAll('[data-glbp]').forEach(x => x.classList.toggle('on', x === pb)); const xb = document.querySelector('[data-glb="rp"]'), zb = document.querySelector('[data-glb="zwave"]'); if (xb) xb.hidden = GLB.period === 'week'; if (zb) zb.hidden = GLB.period === 'week'; const xpb = document.querySelector('[data-glb="xp"]'); if (xpb) xpb.hidden = GLB.period !== 'week'; if ((GLB.period === 'week' && !['kills', 'wins', 'xp'].includes(GLB.by)) || (GLB.period === 'all' && GLB.by === 'xp')) { GLB.by = 'kills'; document.querySelectorAll('[data-glb]').forEach(x => x.classList.toggle('on', x.dataset.glb === 'kills')); } glbLoad(); return; }
  const b = ev.target.closest && ev.target.closest('[data-glb]'); if (!b) return;
  GLB.by = b.dataset.glb; document.querySelectorAll('[data-glb]').forEach(x => x.classList.toggle('on', x === b)); glbLoad();
});
$('glbRefresh').addEventListener('click', () => glbLoad());
/* ---------- secret codes: only SHA-256 fingerprints are stored here, never the codes ---------- */
const H_VX_GIFT = '59bd02673107179b088387e1d02d77873de69e8d7a523c50b54add4d914bea2b', H_ADMIN = '5298d79bd8d9e189084a9d7eb140d76462af9440c4dbd02c5535b1342e9bc4dc', GIFT_SALT = 'bf3ff5caa6576aae8dc60863';
async function sha256(t) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } }
const isAdmin = () => store.get('admin', false) === H_ADMIN.slice(0, 16); // tied to the current code: changing the code signs every device out of admin
let giftOut = ['premCode', 'premWho'];
const giftMsg = t => { $(giftOut[0]).value = ''; $(giftOut[1]).textContent = t; };
async function redeemSecret(v) {
  const h = await sha256(v);
  if (h === H_VX_GIFT) { giftTempest(); giftMsg('Gift code accepted: the VX-9 Tempest is yours. Equip it on the Loadout tab.'); banner('VX-9 TEMPEST UNLOCKED', 'Gift code accepted', 3); renderLoadout(); showGift(); return; }
  if (h === H_ADMIN) { store.set('admin', H_ADMIN.slice(0, 16)); giftMsg('Admin panel unlocked. It is just below this box.'); renderAdmin(); return; }
  const m = /^GIFT-([A-Z0-9]+)-([0-9A-F]{8})$/.exec(v);
  if (m) {
    const sig = (await sha256(GIFT_SALT + m[1])).slice(0, 8).toUpperCase(), used = store.get('giftsUsed', []) || [];
    if (sig !== m[2]) { giftMsg('That gift code is not valid.'); return; }
    if (used.includes(m[2])) { giftMsg('That gift code was already used on this device.'); return; }
    const g = applyGift(m[1]); if (!g) { giftMsg('That gift code is not valid.'); return; }
    used.push(m[2]); store.set('giftsUsed', used); giftMsg('Gift received: ' + g + '!'); banner('GIFT RECEIVED', g, 3); renderLoadout(); updCoins(); return;
  }
  giftMsg('That code was not recognised. Check it and try again.');
}
// gift payloads: C<coins>, W<weapon key>, X<pass xp>, P (premium for this season), A (all crate items)
function applyGift(pl) {
  const t = pl[0], val = pl.slice(1).toLowerCase();
  if (t === 'C' && +val > 0) { addCoins(Math.min(100000, +val)); return '◎ ' + (+val).toLocaleString() + ' coins'; }
  if (t === 'W' && WEAPONS[val]) { if (!BP.owned.includes('weapon:' + val)) BP.owned.push('weapon:' + val); store.set('pass', BP); return 'the ' + WEAPONS[val].name; }
  if (t === 'X' && +val > 0) { addXP(Math.min(200000, +val)); return (+val).toLocaleString() + ' battle pass XP'; }
  if (t === 'L' && +val > 0) { const add = Math.min(75, +val), was = bpTier(), to = Math.min(BP_TIERS, was + add); const need = (to - 1) * BP_XP - BP.xp; if (need > 0) addXP(Math.ceil(need / (BP.premium ? 1.25 : 1)) + 1); renderPass(); return '+' + add + ' battle pass levels (now tier ' + bpTier() + ')'; }
  if (t === 'T' && +val > 0) { const tt = Math.min(BP_TIERS, +val); if (bpTier() < tt) { BP.xp = (tt - 1) * BP_XP; store.set('pass', BP); savePassBest(); renderPass(); } return 'battle pass tier ' + tt; }
  if (t === 'P') { BP.premium = true; store.set('pass', BP); return 'Premium pass for this season'; }
  if (t === 'A') { for (const it of crateItems()) { const l = it.kind === 'skin' ? WALLET.skins : WALLET.camos; if (!l.includes(it.id)) l.push(it.id); } saveWallet(); return 'every crate skin and camo'; }
  return '';
}
async function makeGift(pl) { const sig = (await sha256(GIFT_SALT + pl)).slice(0, 8).toUpperCase(); return 'GIFT-' + pl + '-' + sig; }
/* ---------- admin panel (this device only) ---------- */
function renderAdmin() {
  const box = $('adminBox'); if (!box) return; box.hidden = !isAdmin(); if (!isAdmin()) return;
  $('admGod').textContent = 'God mode: ' + (S.god ? 'ON' : 'OFF');
}
const ADM = {
  coins1: () => addCoins(1000), coins10: () => addCoins(10000),
  tier: () => { const t = Math.max(1, Math.min(BP_TIERS, parseInt($('admTier').value, 10) || 1)); BP.xp = (t - 1) * BP_XP; store.set('pass', BP); savePassBest(true); return 'Pass tier set to ' + t; },
  rank: () => { const raw = ($('admRank').value || '').trim(), byName = RANKS.find(x => x.n.toLowerCase() === raw.toLowerCase()) || RANKS.find(x => x.tier.toLowerCase() === raw.toLowerCase()), digits = raw.replace(/[^0-9]/g, ''); if (!byName && !digits) return 'Type a number of RP (like 1800) or a rank name (like Diamond)'; const r = byName ? byName.min : Math.min(99999, +digits); RANK.rp = r; RANK.best = Math.max(RANK.best, r); store.set('rank', RANK); try { renderRank(); renderProfile(); } catch (e) {} return 'Rank set to ' + RANKS[rankIdx()].n + ' · ' + r + ' RP'; },
  all: () => { applyGift('A'); for (const k of Object.keys(BANNERS)) if (!WALLET.banners.includes(k)) WALLET.banners.push(k); for (const k of Object.keys(EMBLEMS)) if (!WALLET.emblems.includes(k)) WALLET.emblems.push(k); saveWallet(); return 'Unlocked every skin, camo, banner and emblem'; },
  guns: () => { for (const k of Object.keys(WEAPONS)) WL[k] = Math.max(WL[k] || 0, WLV_KILLS[WLV_KILLS.length - 1]); store.set('wlv', WL); return 'Every gun is level 100'; },
  prem: () => { BP.premium = true; for (const k of Object.keys(WEAPONS)) if (WEAPONS[k].premium && !BP.owned.includes('weapon:' + k)) BP.owned.push('weapon:' + k); store.set('pass', BP); return 'Premium on and every premium weapon unlocked'; },
  xmas: () => { S.xmasTest = !S.xmasTest; try { renderXmas(); } catch (e) {} return 'Christmas event preview ' + (S.xmasTest ? 'ON (only on this device)' : 'OFF'); },
  god: () => { S.god = !S.god; return 'God mode ' + (S.god ? 'ON (you take no damage)' : 'OFF'); },
  off: () => { store.set('admin', false); S.god = false; return 'Admin panel turned off on this device'; },
};
document.addEventListener('click', async ev => {
  const b = ev.target.closest && ev.target.closest('[data-adm]'); if (!b || !isAdmin()) return;
  const k = b.dataset.adm;
  if (k === 'gTempest' || k === 'gL10') { const code = await makeGift(k === 'gL10' ? 'L10' : 'WVX'); $('admGiftOut').value = code; try { navigator.clipboard.writeText(code).catch(() => {}); } catch (e) {} $('admMsg').textContent = 'Code made (copied). Your friend enters it in Settings → Codes. Works once per device.'; return; }
  if (k === 'gift') {
    const type = $('admGiftType').value, amt = ($('admGiftVal').value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const pl = type === 'W' ? 'W' + (WEAPONS[amt.toLowerCase()] ? amt : 'VX') : type === 'P' || type === 'A' ? type : type + (amt || '1000');
    const code = await makeGift(pl); $('admGiftOut').value = code; try { navigator.clipboard.writeText(code).catch(() => {}); } catch (e) {}
    $('admMsg').textContent = 'Gift code made (copied). Your friend enters it in Settings → Codes. Works once per device.'; return;
  }
  const r = ADM[k] && ADM[k](); $('admMsg').textContent = r || 'Done'; updCoins(); renderAdmin(); try { renderLoadout(); } catch (e) {}
});
$('redeemBtn').addEventListener('click', () => {
  const v = ($('redeemCode').value || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!v) return;
  giftOut = ['redeemCode', 'redeemWho'];
  if (v === premiumCode(SEASON).toUpperCase()) { $('premCode').value = v; $('redeemCode').value = ''; $('premBtn').click(); $('redeemWho').textContent = 'Premium code accepted.'; return; }
  redeemSecret(v);
});
$('redeemCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('redeemBtn').click(); });
$('premBtn').addEventListener('click', () => {
  const v = ($('premCode').value || '').trim().toUpperCase();
  if (!v) return;
  if (/^GIFT-/.test(v) || /^[A-Z0-9]+-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(v)) { giftOut = ['premCode', 'premWho']; redeemSecret(v); return; }
  if (v === premiumCode(SEASON).toUpperCase()) { BP.premium = true; store.set('pass', BP); if (!myTitle) { myTitle = 'VIP'; store.set('title', myTitle); } banner(bpTier() >= BP_TIERS && PREM_W ? WEAPONS[PREM_W].name.toUpperCase() + ' UNLOCKED' : 'PREMIUM UNLOCKED', bpTier() >= BP_TIERS ? 'Premium active, and you already reached tier ' + BP_TIERS + '. It is in your Loadout.' : 'Exclusive skins + VIP title + 25% XP', 3); renderPass(); renderLoadout(); }
  else { $('premWho').textContent = 'That code was not recognised. Check it and try again.'; }
});
const SETTINGS_UI = [
  { sec: 'Controls', items: [
    { k: 'sens', type: 'range', label: 'Look sensitivity', min: 0.3, max: 3, step: 0.1, fmt: v => v.toFixed(1) + '×' },
    { k: 'adsSens', type: 'range', label: 'Aiming sensitivity', min: 0.3, max: 1.5, step: 0.05, fmt: v => Math.round(v * 100) + '%', hint: 'Look speed while aiming down sights' },
    { k: 'invertY', type: 'toggle', label: 'Invert vertical look' },
    { k: 'assistStr', type: 'range', label: 'Aim assist', min: 0, max: 1, step: 0.05, fmt: v => v <= 0 ? 'Off' : Math.round(v * 100) + '%', hint: 'How much your aim slows down over enemies and pulls toward them. 0% = off, 100% = strongest' },
    { k: 'auto', type: 'toggle', label: 'Auto-fire', hint: 'Fires on its own when the crosshair is on an enemy' },
    { k: 'haptics', type: 'toggle', label: 'Haptics (vibration)', hint: 'Phones buzz when you shoot, hit, get hit and blow things up. iPads have no vibration motor; iPhones (iOS 18+) only allow a tap click on button presses' },
    { k: 'holdAds', type: 'toggle', label: 'Hold right click to aim', hint: 'Off: click once to aim and again to stop. On touch, tap AIM to aim and tap again to stop.' },
    { k: 'lefty', type: 'toggle', label: 'Left-handed touch layout', hint: 'Buttons on the left, joystick on the right' },
  ] },
  { sec: 'Graphics', items: [
    { k: 'botDiff', type: 'choice', label: 'Bot difficulty', options: [['adaptive', 'Adaptive'], ['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], hint: 'Adaptive bots get easier when you are struggling and tougher when you are doing really well' },
    { k: 'quality', type: 'choice', label: 'Quality', options: [['smooth', 'Smooth'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], hint: 'Smooth is the lightest mode for iPads and phones: lower resolution, no shadows and no extra effects, so it stays smooth and does not freeze. Ultra adds sharper, softer-edged shadows, higher resolution and a longer view distance. Every level holds 60 FPS by lowering resolution, then shadow detail, only when needed' },
    { k: 'fov', type: 'range', label: 'Field of view', min: 60, max: 95, step: 1, fmt: v => v + '°' },
    { k: 'motion', type: 'toggle', label: 'Camera motion', hint: 'Head bob, weapon sway, lean and screen shake' },
    { k: 'fps', type: 'toggle', label: 'Show frame rate' },
    { k: 'uncap', type: 'toggle', label: 'Unlock frame rate', hint: 'Runs at your screen\'s full refresh rate (up to 120Hz on ProMotion devices) with no auto-downscaling. Browsers still can\'t render faster than your screen\'s refresh rate.' },
  ] },
  { sec: 'Audio', items: [
    { k: 'voice', type: 'choice', label: 'Voice chat', options: [['off', 'Off'], ['ptt', 'Push to talk'], ['open', 'Open mic']], hint: 'Talk to your team in online matches and co-op Zombies. Push to talk: hold N on keyboard, or tap the 🎙 button on touch to talk and tap again to stop. The game asks for your microphone the first time.' },
    { k: 'volume', type: 'range', label: 'Master volume', min: 0, max: 1, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
    { k: 'music', type: 'range', label: 'Menu music', min: 0, max: 1, step: 0.05, fmt: v => Math.round(v * 100) + '%', hint: 'Music plays in the menus and fades out when a match starts' },
    { k: 'steps', type: 'toggle', label: 'Footsteps' },
  ] },
  { sec: 'HUD', items: [
    { k: 'xhColor', type: 'choice', label: 'Crosshair color', options: [['white', 'White'], ['green', 'Green'], ['amber', 'Amber'], ['cyan', 'Cyan']] },
    { k: 'xhSize', type: 'range', label: 'Crosshair size', min: 0.6, max: 1.8, step: 0.1, fmt: v => Math.round(v * 100) + '%' },
    { k: 'radar', type: 'toggle', label: 'Minimap' },
  ] },
];
const XH = { white: '#f5f2ea', green: '#7dff8a', amber: '#ffb547', cyan: '#5fe3ff' };
function applySettings() {
  document.documentElement.style.setProperty('--xh', XH[S.xhColor] || XH.white);
  document.documentElement.style.setProperty('--xs', S.xhSize);
  document.body.classList.toggle('lefty', !!S.lefty);
  $('radar').hidden = !S.radar; hud.fps.hidden = !(S.fps || S.uncap);
  if (master) master.gain.value = S.volume;
  if (musicGain && state === 'menu') musicGain.gain.value = S.music * MUSIC_BOOST;
  resize();
}
function renderSettings() {
  const box = $('settingsList'); box.textContent = '';
  for (const sec of SETTINGS_UI) {
    const el = document.createElement('div'); el.className = 'sec';
    const h = document.createElement('h3'); h.textContent = sec.sec; el.appendChild(h);
    for (const it of sec.items) {
      const row = document.createElement('div'); row.className = 'set';
      const id = 'set-' + it.k;
      const nm = document.createElement('label'); nm.className = 'nm'; nm.textContent = it.label; nm.htmlFor = id; row.appendChild(nm);
      if (it.type === 'range') {
        const val = document.createElement('span'); val.className = 'val'; val.textContent = it.fmt(S[it.k]); row.appendChild(val);
        const r = document.createElement('input'); r.type = 'range'; r.id = id; r.min = it.min; r.max = it.max; r.step = it.step; r.value = S[it.k];
        r.addEventListener('input', () => { S[it.k] = +r.value; val.textContent = it.fmt(S[it.k]); saveS(); applySettings(); });
        row.appendChild(r);
      } else if (it.type === 'toggle') {
        const sw = document.createElement('span'); sw.className = 'switch';
        const c = document.createElement('input'); c.type = 'checkbox'; c.id = id; c.checked = !!S[it.k];
        c.addEventListener('change', () => { S[it.k] = c.checked; saveS(); applySettings(); });
        sw.append(c, document.createElement('span')); row.appendChild(sw);
      } else {
        row.appendChild(document.createElement('span'));
        const seg = document.createElement('div'); seg.className = 'seg'; seg.id = id; seg.setAttribute('role', 'group');
        for (const [v, l] of it.options) {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.setAttribute('aria-pressed', String(S[it.k] === v));
          b.addEventListener('click', () => { S[it.k] = v; saveS(); seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (it.k === 'quality') applyQuality(); if (it.k === 'voice') vcApply(); applySettings(); });
          seg.appendChild(b);
        }
        row.appendChild(seg);
      }
      if (it.hint) { const hn = document.createElement('span'); hn.className = 'hint'; hn.textContent = it.hint + (it.k === 'botDiff' ? ' · Right now: ' + botSkillName() : ''); row.appendChild(hn); }
      el.appendChild(row);
    }
    box.appendChild(el);
  }
}
$('resetSettings').addEventListener('click', () => { Object.assign(S, DEF); saveS(); renderSettings(); applyQuality(); applySettings(); });
const ACCT_KEYS = ['cwClaimed', 'name', 'settings', 'career', 'pass', 'skin', 'camo', 'title', 'loadout', 'wlv', 'wcamo', 'lb', 'wallet', 'daily', 'ach', 'perks', 'streaks', 'look', 'secondary', 'wbp', 'opm', 'watt', 'rank', 'friends', 'ident', 'econ', 'weekBase', 'cfriends', 'clan'];
function makeBackup() {
  const data = {}; for (const k of ACCT_KEYS) { const v = store.get(k, null); if (v !== null) data[k] = v; }
  try { return 'DL1.' + btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/=+$/, ''); } catch (e) { return ''; }
}
function loadBackup(code) {
  code = String(code || '').trim();
  if (!code.startsWith('DL1.')) return 'That code does not look right. A backup code starts with DL1.';
  let obj; try { obj = JSON.parse(decodeURIComponent(escape(atob(code.slice(4))))); } catch (e) { return 'That code is damaged or incomplete. Copy the whole thing and try again.'; }
  if (!obj || typeof obj !== 'object') return 'That code did not contain any progress.';
  for (const k of ACCT_KEYS) if (k in obj) store.set(k, obj[k]);
  if (!((+obj.econ || 0) >= ECON)) { const w = store.get('wallet', {}) || {}; w.coins = 0; store.set('wallet', w); store.set('rank', { rp: 0, best: 0, w: 0, l: 0 }); store.set('econ', ECON); } // old backups can't bring back reset coins/rank
  return '';
}
function acctWho() {
  const el = $('acctWho'); if (!el) return;
  el.textContent = 'Signed in as ' + playerName + (myTitle ? ' · “' + myTitle + '”' : '') + ' · Tier ' + bpTier() + ' · ' + C.kills + ' eliminations';
}
function renderLB() {
  const day = t => { try { return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch (e) { return ''; } };
  const mapN = m => (MAPS[m] ? MAPS[m].name : '—');
  const fill = (id, head, rows, cells, emptyTxt) => {
    const tb = $(id); tb.textContent = '';
    const hr = document.createElement('tr'); head.forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); }); tb.appendChild(hr);
    if (!rows.length) { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = head.length; td.className = 'empty'; td.textContent = emptyTxt; tr.appendChild(td); tb.appendChild(tr); return; }
    rows.forEach((r, i) => { const tr = document.createElement('tr'); if (i === 0) tr.className = 'top'; cells(r, i).forEach((v, j) => { const td = document.createElement('td'); td.textContent = v; if (j === 0 || j > 0 && typeof v === 'number') td.className = 'n'; tr.appendChild(td); }); tb.appendChild(tr); });
  };
  fill('lbBattles', ['#', 'Kills', 'Deaths', 'Result', 'Mode', 'Map', 'Date'], LB.battles || [], (r, i) => [i + 1, r.k, r.d, r.r, r.du ? 'Duel' : 'Team', mapN(r.m), day(r.t)], 'Finish a Team Battle or Duel to get on your leaderboard.');
  fill('lbHold', ['#', 'Score', 'Wave', 'Map', 'Date'], LB.holdout || [], (r, i) => [i + 1, (r.s || 0).toLocaleString(), r.wv, mapN(r.m), day(r.t)], 'Play a Drone Holdout run to get on your leaderboard.');
}
/* ---------- achievements: one-time coin rewards ---------- */
const ACH = Object.assign({}, store.get('ach', {}));
const legendaryOwned = () => crateItems().some(i => i.r === 'legendary' && itemOwned(i));
const ACHS = [
  { id: 'k1', i: '🩸', n: 'First Blood', d: 'Get your first elimination', c: 50, t: () => C.kills >= 1 },
  { id: 'k100', i: '💯', n: 'Centurion', d: 'Get 100 eliminations', c: 200, t: () => C.kills >= 100 },
  { id: 'k500', i: '⚔️', n: 'Veteran', d: 'Get 500 eliminations', c: 500, t: () => C.kills >= 500 },
  { id: 'k1000', i: '🏆', n: 'Thousand Club', d: 'Get 1,000 eliminations', c: 1000, t: () => C.kills >= 1000 },
  { id: 'h100', i: '🎯', n: 'Sharpshooter', d: 'Land 100 headshots', c: 200, t: () => C.heads >= 100 },
  { id: 'w1', i: '🥇', n: 'Winner', d: 'Win a match', c: 100, t: () => C.wins >= 1 },
  { id: 'w10', i: '🎖️', n: 'Champion', d: 'Win 10 matches', c: 300, t: () => C.wins >= 10 },
  { id: 'w50', i: '👑', n: 'Warlord', d: 'Win 50 matches', c: 750, t: () => C.wins >= 50 },
  { id: 'wv10', i: '🛡️', n: 'Holdout Hero', d: 'Reach wave 10 in Drone Holdout', c: 200, t: () => C.bestWave >= 10 },
  { id: 'wv20', i: '🏰', n: 'Last Stand', d: 'Reach wave 20 in Drone Holdout', c: 500, t: () => C.bestWave >= 20 },
  { id: 's10', i: '📡', n: 'Scanner', d: 'Earn a Map Scan (10 streak)', c: 250, t: () => C.bestStreak >= 10 },
  { id: 's30', i: '🚀', n: 'Missile Man', d: 'Earn a Missile Strike (30 streak)', c: 750, t: () => C.bestStreak >= 30 },
  { id: 'z10', i: '🧟', n: 'Undying', d: 'Reach wave 10 in Zombies', c: 300, t: () => C.bestRound >= 10 },
  { id: 'gg', i: '🔫', n: 'Gun Master', d: 'Win a Gun Game', c: 400, t: () => C.ggWins >= 1 },
  { id: 'leg', i: '✨', n: 'Lucky', d: 'Own a Legendary crate item', c: 200, t: legendaryOwned },
  { id: 'all', i: '🗃️', n: 'Collector', d: 'Own every crate item', c: 2000, t: () => crateItems().every(itemOwned) },
  { id: 'pass', i: '🎟️', n: 'Pass Master', d: 'Reach the last tier of a season pass', c: 500, t: () => bpTier() >= BP_TIERS },
  { id: 'd7', i: '📅', n: 'Dedicated', d: 'Claim the daily reward 7 days in a row', c: 300, t: () => DAILY.streak >= 7 },
  { id: 'd30', i: '🗓️', n: 'Every Single Day', d: 'Claim the daily reward 30 days in a row', c: 1500, t: () => DAILY.streak >= 30 },
  { id: 'k5000', i: '💀', n: 'Legend', d: 'Get 5,000 eliminations', c: 2500, t: () => C.kills >= 5000 },
  { id: 'h500', i: '🎯', n: 'Deadeye', d: 'Land 500 headshots', c: 750, t: () => C.heads >= 500 },
  { id: 'w100', i: '🏅', n: 'Unstoppable', d: 'Win 100 matches', c: 1500, t: () => C.wins >= 100 },
  { id: 'm100', i: '🎮', n: 'Regular', d: 'Play 100 matches', c: 500, t: () => C.matches >= 100 },
  { id: 'mvp1', i: '⭐', n: 'MVP', d: 'Be the Match MVP', c: 150, t: () => C.mvps >= 1 },
  { id: 'mvp10', i: '🌟', n: 'Superstar', d: 'Be the Match MVP 10 times', c: 600, t: () => C.mvps >= 10 },
  { id: 'nade25', i: '💣', n: 'Demolition', d: 'Get 25 grenade eliminations', c: 300, t: () => C.nadeKills >= 25 },
  { id: 's20', i: '🔥', n: 'On Fire', d: 'Get a 20-elimination streak', c: 400, t: () => C.bestStreak >= 20 },
  { id: 'z20', i: '🧠', n: 'Brain Drain', d: 'Reach wave 20 in Zombies', c: 750, t: () => C.bestRound >= 20 },
  { id: 'zk500', i: '🪦', n: 'Grave Digger', d: 'Kill 500 zombies', c: 500, t: () => C.zKills >= 500 },
  { id: 'gold', i: '🥇', n: 'Golden', d: 'Reach Gold rank in Ranked', c: 400, t: () => RANK.best >= 700 },
  { id: 'dia', i: '💎', n: 'Diamond Hands', d: 'Reach Diamond rank in Ranked', c: 1500, t: () => RANK.best >= 1800 },
  { id: 'gl25', i: '🔧', n: 'Gunsmith', d: 'Get any gun to level 25', c: 300, t: () => Object.keys(WEAPONS).some(k => wLevel(k) >= 25) },
  { id: 'gl100', i: '⚙️', n: 'Weapon Master', d: 'Get any gun to level 100', c: 3000, t: () => Object.keys(WEAPONS).some(k => wLevel(k) >= 100) },
  { id: 'cr50', i: '📦', n: 'Crate Hunter', d: 'Open 50 crates', c: 500, t: () => C.crates >= 50 },
  { id: 'rich', i: '💰', n: 'Saving Up', d: 'Have 10,000 coins at once', c: 500, t: () => WALLET.coins >= 10000 },
  { id: 'fr5', i: '🤝', n: 'Squad', d: 'Add 5 friends', c: 150, t: () => FRIENDS.length >= 5 },
  { id: 'supp', i: '🔇', n: 'Silent Operator', d: 'Equip a Suppressor on any gun', c: 150, t: () => Object.values(WATT).some(l => Array.isArray(l) && l.includes('supp')) },
];
const ACHQ = []; let achBusy = false;
function achPop(ico, name, sub) {
  let el = document.getElementById('achPop');
  if (!el) { el = document.createElement('div'); el.id = 'achPop'; el.className = 'achpop'; el.innerHTML = '<i></i><div><b>ACHIEVEMENT UNLOCKED</b><span></span><small></small></div>'; document.body.appendChild(el); }
  if (ico) ACHQ.push([ico, name, sub]); if (achBusy || !ACHQ.length) return; achBusy = true;
  const [i, n, s] = ACHQ.shift(); el.children[0].textContent = i; el.querySelector('span').textContent = n; el.querySelector('small').textContent = s;
  requestAnimationFrame(() => el.classList.add('show')); try { sfx.head(); } catch (e) {}
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => { achBusy = false; achPop(); }, 500); }, 3000);
}
function checkAch() {
  const got = [];
  for (const a of ACHS) { if (ACH[a.id]) continue; let ok = false; try { ok = a.t(); } catch (e) {} if (ok) { ACH[a.id] = Date.now(); got.push(a); } }
  if (!got.length) return;
  store.set('ach', ACH);
  got.forEach(a => addCoins(a.c));
  got.forEach(a => achPop(a.i, a.n, a.d + ' · +◎ ' + a.c));
  if (!$('pane-career').hidden) renderAch();
}
function renderAch() {
  const box = $('achList'); box.textContent = '';
  $('achCount').textContent = ACHS.filter(a => ACH[a.id]).length + ' / ' + ACHS.length;
  for (const a of ACHS) { const d = document.createElement('div'); d.className = 'ach' + (ACH[a.id] ? ' got' : ''); d.innerHTML = '<span class="ai"></span><b></b><small></small>';
    d.children[0].textContent = ACH[a.id] ? a.i : '🔒'; d.children[1].textContent = a.n; d.children[2].textContent = a.d + ' · ◎ ' + a.c + (ACH[a.id] ? ' ✓' : ''); box.appendChild(d); }
}
const ST_NAME = { menu: 'In the menu', tdm: 'In Team Battle', ranked: 'In Ranked', gg: 'In Gun Game', siege: 'In Drone Holdout' };
function friendStatus(name) {
  const p = lobbyPeers.find(q => !q.sameTab && q.presence && String(q.presence.n || '').toLowerCase() === name.toLowerCase());
  return p ? { on: true, st: ST_NAME[p.presence.st] || 'Online', rk: +p.presence.rk || 0 } : { on: false, st: 'Offline' };
}
function renderFriends() {
  const box = $('frList'); if (!box) return; box.textContent = '';
  const list = FRIENDS.map(n => ({ n, s: friendStatus(n) })).sort((a, b) => b.s.on - a.s.on || a.n.localeCompare(b.n));
  const codeF = CLOUD.user ? FR.list : [], codeOn = codeF.filter(u => FR.data[u] && FR.data[u].at && Date.now() - FR.data[u].at < 150000).length;
  $('frCount').textContent = (list.filter(f => f.s.on).length + codeOn) + ' online · ' + (list.length + codeF.length) + ' total';
  if (!list.length && !codeF.length) { const e = document.createElement('span'); e.className = 'amsg'; e.textContent = 'No friends added yet.'; box.appendChild(e); }
  for (const f of list) {
    const d = document.createElement('div'); d.className = 'friend' + (f.s.on ? ' on' : '');
    d.innerHTML = '<span class="dot"></span><b></b><span class="fs"></span><button type="button" aria-label="Remove friend">✕</button>';
    d.children[1].textContent = (f.s.on ? rankBadge(f.s.rk) + ' ' : '') + f.n; d.children[2].textContent = f.s.st;
    d.children[3].addEventListener('click', () => { FRIENDS.splice(FRIENDS.indexOf(f.n), 1); store.set('friends', FRIENDS); renderFriends(); });
    box.appendChild(d);
  }
}
$('frAdd').addEventListener('click', () => {
  const v = ($('frIn').value || '').trim().slice(0, 16);
  if (!v || FRIENDS.some(x => x.toLowerCase() === v.toLowerCase()) || v.toLowerCase() === playerName.toLowerCase()) { $('frIn').value = ''; return; }
  FRIENDS.push(v); store.set('friends', FRIENDS); $('frIn').value = ''; renderFriends();
});
$('frIn').addEventListener('keydown', ev => { if (ev.key === 'Enter') $('frAdd').click(); });
function renderProfile() {
  const ri = rankIdx(), r = RANKS[ri], kd = C.deaths ? (C.kills / C.deaths).toFixed(2) : String(C.kills);
  let bw = null, bk = -1; for (const k of Object.keys(WEAPONS)) { const n = WL[k] || 0; if (n > bk) { bk = n; bw = k; } }
  let fm = null, fc = 0; for (const [k, n] of Object.entries(C.maps || {})) if (MAPS[k] && n > fc) { fc = n; fm = k; }
  const stats = [['Eliminations', C.kills.toLocaleString()], ['K/D', kd], ['Wins', C.wins + ' / ' + C.matches], ['Win rate', C.matches ? Math.round(C.wins / C.matches * 100) + '%' : '—'],
    ['Best weapon', bk > 0 ? WEAPONS[bw].name + ' (' + bk + ')' : '—'], ['Favorite map', fm ? MAPS[fm].name : '—'], ['Best streak', C.bestStreak || 0], ['Best Holdout wave', C.bestWave || 0],
    ['Season ' + SEASON + ' tier', bpTier() + ' / ' + BP_TIERS], ['Achievements', Object.keys(ACH).length + ' / ' + ACHS.length]];
  const pc = $('profileCard');
  pc.innerHTML = '<span class="pbadge"></span><span class="pname"></span><span class="psub"></span><div class="pstats"></div>';
  pc.children[0].textContent = r.i; pc.children[1].textContent = playerName;
  pc.children[2].textContent = r.n + ' · ' + RANK.rp + ' RP' + (myTitle ? ' · “' + myTitle + '”' : '') + ' · ◎ ' + WALLET.coins.toLocaleString() + ' coins';
  for (const [k, v] of stats) { const d = document.createElement('div'); d.innerHTML = '<span class="label"></span><b></b>'; d.children[0].textContent = k; d.children[1].textContent = v; pc.children[3].appendChild(d); }
}
function renderPrestige() {
  if (!$('plInfo')) return; const lv = plLevel(), into = (C.xpTotal || 0) - (lv - 1) * LV_XP, pr = C.prestige || 0;
  $('plInfo').textContent = (pr ? 'Prestige ' + pr + ' ★ · ' : '') + 'Level ' + lv + ' of ' + MAX_LV + (lv < MAX_LV ? ' · ' + Math.max(0, LV_XP - into).toLocaleString() + ' XP to level ' + (lv + 1) : pr < MAX_PRESTIGE ? ' · Max level! Prestige to reset your level and earn a ★ badge, the "Prestige ' + (pr + 1) + '" title and ◎ 1,000' : ' · Master Prestige reached');
  $('plBar').style.width = (lv >= MAX_LV ? 100 : Math.round(into / LV_XP * 100)) + '%';
  $('prestigeBtn').disabled = !(lv >= MAX_LV && pr < MAX_PRESTIGE);
}
try { renderPShop(); } catch (e) {}
$('prestigeBtn').addEventListener('click', () => {
  if (plLevel() < MAX_LV || (C.prestige || 0) >= MAX_PRESTIGE) return;
  if (!confirm('Enter Prestige ' + ((C.prestige || 0) + 1) + '? Your player level goes back to 1. You keep everything else (guns, skins, pass, coins).')) return;
  C.prestige = (C.prestige || 0) + 1; C.xpTotal = 0; saveC(); addCoins(1000);
  myTitle = 'Prestige ' + C.prestige; store.set('title', myTitle);
  banner('PRESTIGE ' + C.prestige, '★ badge, "Prestige ' + C.prestige + '" title, ◎ 1,000 and 2 Prestige tokens', 3.5); renderPrestige(); try { renderPShop(); } catch (e) {} try { renderChip(); } catch (e) {}
});
function renderCareer() {
  try { renderPrestige(); } catch (e) {}
  renderProfile(); renderFriends();
  renderAch();
  acctWho(); renderLB();
  const g = $('careerGrid'); g.textContent = '';
  const kd = C.deaths ? (C.kills / C.deaths).toFixed(2) : C.kills.toFixed(2);
  const rows = [['Matches', C.matches], ['Wins', C.wins], ['Win rate', C.matches ? Math.round(C.wins / C.matches * 100) + '%' : '—'], ['Eliminations', C.kills], ['Deaths', C.deaths], ['K/D', kd], ['Headshot hits', C.heads], ['Best wave', C.bestWave], ['Best holdout score', C.bestScore.toLocaleString()]];
  for (const [l, v] of rows) { const t = document.createElement('div'); t.className = 'tile'; t.innerHTML = '<span class="label"></span><span class="num"></span>'; t.children[0].textContent = l; t.children[1].textContent = v; g.appendChild(t); }
}
const nameIn = $('nameIn'), codeIn = $('codeIn');
nameIn.value = playerName; codeIn.value = matchCode;
applyCamo(); renderParty();
nameIn.addEventListener('input', () => { playerName = nameIn.value.replace(/[^\w .\-]/g, '').slice(0, 16) || 'Operator'; store.set('name', playerName); setLobby(); try { renderChip(); } catch (e) {} });
codeIn.addEventListener('input', () => { matchCode = codeIn.value.replace(/[^a-z0-9-]/gi, '').slice(0, 20).toLowerCase(); });
(function () {
  const ta = $('acctCode'), acts = $('acctActions'), load = $('acctLoad'), copy = $('acctCopy');
  function show(code, editable) { ta.hidden = false; acts.hidden = false; ta.value = code; ta.readOnly = !editable; load.hidden = !editable; copy.hidden = editable; if (editable) { ta.focus(); ta.select(); } }
  $('acctBackup').addEventListener('click', () => { const c = makeBackup(); if (!c) { $('acctWho').textContent = 'Could not build a code on this device.'; return; } show(c, false); });
  $('acctRestore').addEventListener('click', () => { show('', true); ta.value = ''; ta.placeholder = 'Paste your backup code here, then tap Load code.'; });
  $('acctCancel').addEventListener('click', () => { ta.hidden = true; acts.hidden = true; });
  const when = () => { const t = +store.get('savedAt', 0); $('saveWhen').textContent = t ? 'Last saved ' + new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '. Save again after you play so the file has your newest progress.' : 'Not saved yet. Tap Save to file and keep it in Files, Notes or send it to yourself, so you never lose your progress.'; };
  when();
  $('saveFile').addEventListener('click', async () => {
    const c = makeBackup(); if (!c) { $('saveWhen').textContent = 'Could not build a save on this device.'; return; }
    const d = new Date(), name = 'Ashfall-' + String(playerName).replace(/[^\w-]/g, '') + '-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.dlsave';
    const file = new File([c], name, { type: 'text/plain' });
    let ok = false;
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Ashfall save' }); ok = true; } } catch (e) { if (e && e.name === 'AbortError') return; }
    if (!ok) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
    store.set('savedAt', Date.now()); when(); banner('PROGRESS SAVED', name, 2.5);
  });
  $('loadFile').addEventListener('click', () => $('loadFileIn').click());
  $('loadFileIn').addEventListener('change', ev => {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { const txt = String(rd.result || '').trim(); show(txt, true); load.click(); ev.target.value = ''; };
    rd.onerror = () => { $('saveWhen').textContent = 'Could not read that file.'; };
    rd.readAsText(f);
  });
  copy.addEventListener('click', () => { try { navigator.clipboard.writeText(ta.value).then(() => { copy.textContent = 'Copied'; setTimeout(() => copy.textContent = 'Copy', 1500); }, () => { ta.select(); }); } catch (e) { ta.select(); } });
  load.addEventListener('click', () => {
    const err = loadBackup(ta.value);
    if (err) { acctWho(); $('acctWho').textContent = err; return; }
    playerName = String(store.get('name', '') || '').slice(0, 16) || playerName;
    Object.assign(S, store.get('settings', S)); Object.assign(C, store.get('career', C)); Object.assign(BP, store.get('pass', BP)); Object.assign(WL, store.get('wlv', {})); Object.assign(LB, store.get('lb', {})); Object.assign(WALLET, store.get('wallet', {})); updCoins(); Object.assign(WCAMO, store.get('wcamo', {}));
    mySkin = SKINS[store.get('skin', mySkin)] ? store.get('skin', mySkin) : mySkin; myCamo = CAMOS[store.get('camo', myCamo)] ? store.get('camo', myCamo) : myCamo;
    myTitle = String(store.get('title', myTitle) || ''); loadout = WEAPONS[store.get('loadout', loadout)] ? store.get('loadout', loadout) : loadout;
    nameIn.value = playerName; setLobby(); applyCamo(); applyQuality(); applySettings(); equip(loadout);
    renderSettings(); renderLoadout(); renderPass(); renderCareer();
    ta.hidden = true; acts.hidden = true; banner('PROGRESS RESTORED', 'Welcome back, ' + playerName, 2.5);
  });
})();

/* ---------- flow ---------- */
/* ---------- mode select pop-up ---------- */
(function () {
  const mp = ['snowBtn', 'tdmBtn', 'rankedBtn', 'hcBtn', 'domBtn', 'sndBtn', 'kcfBtn', 'hpBtn', 'ggBtn', 'duelBtn'], solo = ['brBtn', 'zmbBtn', 'phBtn', 'siegeBtn', 'rangeBtn'];
  mp.forEach(id => { const b = $(id); if (b) $('mselMp').appendChild(b); }); solo.forEach(id => { const b = $(id); if (b) $('mselSolo').appendChild(b); });
  const mf = $('mapList'); if (mf) { $('mselMaps').appendChild(mf); const fld = document.querySelector('#playMain .modes'); if (fld) fld.hidden = true; }
  document.querySelectorAll('#playMain .field').forEach(f => { if (!f.querySelector('input,select') && f.textContent.includes('Map (used')) f.hidden = true; });
  const cat = c => { $('mselMp').hidden = c !== 'mp'; $('mselSolo').hidden = c !== 'solo'; $('mselTitle').textContent = c === 'mp' ? 'Multiplayer' : 'Zombies & Solo'; document.querySelectorAll('[data-mscat]').forEach(b => b.classList.toggle('on', b.dataset.mscat === c)); };
  window.openModeSel = c => { cat(c); $('msel').hidden = false; try { padFocus(null); } catch (e) {} };
  window.closeModeSel = () => { $('msel').hidden = true; };
  document.querySelectorAll('[data-msel]').forEach(b => b.addEventListener('click', () => { if (b.dataset.msel === 'range') { $('rangeBtn').click(); return; } if (b.dataset.msel === 'tut') { startTutorial(); return; } openModeSel(b.dataset.msel); }));
  document.querySelectorAll('[data-mscat]').forEach(b => b.addEventListener('click', () => cat(b.dataset.mscat)));
  $('mselClose').addEventListener('click', closeModeSel);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('msel').hidden) closeModeSel(); });
  [...mp, ...solo].forEach(id => { const b = $(id); if (b) b.addEventListener('click', () => setTimeout(closeModeSel, 0)); });
})();
/* ---------- your operator standing in the menu (part of the live 3D scene, no extra canvas) ---------- */
const MOP = { sol: null, key: '', t: 0, light: null };
function stepMenuOp(dt) {
  const want = state === 'menu' && innerWidth >= 820 && $('msel') && $('msel').hidden;
  if (!want) { if (MOP.sol) MOP.sol.g.visible = false; return; }
  const key = mySkin + '|' + loadout + '|' + LOOK + '|' + mySV();
  if (!MOP.sol || MOP.key !== key) {
    if (MOP.sol) { camera.remove(MOP.sol.g); freeSoldier(MOP.sol); }
    MOP.sol = makeSoldier(P.team || 'b', { sk: mySkin, n: playerName, lk: LOOK, sv: mySV() }); MOP.key = key; if (MOP.sol.mark) MOP.sol.mark.visible = false;
    MOP.sol.g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    camera.add(MOP.sol.g);
    if (!MOP.light) { MOP.light = new THREE.PointLight(0xffe2c0, 1.4, 9); MOP.light.position.set(2.2, 1.2, -2.6); camera.add(MOP.light); }
  }
  MOP.t += dt; const g = MOP.sol.g; g.visible = true; if (MOP.light) MOP.light.visible = true;
  const asp = innerWidth / Math.max(1, innerHeight), half = Math.tan(camera.fov * Math.PI / 360) * 4.6 * asp, x = half * 0.8;
  g.position.set(x, -1.75 + Math.sin(MOP.t * 1.6) * 0.01, -4.6);
  g.rotation.set(0, Math.PI * 0.82 + Math.sin(MOP.t * 0.35) * 0.18, 0);
}

/* ---------- v118: training tutorial ---------- */
const TUT = { on: false, i: 0, v: 0, hits: 0, nades: 0, lx: 0, lz: 0, ly: 0, lp: 0, doneT: 0 };
function tutCtl() { return GP.on ? 'pad' : isTouch ? 'touch' : 'kb'; }
const TUT_STEPS = [
  { need: 6, txt: { kb: 'Move around with W A S D', touch: 'Move with the left stick', pad: 'Move with the left stick' } },
  { need: 3, txt: { kb: 'Look around with the mouse', touch: 'Drag the right side of the screen to look around', pad: 'Look around with the right stick' } },
  { need: 0.8, txt: { kb: 'Aim down sights: hold right-click', touch: 'Aim down sights: tap the ADS button', pad: 'Aim down sights: hold LT / L2' } },
  { need: 3, txt: { kb: 'Shoot the targets: left-click (3 hits)', touch: 'Shoot the targets: tap FIRE (3 hits)', pad: 'Shoot the targets: RT / R2 (3 hits)' } },
  { need: 1, txt: { kb: 'Reload: press R', touch: 'Reload: tap the reload button', pad: 'Reload: press X / Square' } },
  { need: 1, txt: { kb: 'Throw a grenade down range: press G', touch: 'Throw a grenade: tap the 💣 button', pad: 'Throw a grenade: press LB / L1' } },
  { need: 1, txt: { kb: 'Slide: sprint with Shift, then press C', touch: 'Slide: run forward and tap the slide button', pad: 'Slide: sprint (click L3), then press B / Circle' } },
];
function startTutorial() {
  startRange(); TUT.on = true; TUT.i = 0; TUT.v = 0; TUT.hits = 0; TUT.doneT = 0; TUT.slid = 0;
  TUT.lx = P.pos.x; TUT.lz = P.pos.z; TUT.ly = P.yaw; TUT.lp = P.pitch;
  P.nades = Math.max(P.nades || 0, 2); updNade();
  $('rangeGun').hidden = true; $('rangeHud').hidden = true; $('tutBox').hidden = false;
  banner('TRAINING', 'Follow the steps at the top · about 1 minute', 2.5); tutShow();
}
function tutShow() {
  const st = TUT_STEPS[TUT.i];
  if (!st) { $('tutStep').textContent = 'COMPLETE'; $('tutTxt').textContent = "You're ready. Good luck out there!"; $('tutFill').style.width = '100%'; return; }
  $('tutStep').textContent = 'STEP ' + (TUT.i + 1) + ' / ' + TUT_STEPS.length; $('tutTxt').textContent = st.txt[tutCtl()];
  $('tutFill').style.width = Math.min(100, TUT.v / st.need * 100) + '%';
}
function stepTut(dt) {
  if (TUT.doneT > 0) { TUT.doneT -= dt; if (TUT.doneT <= 0) { TUT.on = false; $('quitBtn').click(); } return; }
  const st = TUT_STEPS[TUT.i]; if (!st) return;
  const dyaw = Math.abs(P.yaw - TUT.ly) + Math.abs(P.pitch - TUT.lp), dmov = Math.hypot(P.pos.x - TUT.lx, P.pos.z - TUT.lz);
  TUT.lx = P.pos.x; TUT.lz = P.pos.z; TUT.ly = P.yaw; TUT.lp = P.pitch;
  const k = TUT.i;
  if (k === 0) TUT.v += Math.min(dmov, 1);
  else if (k === 1) TUT.v += Math.min(dyaw, 0.5);
  else if (k === 2) { if (P.ads) TUT.v += dt; }
  else if (k === 3) TUT.v = TUT.hits;
  else if (k === 4) { if (P.reloading > 0) TUT.v = 1; else if (P.ammo >= magOf(P.w)) P.ammo = Math.max(1, magOf(P.w) - 5); }
  else if (k === 5) { if ((P.nades || 0) < TUT.nades) TUT.v = 1; TUT.nades = P.nades || 0; if (!P.nades) { P.nades = 2; TUT.nades = 2; updNade(); updHud(); } }
  else if (k === 6) { if (TUT.slid || P.slideT > 0) TUT.v = 1; }
  if (k !== 5) TUT.nades = P.nades || 0;
  if (TUT.v >= st.need) {
    TUT.i++; TUT.v = 0; if (TUT.i === 3) TUT.hits = 0; if (TUT.i === 6) TUT.slid = 0;
    try { tone(880, 0.07, 'triangle', 0.12); setTimeout(() => tone(1320, 0.08, 'triangle', 0.12), 80); } catch (e) {}
    if (TUT.i >= TUT_STEPS.length) {
      const first = !store.get('tutDone', false); store.set('tutDone', true);
      if (first) addCoins(250);
      banner('TRAINING COMPLETE', first ? '+250 coins · head to Multiplayer when you are ready' : 'Nice work', 3.5); TUT.doneT = 4;
    }
  }
  tutShow();
}
(function () {
  const n = $('tutNote'); if (!n) return;
  $('tutGo').addEventListener('click', () => startTutorial());
  $('tutSkip').addEventListener('click', () => { store.set('tutSkip', true); n.hidden = true; });
  $('tutEnd').addEventListener('click', () => { TUT.on = false; $('quitBtn').click(); });
  try { n.hidden = !!store.get('tutDone', false) || !!store.get('tutSkip', false) || (C && C.kills > 20); } catch (e) { n.hidden = true; }
})();

/* ---------- v121: Christmas event · Snowball Fight + holiday challenges ---------- */
var snowb = false, hcore = false;
const SNOWB = { list: [], cd: 0 };
const snowMat = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 0.85, envMapIntensity: 0.6 }), snowGeo = new THREE.SphereGeometry(0.11, 12, 9);
const snowHand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), snowMat); snowHand.position.set(0.15, -0.12, -0.45); snowHand.visible = false; camera.add(snowHand);
function xmasOn() { return SEASON === 6 || SEASON === 7 || (S.xmasTest && isAdmin()); }
function throwSnowball() {
  if (!P.alive || SNOWB.cd > 0 || T.win) return;
  SNOWB.cd = 0.55; P.shots = (P.shots || 0) + 1;
  const d = new THREE.Vector3(); camera.getWorldDirection(d);
  const from = camera.getWorldPosition(new THREE.Vector3()).addScaledVector(d, 0.5).add(new THREE.Vector3(0, -0.1, 0));
  const m = new THREE.Mesh(snowGeo, snowMat); m.position.copy(from); m.castShadow = true; scene.add(m);
  SNOWB.list.push({ m, v: d.multiplyScalar(40).add(new THREE.Vector3(0, 2.2, 0)), life: 2.5 });
  try { noise(0.12, 0.12, 900, 'bandpass', 1.2); } catch (e) {} haptic('fire');
}
function stepSnow(dt) {
  SNOWB.cd -= dt;
  for (let i = SNOWB.list.length - 1; i >= 0; i--) {
    const s = SNOWB.list[i], p = s.m.position; s.life -= dt;
    const x0 = p.x, z0 = p.z; s.v.y -= 9 * dt; p.addScaledVector(s.v, dt);
    let done = s.life <= 0 || p.y <= 0.05 || (p.y < 4 && nadeSolid({ x: p.x, y: p.y, z: p.z }));
    if (!done && mode === 'tdm' && !T.win) for (const e of T.ents.values()) {
      if (!e.alive || !isFoe(e)) continue;
      const dx = p.x - x0, dz = p.z - z0, l2 = dx * dx + dz * dz || 1e-6; let t = ((e.rx - x0) * dx + (e.rz - z0) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const hx = e.rx - (x0 + dx * t), hz = e.rz - (z0 + dz * t);
      if (hx * hx + hz * hz < 0.36 && p.y > 0.1 && p.y < 2.0) {
        const head = p.y > 1.55, dm = head ? 100 : 50; done = true;
        if (e.v) e.v.flashT = 0.06; if (e.kind === 'bot' && T.isHost) botDamage(e.id, dm, myPeer); else T.myDm[e.id] = (T.myDm[e.id] || 0) + dm;
        hitMarker(head ? 'head' : ''); try { head ? sfx.head() : sfx.hit(); } catch (er) {}
        break;
      }
    }
    if (done) { spark(p.clone(), 0xffffff, 10); scene.remove(s.m); SNOWB.list.splice(i, 1); }
  }
}
function clearSnow() { for (const s of SNOWB.list) scene.remove(s.m); SNOWB.list.length = 0; SNOWB.cd = 0; }
const XMAS_CH = [
  { k: 'splay', n: 3, t: 'Play 3 Snowball Fights', r: ['coins', 500] },
  { k: 'skills', n: 25, t: 'Get 25 snowball eliminations', r: ['title', 'Snowball Sniper'] },
  { k: 'swins', n: 2, t: 'Win 2 Snowball Fights', r: ['coins', 750] },
  { k: 'kills', n: 100, t: 'Get 100 eliminations during the event', r: ['title', 'Frostbitten'] },
];
const XMAS = Object.assign({ yr: 0, p: {}, done: {} }, store.get('xmas', {}));
function xmasYear() { const d = new Date(); return d.getUTCMonth() === 0 ? d.getUTCFullYear() - 1 : d.getUTCFullYear(); }
function xmasProg(k, n) {
  if (!xmasOn()) return; if (XMAS.yr !== xmasYear()) { XMAS.yr = xmasYear(); XMAS.p = {}; XMAS.done = {}; }
  XMAS.p[k] = (XMAS.p[k] || 0) + n;
  XMAS_CH.forEach((c, i) => { if (c.k !== k || XMAS.done[i] || XMAS.p[k] < c.n) return; XMAS.done[i] = 1;
    if (c.r[0] === 'coins') addCoins(c.r[1]); else if (!BP.owned.includes('title:' + c.r[1])) { BP.owned.push('title:' + c.r[1]); store.set('pass', BP); }
    banner('🎄 HOLIDAY CHALLENGE', c.t + ' · ' + (c.r[0] === 'coins' ? '+◎ ' + c.r[1] : '“' + c.r[1] + '” title'), 3.5); });
  store.set('xmas', XMAS); renderXmas();
}
function renderXmas() {
  const on = xmasOn(), card = $('xmasCard'), btn = $('snowBtn'); if (btn) btn.hidden = !on; if (!card) return; card.hidden = !on; if (!on) return;
  if (XMAS.yr !== xmasYear()) { XMAS.yr = xmasYear(); XMAS.p = {}; XMAS.done = {}; store.set('xmas', XMAS); }
  const end = seasonEnd(7), ms = end - Date.now();
  $('xmasEnds').textContent = ms > 0 ? 'Snowball Fight and holiday challenges · ends in ' + Math.floor(ms / 864e5) + 'd ' + Math.floor(ms / 36e5) % 24 + 'h' : 'Limited time';
  const box = $('xmasCh'); box.textContent = '';
  XMAS_CH.forEach((c, i) => { const p = Math.min(c.n, XMAS.p[c.k] || 0), d = document.createElement('div'); d.className = 'dch' + (XMAS.done[i] ? ' done' : '');
    d.innerHTML = '<span class="t"></span><span class="rw"></span><span class="bar"><i></i></span>';
    d.children[0].textContent = (XMAS.done[i] ? '✓ ' : '') + c.t + ' (' + p + '/' + c.n + ')'; d.children[1].textContent = c.r[0] === 'coins' ? '◎ ' + c.r[1] : '“' + c.r[1] + '”';
    d.querySelector('i').style.width = Math.round(p / c.n * 100) + '%'; box.appendChild(d); });
}
(function () {
  $('snowBtn').addEventListener('click', () => startTDM(false, false, 'snow'));
  $('xmasPlay').addEventListener('click', () => startTDM(false, false, 'snow'));
  try { renderXmas(); } catch (e) {}
})();

/* ---------- v122: private matches (the code carries the settings) ---------- */
var PRIV = null;
const PV_MODES = [['t', '', 'Team Battle'], ['d', 'dom', 'Domination'], ['s', 'snd', 'Search & Destroy'], ['k', 'kcf', 'Kill Confirmed'], ['h', 'hpt', 'Hardpoint'], ['g', 'gg', 'Gun Game'], ['c', 'hc', 'Hardcore'], ['w', 'snow', 'Snowball Fight']];
const PV_LEN = { s: 0.6, n: 1, l: 1.5 };
function privParse(code) {
  const m = /^p[a-z0-9]{4}-([a-z])([0-9a-z])([snl])([oenha])$/.exec((code || '').trim().toLowerCase()); if (!m) return null;
  const md = PV_MODES.find(x => x[0] === m[1]), mk = Object.keys(MAPS)[parseInt(m[2], 36)]; if (!md || !mk) return null;
  return { code: m[0], obj: md[1] || undefined, label: md[2], map: mk, len: PV_LEN[m[3]], bots: m[4] };
}
function privMake() {
  const r = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.random() * 31 | 0]).join('');
  return 'p' + r + '-' + $('pvMode').value + Object.keys(MAPS).indexOf($('pvMap').value).toString(36) + $('pvLen').value + $('pvBots').value;
}
function renderPriv() {
  const ms = $('pvMode'); if (!ms) return; const cur = ms.value || 't'; ms.textContent = '';
  for (const [c, , n] of PV_MODES) { if (c === 'w' && !xmasOn()) continue; const o = document.createElement('option'); o.value = c; o.textContent = n; ms.appendChild(o); }
  ms.value = [...ms.options].some(o => o.value === cur) ? cur : 't';
  const mp = $('pvMap'); if (!mp.options.length) for (const [k, m] of Object.entries(MAPS)) { const o = document.createElement('option'); o.value = k; o.textContent = m.name; mp.appendChild(o); }
  if (!mp.value || !MAPS[mp.value]) mp.value = selMap;
}
(function () {
  renderPriv(); $('pvMap').value = MAPS[selMap] ? selMap : 'outpost';
  $('privBox').addEventListener('toggle', () => { if ($('privBox').open) renderPriv(); });
  $('pvCreate').addEventListener('click', () => {
    const code = privMake(), pv = privParse(code); if (!pv) return; pv.listed = $('pvListed').checked;
    $('privCode').textContent = code.toUpperCase(); $('pvCopy').hidden = false; $('pvCopy').dataset.code = code;
    try { navigator.clipboard.writeText(code.toUpperCase()).catch(() => {}); } catch (e) {}
    startTDM(false, false, pv.obj, pv);
  });
  $('pvCopy').addEventListener('click', () => { const b = $('pvCopy'); try { navigator.clipboard.writeText((b.dataset.code || '').toUpperCase()).then(() => { b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy code', 1500); }, () => {}); } catch (e) {} });
  $('pvJoin').addEventListener('click', () => {
    const pv = privParse($('pvJoinCode').value);
    if (!pv) { $('pvMsg').textContent = 'That code doesn’t look right. It looks like PK7Q2-D3NH.'; return; }
    if (pv.obj === 'snow' && !xmasOn()) { $('pvMsg').textContent = 'Snowball Fight is only on during the Christmas event.'; return; }
    $('pvMsg').textContent = ''; startTDM(false, false, pv.obj, pv);
  });
})();

/* ---------- v123: co-op Zombies online (host runs the horde; shared waves, own points, revives) ---------- */
var LOOK = (() => { const l = store.get('look', null); return typeof l === 'string' && /^-?\d+(,-?\d+){4}$/.test(l) ? l : '-1,-1,-1,0,0'; })();
const lookArr = () => LOOK.split(',').map(Number);
var COOP = { on: false, room: null, host: true, me: 'me', jt: 0, mates: {}, zid: 1, kl: [], kseq: 0, kseen: 0, hu: {}, huSeen: 0, zd: {}, zh: {}, zdSeen: {}, rv: {}, rvT: {}, rvSeen: {}, cl: [], clSeen: {}, go: 0, wave: 0, sendT: 0, hostId: '', reps: {}, rpk: {}, banT: 0 };
function coopMateCount() { return Object.keys(COOP.mates).length; }
function coopTargets() {
  const out = []; if (P.alive && !P.downed && !P.out) out.push({ x: P.pos.x, z: P.pos.z });
  if (COOP.on) for (const [id, m] of Object.entries(COOP.mates)) if (!m.dn) out.push({ x: m.x, z: m.z, peer: id });
  return out;
}
function coopNearest(x, z) { let best = null, bd = 1e9; for (const t of coopTargets()) { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = t; } } return best || { x: P.pos.x, z: P.pos.z, none: true }; }
function dmgEnemy(e, dm) {
  if (e.rep && COOP.on && !COOP.host) { if (e.kind === 'zombie') { COOP.zd[e.zid] = Math.round((COOP.zd[e.zid] || 0) + Math.min(dm, 5000)); e.flash = 0.08; } return; }
  e.hp -= dm; e.flash = 0.08; if (e.hp <= 0) killEnemy(e);
}
async function coopJoin() {
  Object.assign(COOP, { on: false, room: null, host: true, mates: {}, kl: [], kseq: 0, kseen: 0, hu: {}, huSeen: 0, zd: {}, zh: {}, zdSeen: {}, rv: {}, rvT: {}, rvSeen: {}, cl: [], clSeen: {}, go: 0, wave: 0, hostId: '', reps: {}, rpk: {}, jt: Date.now() });
  if (!room) return;
  COOP.roomName = FOLLOW.room && FOLLOW.room.startsWith('zmb-') ? FOLLOW.room : 'zmb-' + (matchCode || 'main'); FOLLOW.room = '';
  let r = null; try { r = await Promise.race([room.join(COOP.roomName), sleep(6000).then(() => null)]); } catch (e) { r = null; }
  if (!r || !zmb || mode !== 'siege' || state === 'menu') { try { r && r.leave(); } catch (e) {} return; }
  COOP.room = r; COOP.on = true; coopSend();
}
function coopLeave() {
  if (COOP.room) { try { COOP.room.leave(); } catch (e) {} }
  for (const m of Object.values(COOP.mates)) { scene.remove(m.sol.g); freeSoldier(m.sol); if (m.tag) scene.remove(m.tag); }
  for (const pk of Object.values(COOP.rpk)) scene.remove(pk.m);
  COOP.room = null; COOP.on = false; COOP.mates = {}; COOP.rpk = {}; P.downed = false; P.out = false;
  try { $('coopTip').hidden = true; } catch (e) {}
}
const cr2 = v => Math.round(v * 100) / 100;
function coopSend() {
  if (!COOP.room) return;
  const pr = { zc: 1, jt: COOP.jt, n: playerName, sk: mySkin, lk: LOOK, x: cr2(P.pos.x), z: cr2(P.pos.z), y: cr2(P.yaw), dn: P.out ? 2 : P.downed ? 1 : 0, zd: COOP.zd, zh: COOP.zh, rv: COOP.rv, cl: COOP.cl, pts: score };
  if (COOP.host) pr.zs = { w: wave, z: enemies.filter(e => e.kind === 'zombie').map(e => [e.zid, cr2(e.g.position.x), cr2(e.g.position.z), cr2(e.g.rotation.y), e.runner ? 1 : 0, cr2(e.rise || 0), e.boss ? 1 : 0]),
    pk: pickups.map(p => [p.id, cr2(p.m.position.x), cr2(p.m.position.z)]), pw: POWS.map(p => [p.id, cr2(p.m.position.x), cr2(p.m.position.z), p.k]), kl: COOP.kl, hu: COOP.hu, go: COOP.go };
  try { COOP.room.presence(pr); } catch (e) {}
}
function coopMateMesh(id, pr) {
  const sol = makeSoldier('b', { sk: pr.sk || 'std', id: id, lk: typeof pr.lk === 'string' ? pr.lk : undefined }); if (sol.mark) sol.mark.visible = false; scene.add(sol.g);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const cx = c.getContext('2d'); cx.fillStyle = '#9fe08a'; cx.font = '700 34px sans-serif'; cx.textAlign = 'center'; cx.fillText(String(pr.n || 'Player').slice(0, 14), 128, 44);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false })); tag.scale.set(1.6, 0.4, 1); scene.add(tag);
  return { sol, tag, x: pr.x || 0, z: pr.z || 0, yaw: 0, walk: 0, n: pr.n || 'Player', dn: 0, pts: 0 };
}
function coopTick(dt) {
  if (!COOP.room) return;
  const peers = COOP.room.peers(), me = peers.find(p => p.sameTab); if (me) COOP.me = me.peer;
  const zp = peers.filter(p => !p.sameTab && p.presence && p.presence.zc);
  // who runs the horde: whoever joined first
  let hostId = COOP.me, hjt = COOP.jt; for (const p of zp) if (p.presence.jt < hjt || (p.presence.jt === hjt && p.peer < hostId)) { hjt = p.presence.jt; hostId = p.peer; }
  const wasHost = COOP.host; COOP.host = hostId === COOP.me; COOP.hostId = hostId;
  if (wasHost && !COOP.host) { for (const e of [...enemies]) { scene.remove(e.g); } enemies.length = 0; for (const p of pickups) scene.remove(p.m); pickups.length = 0; for (const p of POWS) scene.remove(p.m); POWS.length = 0; toSpawn = 0; P.pos.set(clamp(P.pos.x + 2.5, -HALF + 2, HALF - 2), 1.6, clamp(P.pos.z + 1.2, -HALF + 2, HALF - 2)); if (insideSolid(P.pos, 0.6)) { const o = randomOpenPoint(); P.pos.set(o.x, 1.6, o.z); } banner('CO-OP ZOMBIES', 'Joined a squad · shared waves, your own points', 3); }
  if (!wasHost && COOP.host) { for (const e of enemies) e.rep = false; toSpawn = 0; betweenWaves = 3; }
  // teammates
  const seen = {};
  for (const p of zp) {
    const pr = p.presence; seen[p.peer] = 1;
    let m = COOP.mates[p.peer]; if (!m) { m = COOP.mates[p.peer] = coopMateMesh(p.peer, pr); banner('SQUAD', (pr.n || 'A player') + ' joined your Zombies game', 2.5); }
    const nx = pr.x || 0, nz = pr.z || 0, mv = Math.hypot(nx - m.x, nz - m.z);
    m.x += (nx - m.x) * Math.min(1, dt * 12); m.z += (nz - m.z) * Math.min(1, dt * 12); m.yaw = pr.y || 0; m.dn = pr.dn || 0; m.n = pr.n || m.n; m.pts = pr.pts || 0; m.walk += Math.min(mv, 0.5) * 6;
    const g = m.sol.g; g.visible = m.dn !== 2; g.position.set(m.x, m.dn === 1 ? 0.25 : 0, m.z); g.rotation.set(m.dn === 1 ? -1.35 : 0, m.yaw, 0);
    const sw = Math.sin(m.walk) * 0.5 * Math.min(1, mv * 8); m.sol.hipL.rotation.x = sw; m.sol.hipR.rotation.x = -sw;
    m.tag.position.set(m.x, m.dn === 1 ? 1.0 : 2.25, m.z); m.tag.visible = m.dn !== 2;
    // revives they did for me
    const rv = (pr.rv || {})[COOP.me] || 0; if (rv > (COOP.rvSeen[p.peer] || 0)) { COOP.rvSeen[p.peer] = rv; if (P.downed && !P.out) { P.downed = false; P.hp = 50; updHud(); banner('REVIVED', 'by ' + m.n, 2); try { sfx.heal(); } catch (e) {} } }
    if (COOP.host) {
      // damage they did to zombies
      const zd = pr.zd || {}, zh = pr.zh || {}, sd = COOP.zdSeen[p.peer] || (COOP.zdSeen[p.peer] = {});
      for (const id in zd) { const d = zd[id] - (sd[id] || 0); if (d <= 0) continue; sd[id] = zd[id]; const e = enemies.find(z => z.zid === +id); if (!e) continue; e.hp -= d; e.flash = 0.08; if (e.hp <= 0) killZombie(e, !!zh[id], p.peer); }
      // pickups they grabbed
      const cs = COOP.clSeen[p.peer] || (COOP.clSeen[p.peer] = {});
      for (const id of pr.cl || []) { if (cs[id]) continue; cs[id] = 1;
        const pi = pickups.findIndex(q => q.id === id); if (pi >= 0) { scene.remove(pickups[pi].m); pickups.splice(pi, 1); }
        const wi = POWS.findIndex(q => q.id === id); if (wi >= 0) { const w = POWS[wi]; scene.remove(w.m); POWS.splice(wi, 1); if (w.k === 'blast') for (const e of [...enemies]) if (Math.hypot(e.g.position.x - m.x, e.g.position.z - m.z) < 45) { explosionFX(e.g.position.x, 0, e.g.position.z, 0.6); killZombie(e, false, p.peer); } } }
    }
  }
  for (const id of Object.keys(COOP.mates)) if (!seen[id]) { const m = COOP.mates[id]; scene.remove(m.sol.g); freeSoldier(m.sol); scene.remove(m.tag); delete COOP.mates[id]; banner('SQUAD', m.n + ' left', 2); }
  // host's world state for me
  const hp = !COOP.host && zp.find(p => p.peer === hostId), zs = hp && hp.presence.zs;
  if (zs) {
    const hu = (zs.hu || {})[COOP.me] || 0; if (hu > COOP.huSeen) { const d = hu - COOP.huSeen; COOP.huSeen = hu; siegeHurt(d); if (state !== 'play') return; }
    for (const k of zs.kl || []) if (k[0] > COOP.kseen) { COOP.kseen = k[0]; if (k[1] === COOP.me) { if (k[3]) { zPts(1000); banner('BOSS DOWN', '+1,000 points', 3); addCoins(100); } try { sfx.kill(); } catch (e) {} hitMarker('kill'); C.zKills = (C.zKills || 0) + 1; zPts(k[2] ? 100 : 60); addXP(12); addWeaponKill(); addCoins(10); onMyKill(!!k[2]); } }
    if (zs.w !== wave && zs.w > 0) coopWaveStart(zs.w);
    COOP.snap = zs;
    if (zs.go && state === 'play') { siegeOver(); return; }
  }
  // reviving a downed teammate: stand next to them for 3 seconds
  let tip = '';
  if (P.alive && !P.downed && !P.out) for (const [id, m] of Object.entries(COOP.mates)) {
    if (m.dn !== 1) { COOP.rvT[id] = 0; continue; }
    if (Math.hypot(m.x - P.pos.x, m.z - P.pos.z) < 2.3) { COOP.rvT[id] = (COOP.rvT[id] || 0) + dt; tip = 'REVIVING ' + m.n.toUpperCase() + ' · ' + Math.min(100, Math.round(COOP.rvT[id] / 3 * 100)) + '%';
      if (COOP.rvT[id] >= 3) { COOP.rvT[id] = 0; COOP.rv[id] = (COOP.rv[id] || 0) + 1; zPts(100); banner('REVIVED ' + m.n.toUpperCase(), '+100 points', 1.8); } }
    else { COOP.rvT[id] = 0; if (!tip) tip = '⚠ ' + m.n + ' is down · get to them'; }
  }
  if (P.downed && !P.out) { P.bleed -= dt; tip = '<span class="dn">YOU\'RE DOWN · ' + Math.ceil(P.bleed) + 's</span>\nA teammate can revive you · you can still shoot'; if (P.bleed <= 0) { P.out = true; P.alive = false; banner('BLED OUT', 'You come back at the start of the next wave', 3); } }
  else if (P.out) tip = 'You come back next wave';
  if (COOP.host && (P.downed || P.out) && coopMateCount() > 0 && Object.values(COOP.mates).every(m => m.dn)) { siegeOver(); return; }
  const squad = Object.values(COOP.mates).map(m => m.n + ' ' + m.pts.toLocaleString() + (m.dn ? ' ✚' : '')).join(' · ');
  const el = $('coopTip'); el.hidden = !tip && !squad; el.innerHTML = ''; if (tip) { const t = document.createElement('div'); if (tip.startsWith('<span')) t.innerHTML = tip; else t.textContent = tip; el.appendChild(t); }
  if (squad) { const q = document.createElement('div'); q.style.opacity = '.8'; q.style.fontSize = '11px'; q.textContent = 'SQUAD · ' + squad; el.appendChild(q); }
  COOP.sendT -= dt; if (COOP.sendT <= 0) { COOP.sendT = 0.066; coopSend(); }
}
function coopDown() {
  P.downed = true; P.bleed = 30; P.hp = 0; P.ads = false; P.slideT = 0; updHud();
  banner("YOU'RE DOWN", 'A teammate can revive you · keep shooting!', 3); haptic('hurt');
}
function coopWaveStart(n) {
  if (COOP.on && (P.downed || P.out) && n > wave) { P.downed = false; P.out = false; P.alive = true; P.hp = 100; const m = Object.values(COOP.mates).find(q => !q.dn); if (m) P.pos.set(m.x + 1, 1.6, m.z + 1); hud.death.hidden = true; updHud(); }
  if (!COOP.on || COOP.host) return;
  if (n > wave && wave > 0) { addXP(40); dailyProgress('waves', 1); P.nades = Math.min(nadesPerLife() + 1, (P.nades || 0) + 1); updNade(); }
  wave = n; banner('WAVE ' + wave, wave === 1 ? 'They are coming…' : 'Zombies get tougher and faster', 2.5); updHud();
  try { tone(110, 1.2, 'sawtooth', 0.06, 70); } catch (e) {}
}
function coopClientStep(dt) {
  const zs = COOP.snap; if (!zs) return;
  const live = {};
  for (const [id, x, z, ry, rn, rs, bs] of zs.z || []) {
    live[id] = 1; let e = enemies.find(q => q.zid === id);
    if (!e) { e = makeZombie({ id, x, z, r: rn, rs }); if (bs) zMakeBoss(e); }
    const g = e.g, mv = Math.hypot(x - g.position.x, z - g.position.z); e.t += dt;
    g.position.x += (x - g.position.x) * Math.min(1, dt * 10); g.position.z += (z - g.position.z) * Math.min(1, dt * 10); g.position.y = -1.6 * rs; g.rotation.y = ry;
    const sw = Math.sin(e.t * e.speed * 2.6) * 0.5 * Math.min(1, mv * 10); e.hipL.rotation.x = sw; e.hipR.rotation.x = -sw;
    e.flash = Math.max(0, (e.flash || 0) - dt);
  }
  for (const e of [...enemies]) if (e.kind === 'zombie' && !live[e.zid]) { spark(new THREE.Vector3(e.g.position.x, 1.2, e.g.position.z), 0x6a1010, 12); scene.remove(e.g); enemies.splice(enemies.indexOf(e), 1); delete COOP.zd[e.zid]; delete COOP.zh[e.zid]; }
  // pickups & power-ups the host dropped
  const want = {};
  for (const [id, x, z] of zs.pk || []) want[id] = { x, z, k: 'hp' };
  for (const [id, x, z, k] of zs.pw || []) want[id] = { x, z, k };
  for (const id of Object.keys(COOP.rpk)) if (!want[id] || COOP.cl.includes(+id)) { scene.remove(COOP.rpk[id].m); delete COOP.rpk[id]; }
  for (const [id, w] of Object.entries(want)) {
    if (COOP.cl.includes(+id)) continue;
    let r = COOP.rpk[id];
    if (!r) { let m; if (w.k === 'hp') m = makeMedkit(); else if (w.k === 'ammo') { m = makeAmmoBox(); m.scale.setScalar(1.3); } else m = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), new THREE.MeshBasicMaterial({ color: POW_TYPES[w.k] ? POW_TYPES[w.k].c : 0xffffff, toneMapped: false }));
      m.position.set(w.x, w.k === 'hp' ? 0.35 : 1, w.z); scene.add(m); r = COOP.rpk[id] = { m, k: w.k }; }
    r.m.rotation.y += dt * 1.8;
    if (P.alive && !P.downed && Math.hypot(w.x - P.pos.x, w.z - P.pos.z) < 1.2 && (w.k !== 'hp' || P.hp < 100)) {
      COOP.cl.push(+id); if (COOP.cl.length > 40) COOP.cl.shift(); scene.remove(r.m); delete COOP.rpk[id];
      if (w.k === 'hp') { P.hp = Math.min(100, P.hp + 40); sfx.heal(); banner('HEALTH PACK', '+40 health', 1.2); updHud(); } else if (w.k === 'blast') { banner('BLAST', 'Every zombie nearby is gone', 2); zPts(400); } else zPickup(w.k);
    }
  }
  if (zDouble > 0) { zDouble -= dt; $('zPow').hidden = false; $('zPow').textContent = '2X POINTS · ' + Math.ceil(zDouble) + 's'; } else if (!$('zPow').hidden) $('zPow').hidden = true;
}
(function () { // v128: offer Smooth mode once to touch players who are not using it
  const n = $('smoothNote'); if (!n) return;
  n.hidden = !(isTouch && S.quality !== 'smooth' && !store.get('smoothAsk', false));
  $('smoothOn').addEventListener('click', () => { S.quality = 'smooth'; saveS(); applyQuality(); try { applySettings(); } catch (e) {} store.set('smoothAsk', true); n.hidden = true; try { renderSettings(); } catch (e) {} });
  $('smoothNo').addEventListener('click', () => { store.set('smoothAsk', true); n.hidden = true; });
})();
function renderLook() {
  const box = $('lookBox'); if (!box) return; box.textContent = ''; const a = lookArr();
  const row = (label, i, opts) => { const r = document.createElement('div'); r.className = 'lrow'; const l = document.createElement('span'); l.className = 'label'; l.textContent = label; r.appendChild(l);
    opts.forEach(([v, txt, col]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(a[i] === v)); if (col) { b.className = 'sw'; b.style.background = col; b.title = txt; } else b.textContent = txt;
      b.addEventListener('click', () => { const n = lookArr(); n[i] = v; LOOK = n.join(','); store.set('look', LOOK); renderLook(); }); r.appendChild(b); });
    box.appendChild(r); };
  row('Skin tone', 0, [[-1, 'Random'], ...['#e2b896', '#c99572', '#a87455', '#7e5238', '#5a3a26', '#f0cdb0'].map((c, k) => [k, 'Tone ' + (k + 1), c])]);
  row('Beard', 1, [[-1, 'Random'], [0, 'Clean shaven'], [1, 'Beard']]);
  row('Face mask', 2, [[-1, 'Random'], [0, 'No mask'], [1, 'Mask']]);
  row('Headgear', 3, [[0, 'Helmet'], [1, 'Cap'], [2, 'None']]);
  row('Gloves', 4, [[0, 'Black'], [1, 'Tan'], [2, 'Olive']]);
}
try { renderLook(); } catch (e) {}
/* ---------- v131: rockets and the knife ---------- */
const ROCKETS = [];
function fireRocket() {
  const d = new THREE.Vector3(); camera.getWorldDirection(d); const from = camera.getWorldPosition(new THREE.Vector3()).addScaledVector(d, 0.8).add(new THREE.Vector3(0, -0.12, 0));
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x4a4c3a, emissive: 0xff6a1a, emissiveIntensity: 0.3 }));
  m.position.copy(from); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); scene.add(m);
  ROCKETS.push({ m, v: d.multiplyScalar(48), life: 3 });
  try { noise(0.5, 0.5, 600); tone(90, 0.4, 'sawtooth', 0.12, 40); } catch (e) {} haptic('boom'); P.shake = Math.max(P.shake, 0.3);
}
function stepRockets(dt) {
  for (let i = ROCKETS.length - 1; i >= 0; i--) {
    const r = ROCKETS[i], p = r.m.position; r.life -= dt; p.addScaledVector(r.v, dt); if (Math.random() < 0.8) spark(p.clone(), 0xffa040, 2);
    let hit = r.life <= 0 || p.y <= 0.1 || (p.y < 5 && nadeSolid({ x: p.x, y: p.y, z: p.z }));
    if (!hit) { if (mode === 'siege') { for (const e of enemies) if (e.g.position.distanceTo(p) < 1.2) { hit = true; break; } } else for (const e of T.ents.values()) if (e.alive && isFoe(e) && Math.hypot(e.rx - p.x, e.rz - p.z) < 0.9 && p.y < 2.1) { hit = true; break; } }
    if (hit) { scene.remove(r.m); r.m.geometry.dispose(); ROCKETS.splice(i, 1); nadeBlast(p.x, Math.max(0, p.y), p.z); }
  }
}
// knife: quick melee on E (keyboard), R3 (controller) or the knife button (touch)
const knifeMesh = (() => { const g = new THREE.Group(); const bl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.035, 0.2), new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.25 })); bl.position.z = -0.12; g.add(bl);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.1), new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.8 })); g.add(hd); g.visible = false; camera.add(g); return g; })();
function knifeAttack() {
  if (state !== 'play' || !P.alive || P.downed || (P.knifeT || 0) > 0 || (mode === 'tdm' && T.win) || snowb) return;
  P.knifeT = 0.55; P.ads = false; try { noise(0.12, 0.2, 2200, 'bandpass', 2); } catch (e) {}
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); let best = null, bd = 2.3;
  const cand = mode === 'siege' ? enemies.map(e => ({ x: e.g.position.x, z: e.g.position.z, e })) : [...T.ents.values()].filter(e => e.alive && isFoe(e)).map(e => ({ x: e.rx, z: e.rz, e }));
  for (const c of cand) { const dx = c.x - P.pos.x, dz = c.z - P.pos.z, d = Math.hypot(dx, dz); if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.55) { bd = d; best = c; } }
  if (!best) return;
  const e = best.e; hitMarker('kill'); try { sfx.hit(); } catch (er) {} spark(new THREE.Vector3(best.x, 1.2, best.z), 0x8a1010, 10);
  if (mode === 'siege') { if (e.kind === 'zombie' && !(e.rep && COOP.on && !COOP.host)) hitZombie(e, 400, false); else dmgEnemy(e, 400); return; }
  if (!FIN && mode === 'tdm') { const fx2 = -Math.sin(e.ryaw), fz2 = -Math.cos(e.ryaw), tx = P.pos.x - e.rx, tz = P.pos.z - e.rz, tl = Math.hypot(tx, tz) || 1; if ((fx2 * tx + fz2 * tz) / tl < -0.3) { startFinisher(e); return; } }
  if (e.v) e.v.flashT = 0.06; if (e.kind === 'bot' && T.isHost) botDamage(e.id, 200, myPeer); else T.myDm[e.id] = (T.myDm[e.id] || 0) + 200;
}
// v132: finishing move: knife an enemy from behind for a short third-person takedown
let FIN = null;
function startFinisher(e) {
  if (e.kind === 'bot' && T.isHost) botDamage(e.id, 300, myPeer); else T.myDm[e.id] = (T.myDm[e.id] || 0) + 300;
  const me = makeSoldier(P.team, { sk: mySkin, lk: LOOK, n: playerName }), vic = makeSoldier(e.team, { sk: e.sk, lk: e.lk, id: e.id });
  [me, vic].forEach(v => { if (v.mark) v.mark.visible = false; });
  const yaw = e.ryaw, bx = e.rx + Math.sin(yaw) * 0.75, bz = e.rz + Math.cos(yaw) * 0.75; // stand right behind them
  me.g.position.set(bx, 0, bz); me.g.rotation.y = yaw; vic.g.position.set(e.rx, 0, e.rz); vic.g.rotation.y = yaw;
  FIN = { t: 0, me, vic, yaw, x: (bx + e.rx) / 2, z: (bz + e.rz) / 2, px: bx, pz: bz, side: Math.random() < 0.5 ? 1 : -1 };
  P.pos.set(bx, 1.6, bz); P.prot = Math.max(P.prot || 0, 2.2); P.ads = false;
  $('finBars').hidden = false; $('hud').style.visibility = 'hidden'; $('finBars').innerHTML = '<span class="fcap"><b>FINISHER</b>+50 XP</span>'; addXP(50);
  try { tone(140, 0.5, 'sawtooth', 0.05, 60); noise(0.25, 0.3, 1600, 'bandpass', 1.5, 0.55); } catch (er) {}
}
function stepFinisher(dt) {
  if (!FIN) return false;
  const f = FIN; f.t += dt; const t = f.t;
  P.pos.set(f.px, 1.6, f.pz); P.vx = P.vz = 0;
  // attacker grabs and strikes; victim drops forward
  f.me.up.rotation.x = -Math.min(0.35, t * 1.2) + (t > 0.55 ? Math.min(0.5, (t - 0.55) * 4) * Math.exp(-(t - 0.55) * 3) : 0);
  if (t > 0.6) { const k = Math.min(1, (t - 0.6) / 0.55); f.vic.g.rotation.x = k * k * 1.45; f.vic.g.position.y = 0.05 * k; f.vic.up.rotation.x = -k * 0.3; }
  else f.vic.up.rotation.x = Math.sin(t * 20) * 0.03;
  // cinematic camera from the side
  const a = f.yaw + f.side * (Math.PI / 2 + 0.35) + t * 0.18 * f.side, r = 2.9;
  camera.position.set(f.x + Math.sin(a) * r, 1.55, f.z + Math.cos(a) * r); camera.lookAt(f.x, 1.0, f.z);
  gun.visible = false; knifeMesh.visible = false; P.knifeT = 0;
  if (t >= 1.7) { $('hud').style.visibility = ''; scene.remove(f.me.g); scene.remove(f.vic.g); freeSoldier(f.me); freeSoldier(f.vic); FIN = null; $('finBars').hidden = true; }
  return true;
}
function stepKnife(dt) {
  if ((P.knifeT || 0) <= 0) { knifeMesh.visible = false; return; }
  P.knifeT -= dt; const t = 1 - P.knifeT / 0.55; knifeMesh.visible = true;
  knifeMesh.position.set(0.25 - t * 0.4, -0.16 + Math.sin(t * Math.PI) * 0.06, -0.38); knifeMesh.rotation.set(-0.2, 0.9 - t * 1.6, 0.3);
}

/* ---------- v134: Zombies upgrades: wall-buys, a locked bunker (Iron Brew + ammo) and boss zombies ---------- */
const ZUP = { walls: [], door: null, brew: null, ammo: null, t: 0 };
const WALLBUY = [['smg', 1000], ['sg', 1250], ['ar', 1500], ['br', 1750]];
function zFree(cx, cz, hw, hd) { for (let x = -hw; x <= hw; x += 1) for (let z = -hd; z <= hd; z += 1) if (insideSolid({ x: cx + x, z: cz + z }, 0.6)) return false; return Math.abs(cx) + hw < HALF - 3 && Math.abs(cz) + hd < HALF - 3; }
function zLabel(text, x, y, z, col) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 0, 512, 96); g.fillStyle = col || '#f2c84b'; g.font = '700 46px sans-serif'; g.textAlign = 'center'; g.fillText(text, 256, 64);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); sp.position.set(x, y, z); sp.scale.set(2.4, 0.45, 1); mapGroup.add(sp); return sp;
}
function zSetup() {
  ZUP.walls = []; ZUP.door = null; ZUP.brew = null; ZUP.ammo = null; ZUP.forge = null; ZUP.parts = []; ZUP.egg = 0;
  // Easter egg: three radio parts hidden far from the start
  for (let i = 0, tries = 0; i < 3 && tries < 400; tries++) { const a = hr(tries, 7) * Math.PI * 2, r = 32 + hr(tries, 3) * (HALF - 38), x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
    if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4 || insideSolid({ x, z }, 1) || ZUP.parts.some(p => Math.hypot(p.x - x, p.z - z) < 25)) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.18), new THREE.MeshStandardMaterial({ color: 0x1a2a2a, emissive: 0x3affd8, emissiveIntensity: 0.7, roughness: 0.4 })); m.position.set(x, 0.25, z); mapGroup.add(m);
    ZUP.parts.push({ x, z, m, got: false }); i++; }
  // wall-buys: free-standing boards on a ring around the start
  let k = 0;
  for (let a = 0; a < Math.PI * 2 && k < WALLBUY.length; a += Math.PI / 9) for (const r of [13, 18, 24]) {
    if (k >= WALLBUY.length) break; const x = Math.cos(a + k) * r, z = 9 + Math.sin(a + k) * r;
    if (!zFree(x, z, 1.6, 1.6)) continue;
    const [w, cost] = WALLBUY[k++], yaw = Math.atan2(x, z - 9);
    const board = addBox(x, z, 2.2, 0.3, 2.1, M.conc, 4, 4); board.rotation.y = yaw;
    const sil = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.05), new THREE.MeshStandardMaterial({ color: 0xe8c860, emissive: 0x8a6a10, emissiveIntensity: 0.6 }));
    sil.position.set(x - Math.sin(yaw) * 0.18, 1.3, z - Math.cos(yaw) * 0.18); sil.rotation.y = yaw; mapGroup.add(sil);
    zLabel(WEAPONS[w].name + ' · ◎ ' + cost, x, 2.55, z);
    ZUP.walls.push({ w, cost, x, z });
    break;
  }
  // the bunker: a walled room with one locked door; inside are Iron Brew and an ammo crate
  outer: for (const r of [26, 32, 38, 20, 44]) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    const cx = Math.round(Math.cos(a) * r), cz = Math.round(9 + Math.sin(a) * r);
    if (!zFree(cx, cz, 5, 5)) continue;
    const h = 3, t = 0.4, s2 = 4, gap = 2.4, seg = (2 * s2 - gap) / 2;
    addBox(cx, cz - s2, 2 * s2, t, h, M.conc, 4, 4); addBox(cx - s2, cz, t, 2 * s2, h, M.conc, 4, 4); addBox(cx + s2, cz, t, 2 * s2, h, M.conc, 4, 4);
    addBox(cx - s2 + seg / 2, cz + s2, seg, t, h, M.conc, 4, 4); addBox(cx + s2 - seg / 2, cz + s2, seg, t, h, M.conc, 4, 4);
    addBox(cx, cz, 2 * s2 + t, 2 * s2 + t, 0.3, M.conc, 4, 4, { y: h, collide: false });
    const door = addBox(cx, cz + s2, gap, 0.25, h - 0.2, M.metal, 2, 2); const db = boxes[boxes.length - 1];
    ZUP.door = { m: door, b: db, x: cx, z: cz + s2 + 0.8, cost: 750, open: false, lbl: zLabel('Bunker · ◎ 750', cx, h + 0.6, cz + s2 + 0.3, '#ffd27a') };
    const brew = addBox(cx - 2.6, cz - 2.6, 0.9, 0.9, 2, new THREE.MeshStandardMaterial({ color: 0x7a1010, emissive: 0xff2a1a, emissiveIntensity: 0.35, roughness: 0.4 }), 1, 1);
    ZUP.brew = { x: cx - 2.6, z: cz - 1.8, cost: 2500 }; zLabel('Iron Brew · ◎ 2500', cx - 2.6, 2.5, cz - 2.6, '#ff8a7a');
    const am = makeAmmoBox(); am.scale.setScalar(1.4); am.position.set(cx + 2.4, 0.3, cz - 2.4); mapGroup.add(am);
    ZUP.ammo = { x: cx + 2.4, z: cz - 1.8, cost: 750 }; zLabel('Max Ammo · ◎ 750', cx + 2.4, 1.6, cz - 2.4, '#8af08a');
    addBox(cx, cz - 3.2, 1.6, 1.1, 1.5, new THREE.MeshStandardMaterial({ color: 0x2a1050, emissive: 0x8a3aff, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.6 }), 1, 1);
    addBox(cx, cz - 3.2, 1.0, 0.7, 0.4, new THREE.MeshBasicMaterial({ color: 0xc08aff }), 1, 1, { y: 1.5, collide: false });
    ZUP.forge = { x: cx, z: cz - 2.2, cost: 5000 }; zLabel('Power Forge · ◎ 5000', cx, 2.6, cz - 3.2, '#c08aff');
    break outer;
  }
}
function zNear() {
  if (!P.alive || P.downed) return null; const px = P.pos.x, pz = P.pos.z, near = (o, r) => o && Math.hypot(o.x - px, o.z - pz) < r;
  for (const w of ZUP.walls) if (near(w, 2.4)) { const own = P.w === w.w; return { kind: 'wall', w, cost: own ? Math.round(w.cost / 2) : w.cost, short: own ? 'AMMO' : 'BUY', label: own ? WEAPONS[w.w].name + ' ammo' : 'Buy ' + WEAPONS[w.w].name }; }
  if (ZUP.egg === 3 && ZUP.door && near(ZUP.door, 2.6) && ZUP.door.open) return { kind: 'egg', cost: 0, short: 'POWER', label: '📻 Power up the transmitter (starts the final boss)' };
  if (ZUP.door && !ZUP.door.open && near(ZUP.door, 2.6)) return { kind: 'door', cost: ZUP.door.cost, short: 'OPEN', label: 'Open the bunker' };
  if (ZUP.door && ZUP.door.open && ZUP.brew && !P.brew && near(ZUP.brew, 1.8)) return { kind: 'brew', cost: ZUP.brew.cost, short: 'BREW', label: 'Iron Brew (take 35% less damage)' };
  if (ZUP.door && ZUP.door.open && ZUP.forge && near(ZUP.forge, 1.6) && !isForged(P.w)) return { kind: 'forge', cost: ZUP.forge.cost, short: 'FORGE', label: 'Power Forge your ' + WEAPONS[P.w].name + ' (2× damage, bigger mag)' };
  if (ZUP.door && ZUP.door.open && near(ZUP.ammo, 1.8)) return { kind: 'ammo', cost: ZUP.ammo.cost, short: 'AMMO', label: 'Max ammo + grenades' };
  return null;
}
function zInteract() {
  const it = zNear(); if (!it) return false;
  if (score < it.cost) { banner('NOT ENOUGH POINTS', '◎ ' + it.cost.toLocaleString() + ' needed', 1.5); return true; }
  score -= it.cost; updHud();
  if (it.kind === 'wall') { if (P.w === it.w.w) { P.ammo = magOf(P.w); P.res = reserveOf(P.w); } else equip(it.w.w); banner(it.label.toUpperCase(), '', 1.5); }
  else if (it.kind === 'door') { const d = ZUP.door; d.open = true; mapGroup.remove(d.m); const i = boxes.indexOf(d.b); if (i >= 0) boxes.splice(i, 1); const j = solids.indexOf(d.m); if (j >= 0) solids.splice(j, 1); if (d.lbl) mapGroup.remove(d.lbl); banner('BUNKER OPEN', 'Iron Brew and Max Ammo inside', 2.5); }
  else if (it.kind === 'egg') { if (COOP.on && !COOP.host) { banner('TRANSMITTER', 'Your squad host has to power it up', 2); score += it.cost; return true; } ZUP.egg = 4; zFinalBoss(); }
  else if (it.kind === 'forge') { P.forged[P.w] = 1; buildGun(P.w); applyCamo(); P.ammo = magOf(P.w); P.res = reserveOf(P.w); P.reloading = 0; banner('⚡ ' + WEAPONS[P.w].name.toUpperCase() + ' MK II', '2× damage · bigger mag · full ammo', 3); try { for (let i = 0; i < 6; i++) tone(300 + i * 160, 0.12, 'sawtooth', 0.05, null, i * 0.08); } catch (e) {} }
  else if (it.kind === 'brew') { P.brew = true; banner('IRON BREW', 'You take 35% less damage for the rest of the game', 3); }
  else if (it.kind === 'ammo') { P.ammo = magOf(P.w); P.res = reserveOf(P.w); P.reloading = 0; P.nades = nadesPerLife() + 1; updNade(); banner('MAX AMMO', '', 1.5); }
  try { tone(660, 0.1, 'triangle', 0.12); tone(990, 0.15, 'triangle', 0.1, null, 0.08); } catch (e) {}
  updHud(); updZBuy(); return true;
}
function zMakeBoss(e) {
  e.boss = true; e.g.scale.setScalar(1.7); e.radius = 0.75; e.speed *= 0.72; e.hp = 3000 + wave * 250;
  e.g.traverse(o => { if (o.isMesh && o.material === ZM.eye) o.material = ZM.bossEye; });
}
function zBoss() {
  const e = makeZombie(); zMakeBoss(e);
  banner('☠ BOSS ZOMBIE', 'The Brute is coming · worth 1,000 points', 3.5);
  try { tone(55, 2, 'sawtooth', 0.12, 35); noise(1.2, 0.4, 120); } catch (er) {}
}
setInterval(() => { try { if (zmb && state === 'play') updZBuy(); else if ($('zPrompt')) $('zPrompt').hidden = true; } catch (e) {} }, 200);

/* ---------- v136: voice chat (peer-to-peer audio with your team) ---------- */
const VC = { stream: null, asking: false, out: {}, inc: {}, ptt: false, touchOn: false, meters: {} };
function vcRoom() { return mode === 'tdm' ? troom : (zmb && COOP.room) ? COOP.room : null; }
function vcStop() { for (const c of Object.values(VC.out)) try { c.close(); } catch (e) {} VC.out = {}; for (const r of Object.values(VC.inc)) { try { r.call.close(); } catch (e) {} r.el.remove(); } VC.inc = {}; }
async function vcApply() {
  if (S.voice === 'off') { vcStop(); if (VC.stream) { VC.stream.getTracks().forEach(t => t.stop()); VC.stream = null; } vcUI(); return; }
  if (VC.stream || VC.asking) { vcUI(); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { banner('VOICE CHAT', 'This browser can\'t use the microphone', 2.5); return; }
  VC.asking = true;
  try { VC.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { banner('MICROPHONE BLOCKED', 'Allow the microphone for this site/app to use voice chat', 3); }
  VC.asking = false; vcUI();
}
function vcTalking() { return !!VC.stream && (S.voice === 'open' || (S.voice === 'ptt' && (VC.ptt || VC.touchOn))); }
function vcUI() {
  const b = $('micBtn'); if (!b) return; const show = S.voice !== 'off' && state === 'play' && !!vcRoom();
  b.hidden = !show; b.classList.toggle('on', vcTalking()); if (!isTouch) b.textContent = '🎙 ' + (S.voice === 'open' ? 'OPEN MIC' : vcTalking() ? 'TALKING' : 'HOLD N');
  if (VC.stream) VC.stream.getAudioTracks().forEach(t => { t.enabled = vcTalking(); });
}
window.__dlOnCall = call => {
  if (S.voice === 'off') { try { call.close(); } catch (e) {} return; }
  try { call.answer(); } catch (e) { return; }
  call.on('stream', st => {
    const old = VC.inc[call.peer]; if (old) { try { old.call.close(); } catch (e) {} old.el.remove(); }
    const el = document.createElement('audio'); el.autoplay = true; el.playsInline = true; el.srcObject = st; el.volume = Math.min(1, (S.volume == null ? 0.8 : S.volume) + 0.2); document.body.appendChild(el); el.play().catch(() => {});
    VC.inc[call.peer] = { call, el, st };
    try { const ac = (typeof actx !== 'undefined' && actx) || null; if (ac) { const src = ac.createMediaStreamSource(st), an = ac.createAnalyser(); an.fftSize = 256; src.connect(an); VC.meters[call.peer] = an; } } catch (e) {}
  });
  call.on('close', () => { const r = VC.inc[call.peer]; if (r && r.call === call) { r.el.remove(); delete VC.inc[call.peer]; delete VC.meters[call.peer]; } });
};
function vcTick() {
  vcUI();
  const r = vcRoom(); if (!r || !VC.stream || S.voice === 'off' || state === 'menu') { if (!r) vcStop(); $('vcTalk').hidden = true; return; }
  let peers = []; try { peers = r.peers() || []; } catch (e) {}
  const mine = peers.find(p => p.sameTab), myTeam = mine && mine.presence ? mine.presence.tm : P.team;
  const want = new Set(peers.filter(p => !p.sameTab && p.presence && (zmb || p.presence.tm === myTeam || duel)).map(p => p.peer));
  for (const id of want) if (!VC.out[id] && r.call) { const c = r.call(id, VC.stream); if (c) { VC.out[id] = c; c.on('close', () => { if (VC.out[id] === c) delete VC.out[id]; }); c.on('error', () => { if (VC.out[id] === c) delete VC.out[id]; }); } }
  for (const id of Object.keys(VC.out)) if (!want.has(id)) { try { VC.out[id].close(); } catch (e) {} delete VC.out[id]; }
  // who is talking
  const names = []; const buf = new Uint8Array(128);
  for (const [id, an] of Object.entries(VC.meters)) { an.getByteTimeDomainData(buf); let pk = 0; for (const v of buf) pk = Math.max(pk, Math.abs(v - 128)); if (pk > 10) { const p = peers.find(q => q.peer === id); names.push('🔊 ' + String((p && p.presence && p.presence.n) || 'Teammate').slice(0, 16)); } }
  $('vcTalk').hidden = !names.length; $('vcTalk').textContent = names.join('\n');
}
setInterval(() => { try { vcTick(); } catch (e) {} }, 400);
window.addEventListener('keydown', ev => { if (ev.code === 'KeyN' && !isTyping(ev)) { VC.ptt = true; vcUI(); } });
window.addEventListener('keyup', ev => { if (ev.code === 'KeyN') { VC.ptt = false; vcUI(); } });
function micToggle() { if (!VC.stream) { vcApply(); return; } if (S.voice === 'ptt') { VC.touchOn = !VC.touchOn; vcUI(); } }
$('micBtn').addEventListener('click', () => { if (!isTouch) micToggle(); });

/* ---------- v137: spectate a friend's match ---------- */
var SPV = null;
async function startSpectate(roomName, name) {
  const pre = String(roomName || '').split('-')[0], obj = ['dom', 'snd', 'kcf', 'hpt', 'gg', 'snow', 'hc'].includes(pre) ? pre : undefined;
  await startTDM(false, false, obj, null, { room: roomName, name: String(name || ''), idx: 0 });
  if (!SPV) return;
  P.alive = false; P.hp = 0; hud.death.hidden = true; document.body.classList.add('spectating');
  banner('SPECTATING', String(name || 'your friend').toUpperCase(), 2.5);
}
function specTargets() { return (T.humans || []).filter(h => !h.me && h.pr && (h.pr.tm === 'b' || h.pr.tm === 'r')); }
function stepSpectate(dt) {
  const tag = $('specTag');
  if (!SPV || mode !== 'tdm') { if (tag && !tag.hidden) tag.hidden = true; document.body.classList.remove('spectating'); return; }
  P.alive = false; gun.visible = false; hud.death.hidden = true;
  const list = specTargets();
  if (!list.length) { tag.hidden = false; tag.innerHTML = '👁 Waiting for players…<small>Esc / pause to leave</small>'; return; }
  let i = list.findIndex(h => SPV.name && String(h.pr.n || '') === SPV.name); if (i < 0) i = ((SPV.idx % list.length) + list.length) % list.length;
  const h = list[i], e = T.ents.get(h.peer), x = e ? e.rx : +h.pr.x || 0, z = e ? e.rz : +h.pr.z || 0, yaw = e ? e.ryaw : +h.pr.y || 0;
  const cx = x + Math.sin(yaw) * 3.1 + Math.cos(yaw) * 0.7, cz = z + Math.cos(yaw) * 3.1 - Math.sin(yaw) * 0.7;
  SPV.cx = SPV.cx == null ? cx : SPV.cx + (cx - SPV.cx) * Math.min(1, dt * 6); SPV.cz = SPV.cz == null ? cz : SPV.cz + (cz - SPV.cz) * Math.min(1, dt * 6);
  camera.position.set(SPV.cx, 2.35, SPV.cz); camera.lookAt(x - Math.sin(yaw) * 4, 1.3, z - Math.cos(yaw) * 4);
  tag.hidden = false; const nm = String(h.pr.n || 'Player').slice(0, 16);
  if (tag.dataset.nm !== nm + list.length) { tag.dataset.nm = nm + list.length; tag.innerHTML = ''; tag.append('👁 Watching ' + nm); const sm = document.createElement('small'); sm.textContent = (list.length > 1 ? (isTouch ? 'Tap' : 'Click') + ' here to watch someone else · ' : '') + 'pause to leave'; tag.appendChild(sm); }
}
$('specTag').addEventListener('click', () => { if (!SPV) return; const list = specTargets(); if (list.length < 2) return; const cur = list.findIndex(h => String(h.pr.n || '') === SPV.name); const nx = list[(cur + 1) % list.length]; SPV.name = String(nx.pr.n || ''); });

/* ---------- v138: Clan Wars: weekly clan totals + rewards for the top 3 clans ---------- */
async function cwBoard(week) {
  await cloudInit();
  const sn = await CLOUD.db.collection('lbw_' + week).orderBy('kills', 'desc').limit(300).get(), agg = {};
  sn.docs.forEach(d => { const v = d.data() || {}, c = String(v.clan || '').toUpperCase().slice(0, 4); if (!c) return; (agg[c] = agg[c] || { k: 0, n: 0 }); agg[c].k += +v.kills || 0; agg[c].n++; });
  return Object.entries(agg).filter(([, a]) => a.k > 0).sort((a, b) => b[1].k - a[1].k);
}
async function cwLoad() {
  const box = $('cwList'); if (!box) return;
  if (!CLOUD.user) { box.textContent = 'Sign in (☁️ Account) to see this week’s clan war.'; return; }
  try {
    const rows = await cwBoard(weekNum()); box.textContent = '';
    const end = WEEK0 + (weekNum() + 1) * 7 * 864e5, ms = end - Date.now();
    const top = rows.slice(0, 5); const mi = rows.findIndex(r => r[0] === myClan);
    if (!top.length) box.textContent = 'No clan has eliminations yet this week. Set a tag and be first!';
    top.forEach(([c, a], i) => { const r = document.createElement('div'); r.className = 'cwr' + (c === myClan ? ' me' : ''); r.innerHTML = '<b></b><span></span><span></span>'; r.children[0].textContent = ['🥇', '🥈', '🥉', '4', '5'][i]; r.children[1].textContent = '[' + c + '] · ' + a.n + ' member' + (a.n > 1 ? 's' : ''); r.children[2].textContent = a.k.toLocaleString() + ' elims'; box.appendChild(r); });
    const f = document.createElement('div'); f.style.marginTop = '6px'; f.textContent = (myClan ? (mi >= 0 ? 'Your clan [' + myClan + '] is #' + (mi + 1) + ' with ' + rows[mi][1].k.toLocaleString() + ' eliminations.' : 'Your clan [' + myClan + '] has no eliminations yet this week.') : 'You are not in a clan yet: set a tag above.') + ' Ends in ' + Math.floor(ms / 864e5) + 'd ' + Math.floor(ms / 36e5) % 24 + 'h.'; box.appendChild(f);
  } catch (e) { box.textContent = e && e.code === 'permission-denied' ? 'Clan Wars needs the leaderboard database rules.' : 'Could not load the clan war. Tap Career again to retry.'; }
}
async function cwReward() {
  if (!CLOUD.user || !myClan) return; const last = weekNum() - 1; if (store.get('cwClaimed', -1) >= last) return;
  try {
    const rows = await cwBoard(last); store.set('cwClaimed', last);
    const i = rows.findIndex(r => r[0] === myClan); if (i < 0 || i > 2) return;
    const coins = [1000, 500, 250][i]; addCoins(coins);
    if (i === 0 && !BP.owned.includes('title:Clan War Champions')) { BP.owned.push('title:Clan War Champions'); store.set('pass', BP); }
    banner('⚔️ CLAN WARS · #' + (i + 1), 'Your clan [' + myClan + '] placed #' + (i + 1) + ' last week · +◎ ' + coins + (i === 0 ? ' + “Clan War Champions” title' : ''), 5);
  } catch (e) {}
}
setInterval(() => { try { if (CLOUD.user && state !== 'play') cwReward(); } catch (e) {} }, 60000);
setTimeout(() => { try { cwReward(); } catch (e) {} }, 12000);

/* ---------- v141: death recap ---------- */
function showRecap(src) {
  const el = $('recap'); if (!el || mode !== 'tdm') return; const L = P.dlog || {}; el.textContent = '';
  const h = (T.humans || []).find(q => q.peer === src), ke = T.ents.get(src), gw = h && h.pr && WEAPONS[h.pr.gw] ? WEAPONS[h.pr.gw].name : ke && ke.kind === 'bot' ? 'Bot rifle' : '';
  const dist = ke ? Math.round(Math.hypot(ke.rx - P.pos.x, ke.rz - P.pos.z)) : null;
  const add = (cls, txt) => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; el.appendChild(d); return d; };
  add('rh', 'DEATH RECAP');
  add('rk', src ? 'Killed by ' + nameOf(src) + (gw ? ' · ' + gw : '') + (dist != null ? ' · ' + dist + ' m' : '') : 'Killed in action');
  const rows = Object.entries(L).sort((a, b) => b[1].d - a[1].d).slice(0, 4), tot = rows.reduce((n, r) => n + r[1].d, 0) || 1;
  for (const [id, r] of rows) { const row = document.createElement('div'); row.className = 'rr'; const a = document.createElement('span'); a.textContent = (id === '?' ? 'Explosion / other' : nameOf(id)); const b = document.createElement('i'); b.textContent = Math.round(r.d) + ' dmg · ' + r.n + ' hit' + (r.n > 1 ? 's' : ''); row.append(a, b); el.appendChild(row);
    const bar = document.createElement('div'); bar.className = 'bar'; const bb = document.createElement('b'); bb.style.width = Math.round(r.d / tot * 100) + '%'; bar.appendChild(bb); el.appendChild(bar); }
  if (!rows.length) add('rr', 'No damage details for this one.');
  el.hidden = false;
}

/* ---------- v144: the party leader picks the mode; party members follow them in automatically ---------- */
var PGO = null, PLEAD = !!store.get('partyLead', false), FOLLOW = { room: '', seen: 0, pending: null };
function partyAnnounce(o) {
  if (!party || !PLEAD) return;
  setTimeout(() => { // after the match has picked its room
    const rn = o.k === 'zmb' ? (COOP.roomName || 'zmb-' + (matchCode || 'main')) : (T.roomName || '');
    PGO = Object.assign({ s: Date.now(), r: rn }, o, { r: rn }); partyPresence();
  }, o.k === 'zmb' ? 300 : 2500);
}
function partyFollow() {
  if (!party || !proom || PLEAD || SPV) return;
  const lead = (partyPeers || []).find(p => !p.sameTab && p.presence && p.presence.lead);
  const go = lead && lead.presence.go; if (!go || !go.s || !go.r) return;
  if (go.s <= FOLLOW.seen) return;
  if (!lead.presence.st || lead.presence.st === 'menu') { FOLLOW.seen = go.s; return; } // leader already left that game
  // already in that exact game? nothing to do
  const inSame = state === 'play' && ((go.k === 'zmb' && zmb && COOP.roomName === go.r) || (go.k === 'tdm' && mode === 'tdm' && T.roomName === go.r));
  if (inSame) { FOLLOW.seen = go.s; return; }
  if (state === 'play') { if (FOLLOW.pending !== go.s) { FOLLOW.pending = go.s; banner('PARTY', String(lead.presence.n || 'Your leader').slice(0, 16) + ' started a game · pause or finish to join them', 3.5); } return; }
  FOLLOW.seen = go.s; const nm = String(lead.presence.n || 'your leader').slice(0, 16);
  try { closeModeSel(); } catch (e) {}
  if (state === 'paused') { try { leaveBattle(); clearSiege(); } catch (e) {} state = 'menu'; }
  if (go.k === 'zmb') { FOLLOW.room = go.r; startZombies(); banner('FOLLOWING ' + nm.toUpperCase(), 'Joined their Zombies game', 3); return; }
  if (go.c) { const pv = privParse(go.c); if (pv) { startTDM(false, false, pv.obj, pv); return; } }
  FOLLOW.room = go.d ? '' : go.r;
  startTDM(!!go.d, !!go.rk, go.o || undefined).then(() => { FOLLOW.room = ''; banner('FOLLOWING ' + nm.toUpperCase(), 'You joined your party leader’s game', 3); });
}

/* ---------- v145: Duel rematch ---------- */
function stepRematch() {
  const el = $('rematch'); if (!el) return;
  const show = state === 'play' && mode === 'tdm' && duel && !!T.win && !SPV;
  if (!show) { if (!el.hidden) el.hidden = true; return; }
  if (el.hidden) { el.hidden = false; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} }
  const hs = T.humans || [], ready = hs.filter(h => (h.me ? T.rmReady : +h.pr.rm) === T.ep).length;
  $('rmGo').disabled = T.rmReady === T.ep; $('rmGo').textContent = T.rmReady === T.ep ? '✓ Ready' : '⚔️ Rematch';
  $('rmTxt').textContent = (T.win === P.team ? 'You won! ' : 'You lost. ') + (hs.length > 1 ? ready + '/' + hs.length + ' ready for a rematch · new map in ' + Math.max(0, Math.ceil(T.winT)) + 's' : 'Rematch the bot, or wait for a real rival');
}
document.body.appendChild($('rematch')); document.body.appendChild($('finBars'));
$('rmGo').addEventListener('click', () => { T.rmReady = T.ep; lockPointer(); banner('REMATCH', 'Waiting for your rival to tap Rematch…', 2); });
$('rmQuit').addEventListener('click', () => { $('rematch').hidden = true; $('quitBtn').click(); });
setInterval(() => { try { stepRematch(); } catch (e) {} }, 250);

function botCover(b, t) {
  let best = null, bd = 13;
  for (const bx of boxes) { if (bx.h < 1.1) continue; const cx = (bx.minX + bx.maxX) / 2, cz = (bx.minZ + bx.maxZ) / 2, dd = Math.hypot(cx - b.x, cz - b.z); if (dd > 14) continue;
    const ax = cx - t.x, az = cz - t.z, al = Math.hypot(ax, az) || 1, r = Math.max(bx.maxX - bx.minX, bx.maxZ - bx.minZ) / 2 + 0.8;
    const px = cx + ax / al * r, pz = cz + az / al * r, d2 = Math.hypot(px - b.x, pz - b.z);
    if (d2 < bd && !insideSolid({ x: px, z: pz }, 0.45) && losBlocked(px, pz, t.x, t.z)) { bd = d2; best = { x: px, z: pz }; } }
  return best;
}
const BNADES = [];
function botNade(b, tx, tz) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.6 })); m.position.set(b.x, 1.4, b.z); scene.add(m);
  const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz) || 1, T0 = 0.9 + d / 30;
  BNADES.push({ m, vx: dx / T0, vz: dz / T0, vy: 4.9 * T0 - 0.4 / T0, t: T0 + 0.6, src: b.id, team: b.team });
  if (b.team !== P.team && Math.hypot(tx - P.pos.x, tz - P.pos.z) < 12) banner('⚠ GRENADE', 'Move!', 1);
}
function stepBotNades(dt) {
  for (let i = BNADES.length - 1; i >= 0; i--) { const n = BNADES[i], p = n.m.position; n.t -= dt;
    if (p.y > 0.08) { n.vy -= 9.8 * dt; p.x += n.vx * dt; p.y = Math.max(0.07, p.y + n.vy * dt); p.z += n.vz * dt; if (p.y <= 0.08) { n.vx *= 0.3; n.vz *= 0.3; } }
    if (n.t > 0) continue;
    scene.remove(n.m); n.m.geometry.dispose(); BNADES.splice(i, 1); explosionFX(p.x, 0, p.z, 0.9); try { noise(1.1, Math.max(0.1, 0.8 - Math.hypot(p.x - P.pos.x, p.z - P.pos.z) / 40), 320); } catch (e) {}
    const hit = (x, z) => { const d = Math.hypot(x - p.x, z - p.z); return d < 7 && !losBlocked(p.x, p.z, x, z) ? Math.round(120 * (1 - d / 7)) : 0; };
    if (n.team !== P.team && P.alive) { const dm = hit(P.pos.x, P.pos.z); if (dm > 0) takeDamage(dm, n.src); }
    if (T.isHost) for (const o of T.bots) if (o.alive && o.team !== n.team) { const dm = hit(o.x, o.z); if (dm > 0) botDamage(o.id, dm, n.src); }
  }
}

/* ---------- v145: final kill cam: the match-winning kill replays for everyone ---------- */
var FKC = null;
function fkcPos(id, name) {
  if (id === myPeer || name === playerName) return { x: P.pos.x, z: P.pos.z, yaw: P.yaw, team: P.team, sk: mySkin, lk: LOOK, n: playerName };
  let e = id && T.ents.get(id); if (!e && name) for (const q of T.ents.values()) if (nameOf(q.id).slice(0, 16) === name) { e = q; break; }
  return e ? { x: e.rx, z: e.rz, yaw: e.ryaw, team: e.team, sk: e.sk, lk: e.lk, n: nameOf(e.id), id: e.id } : null;
}
function startFKC() {
  const k = T.kf && T.kf[T.kf.length - 1]; if (!k || gg || snd) { showMVP(); return; }
  const kp = fkcPos(k.ki, k.k), vp = fkcPos(null, k.v); if (!kp || !vp) { showMVP(); return; }
  const d = Math.hypot(vp.x - kp.x, vp.z - kp.z) || 1, ux = (vp.x - kp.x) / d, uz = (vp.z - kp.z) / d, near = Math.min(d, 9);
  const ksol = makeSoldier(kp.team, { sk: kp.sk, lk: kp.lk, id: kp.id || 'me' }), vsol = makeSoldier(vp.team, { sk: vp.sk, lk: vp.lk, id: vp.id || 'v' });
  [ksol, vsol].forEach(v => { if (v.mark) v.mark.visible = false; });
  const kx = vp.x - ux * near, kz = vp.z - uz * near; // bring them close enough to frame
  ksol.g.position.set(kx, 0, kz); ksol.g.rotation.y = Math.atan2(-ux, -uz); vsol.g.position.set(vp.x, 0, vp.z); vsol.g.rotation.y = Math.atan2(ux, uz);
  const mx0 = (kx + vp.x) / 2, mz0 = (kz + vp.z) / 2, base = Math.atan2(ux, uz); let side = 1;
  for (const sd of [1, -1]) { const a = base + sd * (Math.PI / 2 - 0.35); if (!losBlocked(mx0 + Math.sin(a) * 4, mz0 + Math.cos(a) * 4, mx0, mz0)) { side = sd; break; } }
  FKC = { t: 0, ksol, vsol, kx, kz, vx: vp.x, vz: vp.z, ux, uz, side };
  $('finBars').hidden = false; $('hud').style.visibility = 'hidden';
  $('finBars').innerHTML = '<span class="fcap"><b>FINAL KILL CAM</b></span>'; $('finBars').querySelector('.fcap').append(k.k + ' eliminated ' + k.v);
}
function stepFKC(dt) {
  if (!FKC) return; const f = FKC; f.t += dt * 0.6; const t = f.t; // slow motion
  if (t < 0.9 && Math.floor(t * 12) !== Math.floor((t - dt * 0.6) * 12)) { const from = new THREE.Vector3(f.kx + f.ux * 0.7, 1.35, f.kz + f.uz * 0.7); tracer(from, new THREE.Vector3(f.vx, 1.3, f.vz), 0xfff0c0); spark(from, 0xffd27a, 3); }
  if (t > 0.7) { const k = Math.min(1, (t - 0.7) / 0.5); f.vsol.g.rotation.x = k * k * 1.45; f.vsol.up.rotation.x = -k * 0.3; }
  const mx = (f.kx + f.vx) / 2, mz = (f.kz + f.vz) / 2, a = Math.atan2(f.ux, f.uz) + f.side * (Math.PI / 2 - 0.35 + t * 0.2), r = 3.8;
  camera.position.set(mx + Math.sin(a) * r, 2.6, mz + Math.cos(a) * r); camera.lookAt(mx, 1.1, mz); gun.visible = false;
  if (t >= 2.2) { scene.remove(f.ksol.g); scene.remove(f.vsol.g); freeSoldier(f.ksol); freeSoldier(f.vsol); FKC = null; $('finBars').hidden = true; $('hud').style.visibility = ''; showMVP(); }
}

/* ---------- v145: muzzle flashes light up the area around enemies (High/Ultra) ---------- */
const MLIGHTS = []; let mlI = 0;
function prepMuzzleLights() { if ((S.quality === 'high' || S.quality === 'ultra') && !MLIGHTS.length) for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffc070, 0, 7, 2); scene.add(l); MLIGHTS.push(l); } }
function muzzleLight(x, y, z) {
  if (S.quality !== 'high' && S.quality !== 'ultra') return;
  if (Math.hypot(x - P.pos.x, z - P.pos.z) > 45) return;
  if (!MLIGHTS.length) return;
  const l = MLIGHTS[mlI = (mlI + 1) % MLIGHTS.length]; l.position.set(x, y, z); l.intensity = 2.4;
}
setInterval(() => { for (const l of MLIGHTS) if (l.intensity > 0) l.intensity = Math.max(0, l.intensity - 1.2); }, 30);

function zEggReward() {
  addCoins(1000); addXP(2000); if (!BP.owned.includes('title:Warden Slayer')) { BP.owned.push('title:Warden Slayer'); store.set('pass', BP); }
  setTimeout(() => banner('🥚 EASTER EGG COMPLETE', '+◎ 1,000 · +2,000 XP · “Warden Slayer” title', 5), 1500);
}
function zFinalBoss() {
  const e = makeZombie(); zMakeBoss(e); e.final = true; e.g.scale.setScalar(2.4); e.radius = 1.05; e.hp = 12000 + wave * 600; e.speed *= 0.85;
  banner('☠ THE WARDEN AWAKENS', 'The transmitter called something huge · kill it for the secret reward', 4.5);
  try { tone(40, 3, 'sawtooth', 0.15, 25); noise(2, 0.5, 90); } catch (er) {}
  for (let i = 0; i < 6; i++) makeZombie();
}
function zEggTick() {
  if (!zmb || state !== 'play' || !ZUP.parts) return;
  for (const p of ZUP.parts) {
    if (p.got) continue; p.m.rotation.y += 0.1; const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z);
    if (d < 9 && Math.random() < 0.3) try { tone(1400 + Math.random() * 400, 0.05, 'sine', 0.02 * (1 - d / 9)); } catch (e) {} // static hum when you're close
    if (d < 1.4 && P.alive) { p.got = true; mapGroup.remove(p.m); ZUP.egg = ZUP.parts.filter(q => q.got).length; banner('📻 RADIO PART ' + ZUP.egg + ' / 3', ZUP.egg === 3 ? 'Take them to the bunker door and power up the transmitter…' : 'Something is hidden out there…', 3); try { tone(880, 0.1, 'triangle', 0.1); tone(1320, 0.14, 'triangle', 0.1, null, 0.1); } catch (e) {} }
  }
}
setInterval(() => { try { zEggTick(); } catch (e) {} }, 200);

/* ---------- v145: party chat ---------- */
var PCHAT = { mine: [], seen: {}, log: [] };
function pchatAdd(who, text, me) {
  PCHAT.log.push([who, text]); if (PCHAT.log.length > 40) PCHAT.log.shift();
  const box = $('pchatLog'); if (box) { const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = who; d.append(b, text); box.appendChild(d); while (box.children.length > 40) box.firstChild.remove(); box.scrollTop = box.scrollHeight; }
  if (!me && state === 'play') try { chatLine(who, '💬 ' + text); } catch (e) {}
  if (!me) try { tone(1100, 0.05, 'sine', 0.06); } catch (e) {}
}
function pchatSend() {
  const i = $('pchatIn'), t = (i.value || '').trim().slice(0, 120); if (!t) return; if (!party) { $('partyMsg').textContent = 'Make or join a party first to chat.'; return; }
  const seq = Date.now(); PCHAT.mine.push([seq, t]); if (PCHAT.mine.length > 6) PCHAT.mine.shift(); i.value = ''; pchatAdd(playerName, t, true); partyPresence();
}
function pchatRead() {
  for (const p of partyPeers || []) { if (p.sameTab || !p.presence || !Array.isArray(p.presence.pc)) continue; const last = PCHAT.seen[p.peer] || 0, first = PCHAT.seen[p.peer] == null;
    for (const [seq, txt] of p.presence.pc) if (seq > last) { PCHAT.seen[p.peer] = Math.max(PCHAT.seen[p.peer] || 0, seq); if (!first || Date.now() - seq < 60000) pchatAdd(String(p.presence.n || 'Friend').slice(0, 16), String(txt).slice(0, 120)); }
    if (first && PCHAT.seen[p.peer] == null) PCHAT.seen[p.peer] = 0; }
}
$('pchatSend').addEventListener('click', pchatSend);
$('pchatIn').addEventListener('keydown', e => { if (e.key === 'Enter') pchatSend(); e.stopPropagation(); });

/* ---------- v145: open-match browser (private matches can be listed for anyone to join) ---------- */
const LOBBY = { room: null, joining: null };
async function lobbyRoom() { if (LOBBY.room) return LOBBY.room; if (!room) return null; if (!LOBBY.joining) LOBBY.joining = Promise.race([room.join('lobbylist'), sleep(6000).then(() => null)]).then(r => { LOBBY.room = r; LOBBY.joining = null; return r; }).catch(() => (LOBBY.joining = null)); return LOBBY.joining; }
function lobbyAdvertise() {
  const on = state === 'play' && mode === 'tdm' && PRIV && PRIV.listed && !SPV;
  if (!on) { if (LOBBY.room && LOBBY.adv) { LOBBY.adv = false; LOBBY.room.presence({}).catch(() => {}); } return; }
  lobbyRoom().then(r => { if (!r) return; LOBBY.adv = true; r.presence({ ad: 1, code: PRIV.code, l: PRIV.label, mp: curMap, n: playerName, cnt: Math.max(1, (T.humans || []).length), at: Date.now() }).catch(() => {}); });
}
async function lobbyList() {
  const box = $('lbList'); if (!box) return; box.textContent = 'Looking for open matches…';
  const r = await lobbyRoom(); if (!r) { box.textContent = 'Can’t reach the online lobby right now.'; return; }
  await sleep(1800); let peers = []; try { peers = r.peers() || []; } catch (e) {}
  const ads = peers.filter(p => !p.sameTab && p.presence && p.presence.ad && p.presence.code && Date.now() - (+p.presence.at || 0) < 30000);
  box.textContent = ''; if (!ads.length) { box.textContent = 'No open matches right now. Make one above and tick “Show in Open matches”.'; return; }
  for (const p of ads) { const a = p.presence, row = document.createElement('div'); row.className = 'lbr';
    const info = document.createElement('div'); info.textContent = String(a.l || 'Match') + ' · ' + (MAPS[a.mp] ? MAPS[a.mp].name : 'Map'); const sm = document.createElement('small'); sm.textContent = 'Host ' + String(a.n || 'Player').slice(0, 16) + ' · ' + (+a.cnt || 1) + ' player' + ((+a.cnt || 1) > 1 ? 's' : ''); info.appendChild(sm);
    const b = document.createElement('button'); b.className = 'btn go'; b.type = 'button'; b.textContent = 'Join'; b.addEventListener('click', () => { const pv = privParse(a.code); if (pv) startTDM(false, false, pv.obj, pv); });
    row.append(info, b); box.appendChild(row); }
}
setInterval(() => { try { lobbyAdvertise(); } catch (e) {} }, 5000);
$('lbRefresh').addEventListener('click', lobbyList);
$('privBox').addEventListener('toggle', () => { if ($('privBox').open) lobbyList(); });

/* ---------- v145: Prestige shop: 2 tokens every time you Prestige, spend them on exclusive items ---------- */
const PSHOP = [['skin', 'pghost'], ['skin', 'pcrimson'], ['camo', 'pstar'], ['camo', 'proyal'], ['title', 'Elite Prestige', 1]];
const pTokens = () => (C.prestige || 0) * 2 - (C.ptSpent || 0);
function renderPShop() {
  const box = $('pshopList'); if (!box) return; box.textContent = ''; $('ptokTxt').textContent = pTokens() + ' token' + (pTokens() === 1 ? '' : 's') + ' (you get 2 each Prestige)';
  for (const [kind, id, tc] of PSHOP) {
    const d = kind === 'skin' ? SKINS[id] : kind === 'camo' ? CAMOS[id] : null, cost = d ? d.pshop : tc, name = d ? d.name : '“' + id + '” title';
    const own = kind === 'title' ? BP.owned.includes('title:' + id) : kind === 'skin' ? WALLET.skins.includes(id) : WALLET.camos.includes(id);
    const c = perkCard({ i: kind === 'skin' ? '🪖' : kind === 'camo' ? '🎨' : '🏷️', n: name, d: own ? 'Owned ✓' : cost + ' token' + (cost > 1 ? 's' : '') }, own, () => {
      if (own) return; if (pTokens() < cost) { banner('NOT ENOUGH TOKENS', 'Prestige to earn 2 more', 2); return; }
      C.ptSpent = (C.ptSpent || 0) + cost; saveC();
      if (kind === 'title') { BP.owned.push('title:' + id); store.set('pass', BP); } else { (kind === 'skin' ? WALLET.skins : WALLET.camos).push(id); saveWallet(); }
      banner('★ UNLOCKED', name, 2.5); renderPShop(); try { renderLoadout(); } catch (e) {} });
    box.appendChild(c);
  }
}

/* ---------- v145: operator missions: kills wearing a skin unlock its Veteran and Legend versions ---------- */
var OPM = Object.assign({ k: {}, v: {} }, store.get('opm', {}));
function mySV() { try { const v = +OPM.v[mySkin] || 0, n = OPM.k[mySkin] || 0; return v === 2 && n >= 100 ? 2 : v >= 1 && n >= 25 ? (v === 2 ? 1 : v) : 0; } catch (e) { return 0; } }
function renderOPM() {
  const box = $('opmBox'); if (!box) return; box.textContent = ''; const n = OPM.k[mySkin] || 0, nm = (SKINS[mySkin] || SKINS.std).name;
  const info = document.createElement('div'); info.className = 'amsg'; info.textContent = nm + ': ' + n + ' eliminations wearing it. Veteran at 25, Legend at 100.'; box.appendChild(info);
  const row = document.createElement('div'); row.className = 'perks';
  [[0, 'Standard', 0, 'The normal look'], [1, 'Veteran', 25, 'Battle-worn darker gear'], [2, 'Legend', 100, 'Black gear with a glowing gold helmet']].forEach(([v, t, need, desc]) => {
    const ok = n >= need, c = perkCard({ i: v === 2 ? '👑' : v === 1 ? '🎖️' : '🪖', n: nm + ' ' + t, d: ok ? desc : need + ' eliminations wearing it (' + n + '/' + need + ')' }, mySV() === v, () => { if (!ok) return; OPM.v[mySkin] = v; store.set('opm', OPM); renderOPM(); });
    if (!ok) c.classList.add('locked'); row.appendChild(c); });
  box.appendChild(row);
}

/* ---------- v145: Prop Hunt (solo vs bots): hunt disguised props, then hide as one ---------- */
var PH = { on: false, round: 0, t: 0, props: [], hunters: [], me: null, found: 0, hidden: 6, phase: '' };
const PH_KINDS = [['crate', 1.4, 1.4, 1.4], ['barrel', 0.9, 1.2, 0.9], ['bags', 2.4, 1.1, 0.9]];
function phMesh(k) {
  const [n, w, h, d] = PH_KINDS[k]; let m;
  if (n === 'barrel') { m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 14), new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3a5a3a).convertSRGBToLinear(), roughness: 0.6, metalness: 0.4, envMapIntensity: 0.4 })); }
  else m = new THREE.Mesh(boxGeo(w, h, d, n === 'crate' ? 1.4 : 1.6, n === 'crate' ? 1.4 : 1.1), n === 'crate' ? M.crate : M.bag);
  m.castShadow = true; m.position.y = h / 2; const g = new THREE.Group(); g.add(m); return { g, m, h };
}
function phClear() { for (const p of PH.props) scene.remove(p.g); for (const h of PH.hunters) { scene.remove(h.sol.g); freeSoldier(h.sol); } if (PH.me) scene.remove(PH.me.g); PH.props = []; PH.hunters = []; PH.me = null; PH.on = false; enemies.length = 0; try { $('phTag').hidden = true; } catch (e) {} }
function phSpot() { for (let i = 0; i < 60; i++) { const o = randomOpenPoint(); if (Math.hypot(o.x - P.pos.x, o.z - P.pos.z) > 8 && !insideSolid(o, 1.4)) return o; } return randomOpenPoint(); }
function startPropHunt() { startSiege(); phRound(1); }
function phRound(r) {
  phClear(); PH.on = true; PH.round = r; PH.found = 0; enemies.length = 0; P.hp = 100; P.alive = true; equip(r === 1 ? 'smg' : loadout); P.res = 999;
  for (let i = 0; i < 18; i++) { const k = i % 3, pr = phMesh(k), sp = phSpot(); pr.g.position.set(sp.x, 0, sp.z); pr.g.rotation.y = Math.random() * 6; scene.add(pr.g);
    const ent = { kind: 'prop', g: pr.g, hp: 100, hider: r === 1 && i < PH.hidden, k, x: sp.x, z: sp.z, taunt: 8 + Math.random() * 18 }; pr.m.userData.ent = ent; pr.m.userData.part = 'body'; PH.props.push(ent); enemies.push(ent); }
  if (r === 1) { PH.phase = 'hide'; PH.t = 8; banner('PROP HUNT · ROUND 1', 'You hunt. ' + PH.hidden + ' bots are hiding as props… shooting a real prop costs 5 health', 4); }
  else { PH.phase = 'hide'; PH.t = 10; const k = Math.random() * 3 | 0, pr = phMesh(k); scene.add(pr.g); PH.me = { g: pr.g, k, moveT: 0 };
    for (let i = 0; i < 3; i++) { const sol = makeSoldier('r', { id: 'h' + i }); if (sol.mark) sol.mark.visible = false; const sp = phSpot(); sol.g.position.set(sp.x, 0, sp.z); PH.hunters.push({ sol, x: sp.x, z: sp.z, yaw: 0, wp: null, cd: 3 + Math.random() * 3, walk: 0 }); }
    banner('PROP HUNT · ROUND 2', 'You are a ' + PH_KINDS[k][0] + '! Hide among the real props before the hunters look (10 s). Survive 90 s', 4.5); }
  $('phTag').hidden = false; try { $('waveTag').hidden = true; } catch (e) {} updHud();
}
function phHit(ent, dmg) {
  if (PH.round !== 1 || PH.phase !== 'hunt') return;
  if (!ent.hider) { P.hp = Math.max(1, P.hp - 5); hurtT = 0.2; banner('WRONG PROP', '-5 health', 0.8); updHud(); return; }
  ent.hp -= dmg; hitMarker(''); try { sfx.hit(); } catch (e) {}
  if (ent.hp <= 0) { PH.found++; hitMarker('kill'); spark(new THREE.Vector3(ent.x, 0.8, ent.z), 0xffd27a, 18); hitPuff(new THREE.Vector3(ent.x, 0.6, ent.z), 0xdddddd, 2); scene.remove(ent.g); enemies.splice(enemies.indexOf(ent), 1); addXP(40); addCoins(15);
    banner('FOUND ONE!', PH.found + ' / ' + PH.hidden, 1.5); if (PH.found >= PH.hidden) { banner('ALL HIDERS FOUND!', 'Round 2: now you hide…', 3); addCoins(100); setTimeout(() => { if (PH.on) phRound(2); }, 3000); PH.phase = 'done'; } }
}
function stepPH(dt) {
  PH.t -= dt; const tag = $('phTag');
  if (PH.round === 1) {
    if (PH.phase === 'hide') { P.vx = P.vz = 0; tag.textContent = 'Hiders are hiding… ' + Math.ceil(PH.t); if (PH.t <= 0) { PH.phase = 'hunt'; PH.t = 120; banner('GO!', 'Find the props that are really bots', 1.5); } return; }
    if (PH.phase === 'hunt') { tag.textContent = '🔎 Found ' + PH.found + ' / ' + PH.hidden + ' · ' + Math.ceil(PH.t) + 's';
      for (const p of PH.props) if (p.hider && p.hp > 0) { p.taunt -= dt; if (p.taunt <= 0) { p.taunt = 15 + Math.random() * 15; p.g.rotation.z = 0.15; setTimeout(() => { p.g.rotation.z = 0; }, 250); const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); try { tone(500 + Math.random() * 300, 0.2, 'square', Math.max(0.01, 0.12 - d / 400)); } catch (e) {} } }
      if (PH.t <= 0) { PH.phase = 'done'; banner('TIME UP', 'You found ' + PH.found + ' / ' + PH.hidden + ' · round 2: now you hide', 3); setTimeout(() => { if (PH.on) phRound(2); }, 3000); } }
    return;
  }
  // round 2: you are a prop
  const me = PH.me; if (!me) return; me.g.position.set(P.pos.x, P.jy - 0, P.pos.z); me.g.rotation.y = P.yaw; gun.visible = false;
  if (Math.hypot(P.vx, P.vz) > 0.5) me.moveT = 1.5; else me.moveT = Math.max(0, me.moveT - dt);
  const back = 4.2; camera.position.set(P.pos.x + Math.sin(P.yaw) * back, P.jy + 2.6, P.pos.z + Math.cos(P.yaw) * back); camera.lookAt(P.pos.x, P.jy + 0.8, P.pos.z);
  if (PH.phase === 'hide') { tag.textContent = 'Hide! Hunters look in ' + Math.ceil(PH.t); if (PH.t <= 0) { PH.phase = 'seek'; PH.t = 90; banner('HUNTERS ARE LOOKING', 'Stay still to blend in', 1.5); } return; }
  if (PH.phase !== 'seek') return;
  tag.textContent = '📦 Survive ' + Math.ceil(PH.t) + 's · health ' + Math.round(P.hp);
  for (const h of PH.hunters) {
    if (!h.wp || Math.hypot(h.wp.x - h.x, h.wp.z - h.z) < 1.5) { const t2 = PH.props[Math.random() * PH.props.length | 0]; h.wp = Math.random() < 0.35 ? { x: P.pos.x + (Math.random() - .5) * 14, z: P.pos.z + (Math.random() - .5) * 14 } : { x: t2.x + (Math.random() - .5) * 6, z: t2.z + (Math.random() - .5) * 6 }; }
    const dx = h.wp.x - h.x, dz = h.wp.z - h.z, d = Math.hypot(dx, dz) || 1, sp = 2.6, p2 = { x: h.x + dx / d * sp * dt, z: h.z + dz / d * sp * dt }; collide(p2, 0.4); h.x = p2.x; h.z = p2.z; h.yaw = Math.atan2(-dx, -dz); h.walk += dt * 6;
    h.sol.g.position.set(h.x, 0, h.z); h.sol.g.rotation.y = h.yaw; const sw = Math.sin(h.walk) * 0.5; h.sol.hipL.rotation.x = sw; h.sol.hipR.rotation.x = -sw;
    h.cd -= dt; if (h.cd > 0) continue; h.cd = 1.8 + Math.random() * 2.2;
    const dm = Math.hypot(P.pos.x - h.x, P.pos.z - h.z), seesMe = dm < 22 && !losBlocked(h.x, h.z, P.pos.x, P.pos.z);
    let tx, tz, atMe = false;
    if (seesMe && (me.moveT > 0 || Math.random() < 0.22)) { tx = P.pos.x; tz = P.pos.z; atMe = true; }
    else { const near = PH.props.filter(p => Math.hypot(p.x - h.x, p.z - h.z) < 18 && !losBlocked(h.x, h.z, p.x, p.z)); if (!near.length) continue; const t2 = near[Math.random() * near.length | 0]; tx = t2.x; tz = t2.z; }
    h.yaw = Math.atan2(-(tx - h.x), -(tz - h.z)); h.sol.g.rotation.y = h.yaw; const from = new THREE.Vector3(h.x - Math.sin(h.yaw) * 0.6, 1.3, h.z - Math.cos(h.yaw) * 0.6);
    for (let k = 0; k < 3; k++) setTimeout(() => { if (!PH.on) return; tracer(from, new THREE.Vector3(tx + (Math.random() - .5) * 0.4, 0.6, tz + (Math.random() - .5) * 0.4), 0xffd9a0); try { sfx.far(dm); } catch (e) {} }, k * 110);
    if (atMe) { P.hp -= 18; hurtT = 0.35; P.shake = Math.max(P.shake, 0.3); try { sfx.hurt(); } catch (e) {} haptic('hurt'); updHud(); banner('SPOTTED!', 'Move to a new hiding spot', 1); if (P.hp <= 0) { PH.phase = 'done'; P.hp = 0; banner('FOUND YOU', 'The hunters got you · tap Quit for the menu', 4); setTimeout(() => { if (PH.on) { phClear(); $('quitBtn').click(); } }, 3500); } }
  }
  if (PH.t <= 0) { PH.phase = 'done'; addCoins(150); addXP(400); banner('YOU SURVIVED! 📦', '+◎150 · +400 XP · Prop Hunt complete', 4); setTimeout(() => { if (PH.on) { phClear(); $('quitBtn').click(); } }, 4000); }
}

/* ---------- v145: Battle Royale-lite (solo vs 10 bots) + vehicles ---------- */
var br = false;
const BR = { n: 11, gas: null, gasM: null, loot: [], veh: [], stageT: 0, won: false };
function brAlive() { return (P.alive ? 1 : 0) + T.bots.filter(b => b.alive).length; }
function brClear() { if (BR.gasM) { scene.remove(BR.gasM); BR.gasM = null; } for (const l of BR.loot) scene.remove(l.m); BR.loot = []; for (const v of BR.veh) scene.remove(v.g); BR.veh = []; BR.gas = null; if (P.veh) P.veh = null; try { $('phTag').hidden = true; } catch (e) {} }
function brStart() {
  brClear(); BR.won = false; equip('pst'); P.res = magOf('pst') * 2;
  BR.n = 1 + T.bots.length;
  const sp = randomOpenPoint(); BR.gas = { cx: sp.x * 0.4, cz: sp.z * 0.4, r: HALF * 1.5, to: HALF * 1.5, stage: 0 }; BR.stageT = 35;
  const gm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 40, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x9a4aff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false })); gm.position.y = 20; scene.add(gm); BR.gasM = gm;
  for (let i = 0; i < 22; i++) { const o = randomOpenPoint(); const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.6), new THREE.MeshStandardMaterial({ color: 0x3a3a22, emissive: 0xffc040, emissiveIntensity: 0.35, roughness: 0.6 })); m.position.set(o.x, 0.25, o.z); scene.add(m); BR.loot.push({ m, x: o.x, z: o.z }); }
  for (let i = 0; i < 4; i++) { const o = randomOpenPoint(); spawnVehicle(i % 2 ? 'jeep' : 'quad', o.x, o.z); }
  $('phTag').hidden = false;
}
function brCheckWin() {
  if (!br || T.win || BR.won) return; const a = brAlive();
  const end = () => setTimeout(() => { if (br && state === 'play') $('quitBtn').click(); }, 7000);
  if (!P.alive) { BR.won = true; const place = a + 1; addXP(Math.max(100, 1200 - place * 100)); banner('ELIMINATED', 'You placed #' + place + ' of ' + BR.n, 6); end(); return; }
  if (a <= 1) { BR.won = true; T.win = P.team; T.winT = 99; addCoins(300); addXP(1500); banner('🏆 LAST ONE STANDING', 'You won Battle Royale-lite! +◎300 · +1,500 XP', 6); end(); }
}
function brLootPick() {
  const r = Math.random();
  if (r < 0.55) { const ws = ['ar', 'smg', 'sg', 'br', 'lmg', 'dmr', 'snp', 'pdw', 'xbow']; const k = ws[Math.random() * ws.length | 0]; equip(k); P.res = magOf(k) * 3; banner('LOOT', WEAPONS[k].name, 1.5); }
  else if (r < 0.8) { P.hp = Math.min(100, P.hp + 50); banner('LOOT', 'Armor plate · +50 health', 1.5); }
  else { P.nades = (P.nades || 0) + 2; updNade(); banner('LOOT', '+2 grenades', 1.5); }
  try { tone(700, 0.08, 'triangle', 0.1); tone(1050, 0.1, 'triangle', 0.1, null, 0.08); } catch (e) {} updHud();
}
function stepBR(dt) {
  if (!br || mode !== 'tdm' || !BR.gas) return;
  const g = BR.gas; BR.stageT -= dt;
  if (BR.stageT <= 0 && g.stage < 5) { g.stage++; g.to = Math.max(8, g.to * 0.55); const a = Math.random() * 6.28, m = (g.r - g.to) * 0.5; g.cx += Math.cos(a) * m * 0.5; g.cz += Math.sin(a) * m * 0.5; BR.stageT = 40; banner('☁️ THE CIRCLE IS CLOSING', 'Get inside the purple wall', 2.5); }
  g.r += (g.to - g.r) * Math.min(1, dt * 0.08);
  BR.gasM.position.set(g.cx, 20, g.cz); BR.gasM.scale.set(g.r, 1, g.r);
  const outside = (x, z) => Math.hypot(x - g.cx, z - g.cz) > g.r;
  if (P.alive && outside(P.pos.x, P.pos.z)) { BR.gasHurt = (BR.gasHurt || 0) + dt; if (BR.gasHurt > 0.5) { BR.gasHurt = 0; takeDamage(3 + g.stage, ''); } }
  if (T.isHost) for (const b of T.bots) if (b.alive && outside(b.x, b.z)) { b.gasT = (b.gasT || 0) + dt; if (b.gasT > 0.5) { b.gasT = 0; botDamage(b.id, 4 + g.stage, ''); } if (Math.random() < dt) b.wp = { x: g.cx + (Math.random() - .5) * g.r, z: g.cz + (Math.random() - .5) * g.r }; }
  for (let i = BR.loot.length - 1; i >= 0; i--) { const l = BR.loot[i]; l.m.rotation.y += dt; if (P.alive && Math.hypot(l.x - P.pos.x, l.z - P.pos.z) < 1.3) { scene.remove(l.m); BR.loot.splice(i, 1); brLootPick(); } }
  const tag = $('phTag'); if (tag) { tag.hidden = false; tag.textContent = '🪂 ' + brAlive() + ' alive · ' + (g.stage < 5 ? 'circle closes in ' + Math.ceil(BR.stageT) + 's' : 'final circle') + (outside(P.pos.x, P.pos.z) && P.alive ? ' · ⚠ YOU ARE IN THE GAS' : ''); }
}
// vehicles: quad bike (fast) and jeep (tough); E / knife button to get in and out
function spawnVehicle(kind, x, z) {
  const g = new THREE.Group(), jeep = kind === 'jeep', body = new THREE.MeshStandardMaterial({ color: new THREE.Color(jeep ? 0x3a4430 : 0x8a2a1a).convertSRGBToLinear(), roughness: 0.5, metalness: 0.4, envMapIntensity: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x141414).convertSRGBToLinear(), roughness: 0.8 });
  const L = jeep ? 3.6 : 1.9, W2 = jeep ? 1.9 : 1.0, H = jeep ? 0.9 : 0.45;
  const b = new THREE.Mesh(new THREE.BoxGeometry(W2, H, L), body); b.position.y = 0.45 + H / 2; b.castShadow = true; g.add(b);
  if (jeep) { const cab = new THREE.Mesh(new THREE.BoxGeometry(W2 * 0.95, 0.6, L * 0.45), body); cab.position.set(0, 0.45 + H + 0.3, 0.2); g.add(cab); const gl = new THREE.Mesh(new THREE.BoxGeometry(W2 * 0.9, 0.45, 0.05), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.6 })); gl.position.set(0, 0.45 + H + 0.32, 0.2 - L * 0.225); g.add(gl); }
  else { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), dark); bar.position.set(0, 1.25, -0.55); g.add(bar); const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.15, 0.8), dark); seat.position.set(0, 1.0, 0.25); g.add(seat); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(jeep ? 0.45 : 0.32, jeep ? 0.45 : 0.32, jeep ? 0.35 : 0.28, 14), dark); w.rotation.z = Math.PI / 2; w.position.set(sx * (W2 / 2 + 0.05), jeep ? 0.45 : 0.32, sz * L * 0.36); g.add(w); }
  g.position.set(x, 0, z); scene.add(g);
  const v = { kind, g, x, z, yaw: Math.random() * 6, sp: 0, max: jeep ? 15 : 20, r: jeep ? 1.6 : 0.9 }; g.rotation.y = v.yaw; BR.veh.push(v); return v;
}
function nearVehicle() { for (const v of BR.veh) if (Math.hypot(v.x - P.pos.x, v.z - P.pos.z) < v.r + 1.6) return v; return null; }
function toggleVehicle() {
  if (P.veh) { const v = P.veh; P.veh = null; P.pos.set(v.x + Math.cos(v.yaw) * (v.r + 1), 1.6, v.z - Math.sin(v.yaw) * (v.r + 1)); if (insideSolid(P.pos, 0.4)) P.pos.set(v.x, 1.6, v.z); banner('', '', 0.01); return true; }
  const v = nearVehicle(); if (!v || !P.alive) return false; P.veh = v; v.sp = 0; banner(v.kind === 'jeep' ? 'JEEP' : 'QUAD BIKE', (isTouch ? 'Stick to drive · 🔪 to get out' : 'W/S drive · A/D steer · E to get out'), 2); return true;
}
function stepVehicles(dt) {
  const v = P.veh; if (!v) return;
  if (!P.alive) { P.veh = null; return; }
  const k = input.keys; let thr = -(input.mz + GP.mz), str = (input.mx + GP.mx); if (k.KeyW || k.ArrowUp) thr += 1; if (k.KeyS || k.ArrowDown) thr -= 1; if (k.KeyA || k.ArrowLeft) str -= 1; if (k.KeyD || k.ArrowRight) str += 1;
  thr = clamp(thr, -1, 1); str = clamp(str, -1, 1);
  v.sp += (thr * v.max - v.sp) * Math.min(1, dt * (thr ? 1.2 : 2)); v.yaw -= str * dt * (1.6 + Math.abs(v.sp) * 0.04) * Math.sign(v.sp || 1) * Math.min(1, Math.abs(v.sp) / 3);
  const p = { x: v.x - Math.sin(v.yaw) * v.sp * dt, z: v.z - Math.cos(v.yaw) * v.sp * dt }; const bx = p.x, bz = p.z; collide(p, v.r);
  if (Math.hypot(p.x - bx, p.z - bz) > 0.01) { if (Math.abs(v.sp) > 9) { P.shake = 0.4; try { noise(0.3, 0.4, 200); } catch (e) {} } v.sp *= 0.3; }
  v.x = clamp(p.x, -HALF + 1, HALF - 1); v.z = clamp(p.z, -HALF + 1, HALF - 1); v.g.position.set(v.x, 0, v.z); v.g.rotation.y = v.yaw;
  P.pos.set(v.x, 1.6, v.z); P.vx = -Math.sin(v.yaw) * v.sp; P.vz = -Math.cos(v.yaw) * v.sp; P.jy = v.kind === 'jeep' ? 0.6 : 0.3;
  const cb = v.kind === 'jeep' ? 7 : 5.2; camera.position.set(v.x + Math.sin(v.yaw) * cb, v.kind === 'jeep' ? 3.4 : 2.8, v.z + Math.cos(v.yaw) * cb); camera.lookAt(v.x - Math.sin(v.yaw) * 4, 1.2, v.z - Math.cos(v.yaw) * 4); gun.visible = false;
  if (Math.abs(v.sp) > 8 && T.isHost) for (const b of T.bots) if (b.alive && isFoe({ team: b.team }) && Math.hypot(b.x - v.x, b.z - v.z) < v.r + 0.5) { botDamage(b.id, 300, myPeer); try { noise(0.2, 0.4, 400); } catch (e) {} }
  if (Math.random() < dt * 8) try { tone(55 + Math.abs(v.sp) * 6, 0.08, 'sawtooth', 0.025); } catch (e) {}
}
/* ---------- custom HUD layout (drag + resize touch buttons) ---------- */
const HUD_IDS = ['fireBtn', 'adsBtn', 'crouchBtn', 'reloadBtn', 'jumpBtn', 'slideBtn', 'nadeBtn', 'pingBtn', 'qcBtn', 'inspBtn'];
function applyHudLayout() {
  const L = (S.hudL && typeof S.hudL === 'object') ? S.hudL : {};
  for (const id of HUD_IDS) { const el = $(id); if (!el) continue; const l = L[id];
    if (l) { el.style.left = (l.x * 100) + 'vw'; el.style.top = (l.y * 100) + 'vh'; el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.transform = 'translate(-50%,-50%) scale(' + (l.s || 1) + ')'; }
    else { el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.transform = ''; } }
}
const HE = { sel: null, drag: null, wasHidden: true };
function startHudEdit() {
  HE.wasHidden = $('hud').hidden; $('menu').hidden = true; $('hud').hidden = false; $('hudEdit').hidden = false; document.body.classList.add('ingame');
  HUD_IDS.forEach(id => { const el = $(id); if (el) { el.dataset.wasHidden = el.hidden ? '1' : ''; el.hidden = false; } });
}
function endHudEdit() {
  $('hudEdit').hidden = true; if (HE.sel) $(HE.sel).classList.remove('hesel'); HE.sel = null;
  HUD_IDS.forEach(id => { const el = $(id); if (el && el.dataset.wasHidden === '1') el.hidden = true; });
  saveS(); $('hud').hidden = true; document.body.classList.remove('ingame'); $('menu').hidden = false;
}
const heHit = (x, y) => { for (const id of HUD_IDS) { const el = $(id); if (!el || el.hidden) continue; const r = el.getBoundingClientRect(); if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) return id; } return null; };
$('hudEdit').addEventListener('pointerdown', ev => {
  if (ev.target.closest('.hebar')) return; const id = heHit(ev.clientX, ev.clientY); if (!id) return;
  if (HE.sel) $(HE.sel).classList.remove('hesel'); HE.sel = id; $(id).classList.add('hesel'); HE.drag = id;
  S.hudL = S.hudL || {}; const r = $(id).getBoundingClientRect(); const cur = S.hudL[id] || { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, s: 1 }; S.hudL[id] = cur; $('heSize').value = cur.s || 1; applyHudLayout();
});
$('hudEdit').addEventListener('pointermove', ev => { if (!HE.drag) return; const l = S.hudL[HE.drag]; l.x = clamp(ev.clientX / innerWidth, 0.04, 0.96); l.y = clamp(ev.clientY / innerHeight, 0.06, 0.94); applyHudLayout(); });
window.addEventListener('pointerup', () => { HE.drag = null; });
$('heSize').addEventListener('input', () => { if (!HE.sel || !S.hudL || !S.hudL[HE.sel]) return; S.hudL[HE.sel].s = +$('heSize').value; applyHudLayout(); });
$('heDone').addEventListener('click', endHudEdit);
$('heReset').addEventListener('click', () => { S.hudL = {}; applyHudLayout(); });
$('hudEditBtn').addEventListener('click', startHudEdit);
$('hudResetBtn').addEventListener('click', () => { S.hudL = {}; saveS(); applyHudLayout(); banner('CONTROLS RESET', 'Default touch layout', 1.5); });
applyHudLayout();
/* ---------- quick chat + pings (teammates online see them too) ---------- */
const QC_MSGS = ['Enemy spotted!', 'Need ammo', 'On my way', 'Cover me', 'Nice shot!', 'Thanks!', 'Good game'];
const QC = { seq: 0, msg: null, pseq: 0, ping: null, seenMsg: {}, seenPing: {}, marks: [] };
function chatLine(who, text) {
  const f = $('chatFeed'); if (!f) return; const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = who + ': '; d.appendChild(b); d.appendChild(document.createTextNode(text)); f.appendChild(d);
  while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => d.remove(), 5500);
}
function sendQc(i) {
  $('qcPanel').hidden = true; QC.seq++; QC.msg = [QC.seq, i]; chatLine(playerName, QC_MSGS[i]); try { tone(900, 0.06, 'triangle', 0.08); } catch (e) {}
  if (mode === 'tdm' && T.bots.length && Math.random() < 0.6) { const mate = T.bots.find(b => b.team === P.team && b.alive); if (mate) setTimeout(() => chatLine(nameOf(mate.id), i === 1 ? 'Dropping you a mag soon' : i === 4 ? 'Thanks!' : i === 6 ? 'GG!' : 'Copy that'), 900); }
}
const pingTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 4); g.lineTo(58, 30); g.lineTo(32, 60); g.lineTo(6, 30); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(32, 16); g.lineTo(46, 30); g.lineTo(32, 46); g.lineTo(18, 30); g.closePath(); g.fill(); return new THREE.CanvasTexture(c); })();
function pingMark(x, y, z, enemy, who, type) {
  const pt = PING_T[type];
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pingTex, color: pt ? pt[2] : enemy ? 0xff4a3a : 0xffd24a, depthTest: false, transparent: true })); sp.position.set(x, y + 1.2, z); sp.scale.set(0.8, 0.8, 1); sp.renderOrder = 999; scene.add(sp);
  if (pt) { const c = document.createElement('canvas'); c.width = 384; c.height = 72; const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, 384, 72); g.fillStyle = '#' + pt[2].toString(16).padStart(6, '0'); g.font = '700 38px sans-serif'; g.textAlign = 'center'; g.fillText(pt[0] + ' ' + pt[1] + (who ? ' · ' + who : ''), 192, 50);
    const lb = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); lb.scale.set(2.2, 0.42, 1); lb.position.y = 0.75; lb.renderOrder = 999; sp.add(lb); lb.scale.set(2.2 / 0.8, 0.42 / 0.8, 1); }
  QC.marks.push({ sp, life: 7 }); if (who) chatLine(who, pt ? pt[0] + ' ' + pt[1] : enemy ? 'Enemy here!' : 'Ping'); try { tone(enemy ? 700 : 1000, 0.08, 'sine', 0.1); } catch (e) {}
}
// v135: ping wheel (hold T, hold D-pad down, or tap the ping button on touch)
const PING_T = [['📍', 'Go here', 0xffd24a, 0], ['⚠️', 'Enemy here', 0xff4a3a, 0], ['🎯', 'Enemy sniper', 0xff4a3a, 0], ['🛡️', 'Defend here', 0x5fb0ff, 0], ['👀', 'Watch out', 0xffa040, 0], ['🔄', 'Reloading', 0x9ad0ff, 1], ['🩹', 'Need help', 0xff6a8a, 1], ['📦', 'Need ammo', 0x8af08a, 1]];
const PW = { open: false, sel: -1, dx: 0, dy: 0 };
(function () { const w = $('pingWheel'); if (!w) return; w.innerHTML = PING_T.map((t, i) => { const a = i / 8 * Math.PI * 2; return '<button type="button" class="pw" data-pw="' + i + '" style="left:calc(50% + ' + (Math.sin(a) * 118).toFixed(0) + 'px);top:calc(50% - ' + (Math.cos(a) * 118).toFixed(0) + 'px)"><b>' + t[0] + '</b><span>' + t[1] + '</span></button>'; }).join('') + '<div class="pwc" id="pwCenter">Ping</div>';
  w.addEventListener('click', ev => { const b = ev.target.closest('[data-pw]'); if (b) { PW.sel = +b.dataset.pw; closePW(true); } else closePW(false); }); })();
function openPW() { if (state !== 'play' || PW.open) return; PW.open = true; PW.sel = -1; PW.dx = PW.dy = 0; $('pingWheel').hidden = false; updPW(); }
function pwFromVec(x, y) { if (Math.hypot(x, y) < 0.35) return; let a = Math.atan2(x, -y); if (a < 0) a += Math.PI * 2; PW.sel = Math.round(a / (Math.PI / 4)) % 8; updPW(); }
function updPW() { document.querySelectorAll('#pingWheel .pw').forEach((b, i) => b.classList.toggle('on', i === PW.sel)); $('pwCenter').textContent = PW.sel >= 0 ? PING_T[PW.sel][1] : 'Pick a callout'; }
function closePW(send) { if (!PW.open) return; PW.open = false; $('pingWheel').hidden = true; if (send) sendPing(PW.sel >= 0 ? PW.sel : -1); }
function sendPing(i) {
  if (state !== 'play') return; if (i < 0) { doPing(); return; }
  let x = P.pos.x, y = 0.6, z = P.pos.z;
  if (!PING_T[i][3]) { ray.setFromCamera({ x: 0, y: 0 }, camera); const hits = ray.intersectObjects(solids.concat(hitMeshes(), [ground]), true); if (hits.length) { x = hits[0].point.x; y = hits[0].point.y; z = hits[0].point.z; } }
  const enemy = i === 1 || i === 2; pingMark(x, y, z, enemy, null, i); QC.pseq++; QC.ping = [QC.pseq, r2(x), r2(y), r2(z), enemy ? 1 : 0, i];
}
function startInspect() { if (state !== 'play' || !P.alive || P.reloading > 0) return; P.inspT = 3.2; P.ads = false; try { sfx.reload && tone(320, 0.05, 'triangle', 0.05); } catch (e) {} }
function doPing() {
  if (state !== 'play') return;
  ray.setFromCamera({ x: 0, y: 0 }, camera); const hits = ray.intersectObjects(solids.concat(hitMeshes(), [ground]), true); if (!hits.length) return;
  const h = hits[0], enemy = !!(h.object.userData.ent && (mode !== 'tdm' || isFoe(h.object.userData.ent)));
  pingMark(h.point.x, h.point.y, h.point.z, enemy, null); QC.pseq++; QC.ping = [QC.pseq, r2(h.point.x), r2(h.point.y), r2(h.point.z), enemy ? 1 : 0];
}
function stepPings(dt) { for (let i = QC.marks.length - 1; i >= 0; i--) { const m = QC.marks[i]; m.life -= dt; m.sp.material.opacity = Math.min(1, m.life); m.sp.position.y += Math.sin(performance.now() / 200) * 0.002; if (m.life <= 0) { scene.remove(m.sp); QC.marks.splice(i, 1); } } }
function netQc(hs) { // messages and pings from teammates online
  for (const h of hs) { if (h.me || !h.pr) continue; const same = h.pr.tm === P.team, nm = String(h.pr.n || 'Player').slice(0, 16);
    if (Array.isArray(h.pr.qc) && QC.seenMsg[h.peer] !== h.pr.qc[0]) { const first = QC.seenMsg[h.peer] == null; QC.seenMsg[h.peer] = h.pr.qc[0]; if (!first && QC_MSGS[h.pr.qc[1]] && (same || h.pr.qc[1] >= 4)) chatLine(nm, QC_MSGS[h.pr.qc[1]]); }
    if (same && Array.isArray(h.pr.pg) && QC.seenPing[h.peer] !== h.pr.pg[0]) { const first = QC.seenPing[h.peer] == null; QC.seenPing[h.peer] = h.pr.pg[0]; if (!first) pingMark(+h.pr.pg[1], +h.pr.pg[2], +h.pr.pg[3], !!h.pr.pg[4], nm, h.pr.pg[5] != null ? +h.pr.pg[5] : undefined); } }
}
if (!isTouch) { $('inspBtn').addEventListener('click', startInspect); $('pingBtn').addEventListener('click', doPing); $('qcBtn').addEventListener('click', () => { $('qcPanel').hidden = !$('qcPanel').hidden; }); $('qcPanel').addEventListener('click', ev => { const b = ev.target.closest('[data-qc]'); if (b) sendQc(+b.dataset.qc); }); }
$('qcPanel').innerHTML = QC_MSGS.map((m, i) => '<button type="button" data-qc="' + i + '">' + (i + 1) + '. ' + m + '</button>').join('');
/* ---------- Firing range ---------- */
const RNG = { targets: [], mover: null, gunI: 0 };
function rangeTarget(x, z, dist) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.6, roughness: 0.5 }), paint = new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.8 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), steel); post.position.y = 0.45; g.add(post);
  const plate = new THREE.Group(); plate.position.y = 0.9; g.add(plate);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.04), paint); body.position.y = 0.38; body.userData.rangeT = { dist, part: 'body', g: plate }; plate.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16), paint); head.rotation.x = Math.PI / 2; head.position.y = 0.92; head.userData.rangeT = { dist, part: 'head', g: plate }; plate.add(head);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.2, 20), new THREE.MeshBasicMaterial({ color: 0xc8361f })); ring.position.set(0, 0.42, 0.022); plate.add(ring);
  const c = document.createElement('canvas'); c.width = 128; c.height = 48; const cx = c.getContext('2d'); cx.fillStyle = '#ffd27a'; cx.font = '800 34px sans-serif'; cx.textAlign = 'center'; cx.fillText(dist + ' m', 64, 36);
  const lbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); lbl.position.y = 2.4; lbl.scale.set(1.2, 0.45, 1); g.add(lbl);
  mapGroup.add(g); solids.push(body, head); plate.userData.hp = 100; plate.userData.down = 0;
  RNG.targets.push(plate); return g;
}
function buildRange() {
  clearMap(); curMap = ''; builtHalf = 0; ground.material = M.sand;
  scene.fog.color.setHex(0xd3cbb6); scene.background.setHex(0xd3cbb6); scene.fog.near = 60; scene.fog.far = 220;
  RNG.targets = [];
  addBox(-9, -45, 0.6, 100, 2.4, M.conc, 4, 4); addBox(9, -45, 0.6, 100, 2.4, M.conc, 4, 4); addBox(0, -96, 20, 1, 5, M.conc, 4, 4); // lane walls + backstop
  addBox(0, -0.6, 7, 0.4, 0.7, M.crate, 1.4, 1.4); // firing-line bench
  [[-5, -10, 10], [-1.5, -25, 25], [2, -50, 50], [5.5, -80, 80]].forEach(([x, z, d]) => rangeTarget(x, z, d));
  RNG.mover = rangeTarget(0, -30, 30);
}
function rangeHit(rt, dmg) {
  const plate = rt.g; if (plate.userData.down > 0) return;
  plate.userData.hp -= dmg;
  $('rangeTxt').textContent = rt.dist + ' m · ' + (rt.part === 'head' ? 'HEAD' : 'BODY') + ' · ' + Math.round(dmg) + ' dmg' + (plate.userData.hp <= 0 ? ' · DOWN' : '');
  try { tone(rt.part === 'head' ? 1500 : 1100, 0.06, 'triangle', 0.12); } catch (e) {}
  if (TUT.on) TUT.hits++;
  if (plate.userData.hp <= 0) { plate.userData.down = 2; plate.rotation.x = -Math.PI / 2.2; }
}
function stepRange(dt) {
  if (TUT.on) try { stepTut(dt); } catch (e) {}
  for (const p of RNG.targets) if (p.userData.down > 0) { p.userData.down -= dt; if (p.userData.down <= 0) { p.rotation.x = 0; p.userData.hp = 100; } }
  if (RNG.mover) RNG.mover.position.x = Math.sin(performance.now() / 1400) * 6;
  P.res = 999; // unlimited ammo
}
function startRange() {
  startSiege(); rng = true; try { updSwapBtn(); } catch (e) {} buildRange(); P.pos.set(0, 1.6, 4); P.yaw = 0; P.pitch = 0;
  $('rangeHud').hidden = false; $('rangeTxt').textContent = 'Shoot a target'; try { $('waveTag').hidden = true; } catch (e) {}
  banner('FIRING RANGE', 'Targets at 10, 25, 50 and 80 m. Tap Next gun to switch.', 3);
}
function startSiege() {
  ensureAudio(); leaveBattle(); clearSiege(); try { phClear(); brClear(); } catch (e) {} br = false; snowb = false; hcore = false; document.body.classList.remove('hardcore'); clearSnow(); zmb = false; hpt = false; kcf = false; dom = false; snd = false; rng = false; zDouble = 0; POWS.forEach(p => scene.remove(p.m)); POWS.length = 0;
  mode = 'siege'; duel = false; buildMap(selMap); equip(loadout);
  Object.assign(P, { yaw: 0, pitch: 0, hp: 100, alive: true, vx: 0, vz: 0, jy: 0, jvy: 0, crouch: false, ads: false, stamina: 100, kick: 0, bloom: 0, prot: 0, downed: false, out: false });
  P.pos.set(0, 1.6, 9); if (insideSolid(P.pos, 0.6)) { const o = randomOpenPoint(); P.pos.set(o.x, 1.6, o.z); }
  hud.death.hidden = true;
  score = 0; wave = 0; betweenWaves = 1; toSpawn = 0; P.nades = nadesPerLife(); updNade(); P.ks = {}; clearKS(); updKS(); P.streak = 0; P.mCoins = 0; scanT = 0;
  state = 'play'; hideMenu(); updHud(); lockPointer();
}
async function startTDM(isDuel, isRanked, obj, priv, spec) {
  if (!spec) partyAnnounce({ k: 'tdm', d: isDuel ? 1 : 0, rk: isRanked ? 1 : 0, o: (priv && priv.obj) || obj || '', c: priv ? priv.code : '', r: FOLLOW.room || '' });
  SPV = spec || null; try { $('specTag').hidden = true; } catch (e) {}
  try { if (S.voice !== 'off') vcApply(); } catch (e) {}
  PRIV = priv || null; if (PRIV) { isDuel = false; isRanked = false; obj = PRIV.obj; }
  ensureAudio(); clearSiege(); lockPointer();
  duel = !!isDuel; SCORE_LIMIT = duel ? 7 : 65;
  const btn = obj === 'gg' ? $('ggBtn') : obj === 'dom' ? $('domBtn') : obj === 'snd' ? $('sndBtn') : obj === 'kcf' ? $('kcfBtn') : obj === 'hpt' ? $('hpBtn') : obj === 'snow' ? $('snowBtn') : obj === 'hc' ? $('hcBtn') : obj === 'br' ? $('brBtn') : duel ? $('duelBtn') : isRanked ? $('rankedBtn') : $('tdmBtn'), desc = obj ? btn.querySelector('.mode-desc') : duel ? $('duelDesc') : isRanked ? $('rankedDesc') : $('tdmDesc'), oldDesc = desc.textContent;
  btn.disabled = true; mode = 'tdm'; hpt = obj === 'hpt'; kcf = obj === 'kcf'; dom = obj === 'dom'; snd = obj === 'snd'; rng = false; gg = obj === 'gg'; zmb = false; if (gg) { SCORE_LIMIT = 1e9; T.gg = {}; T.ggWin = ''; } if (dom || hpt) SCORE_LIMIT = 150; if (snd) SCORE_LIMIT = 4; if (kcf) SCORE_LIMIT = 50; zDouble = 0; POWS.forEach(p => scene.remove(p.m)); POWS.length = 0; equip(loadout);
  try { prepMuzzleLights(); } catch (e) {}
  resetTDM(); T.duelWait = 0; ranked = !!isRanked && !duel && !obj; snowb = obj === 'snow'; if (snowb) SCORE_LIMIT = 30; clearSnow();
  hcore = obj === 'hc'; if (hcore) SCORE_LIMIT = 50; document.body.classList.toggle('hardcore', hcore);
  br = obj === 'br'; if (br) SCORE_LIMIT = 1e9; document.body.classList.toggle('brmode', br);
  if (PRIV && !gg) SCORE_LIMIT = Math.max(obj === 'snd' ? 2 : 10, Math.round(SCORE_LIMIT * PRIV.len));
  if (obj === 'gg') { gg = true; SCORE_LIMIT = 1e9; T.gg = {}; T.ggWin = ''; }
  if (room && !(obj === 'br')) {
    desc.textContent = duel ? 'Finding your rival…' : 'Joining the battle…';
    const rn = SPV ? SPV.room : FOLLOW.room ? FOLLOW.room : duel ? (party ? 'duel-p-' + party.toLowerCase() : 'duel-' + (matchCode || 'main')) : ranked ? 'ranked-main' : (obj ? obj + '-' : 'battle-') + (PRIV ? PRIV.code : matchCode || 'main'); T.roomName = rn;
    try { troom = await Promise.race([room.join(rn), sleep(6000).then(() => null)]); } catch (e) { troom = null; }
    if (troom) await sleep(1200);
  }
  const counts = { b: 0, r: 0 };
  if (troom) for (const p of troom.peers()) if (!p.sameTab && p.presence && (p.presence.tm === 'b' || p.presence.tm === 'r')) counts[p.presence.tm]++;
  P.team = counts.b <= counts.r ? 'b' : 'r';
  if (troom && party && !duel) { const mate = troom.peers().find(p => !p.sameTab && p.presence && p.presence.pt === party && (p.presence.tm === 'b' || p.presence.tm === 'r')); if (mate) P.team = mate.presence.tm; }
  let hostMap = null;
  if (troom) for (const p of troom.peers()) if (!p.sameTab && p.presence && MAPS[p.presence.mp]) hostMap = p.presence.mp;
  buildMap(hostMap || (PRIV ? PRIV.map : snowb ? (['frostline', 'village', 'dam'].includes(selMap) ? selMap : ['frostline', 'village', 'dam'][Math.random() * 3 | 0]) : selMap));
  if (snowb) setPrecip('snow');
  btn.disabled = false; desc.textContent = oldDesc;
  newMatchLocal();
  if (br) try { brStart(); } catch (e) {}
  state = 'play'; hideMenu(); updHud();
  const others = counts.b + counts.r;
  if (obj) banner(({ gg: 'GUN GAME · ', dom: 'DOMINATION · ', snd: 'SEARCH & DESTROY · ', kcf: 'KILL CONFIRMED · ', hpt: 'HARDPOINT · ', snow: '☃️ SNOWBALL FIGHT · ', hc: '💀 HARDCORE · ', br: '🪂 BATTLE ROYALE-LITE · ' })[obj] + MAPS[curMap].name.toUpperCase(), (others > 0 ? others + ' other player' + (others > 1 ? 's' : '') + ' here · bots fill the rest · ' : 'No other players online · bots fill every slot · ') + ({ gg: 'every elimination = next gun', dom: 'capture A, B and C', snd: 'first to 4 rounds', kcf: 'grab the dog tags', hpt: 'hold the hill', snow: 'snowballs only · first to 30', hc: 'no HUD · 3× damage · first to 50', br: 'one life · loot crates · stay inside the circle' })[obj], 4);
  else if (duel) banner(TEAM_NAME[P.team] + ' · ' + MAPS[curMap].name.toUpperCase(), others > 0 ? 'Rival found · first to ' + SCORE_LIMIT : 'Looking for a rival… (a bot steps in after a few seconds) · first to ' + SCORE_LIMIT, 4);
  else banner((ranked ? 'RANKED · ' + rankBadge(rankIdx()) + ' ' : '') + TEAM_NAME[P.team] + ' · ' + MAPS[curMap].name.toUpperCase(), others > 0 ? others + ' other player' + (others > 1 ? 's' : '') + ' here · bots fill the rest' : 'No other players online · bots fill every slot', 3);
  if (PRIV) banner('🔒 PRIVATE · ' + PRIV.label.toUpperCase() + ' · ' + MAPS[curMap].name.toUpperCase(), 'Code ' + PRIV.code.toUpperCase() + ' · ' + (others > 0 ? others + ' friend' + (others > 1 ? 's' : '') + ' here' : 'share the code so friends can join') + (PRIV.bots === 'o' ? ' · no bots' : ''), 4.5);
}
(function () {
  const n = $('freshNote'); if (!n) return;
  n.hidden = !(FRESH_SAVE || store.get('freshAsk', false)); if (!n.hidden) store.set('freshAsk', true);
  const close = () => { n.hidden = true; store.set('freshAsk', false); };
  $('freshNo').addEventListener('click', close);
  $('freshSign').addEventListener('click', () => { close(); showTab('career'); try { $('cloudBox').scrollIntoView({ block: 'center' }); $('cloudEmail').focus(); } catch (e) {} });
  $('freshFile').addEventListener('click', () => { close(); showTab('career'); $('loadFile').click(); });
  $('freshRestore').addEventListener('click', () => { close(); showTab('career'); $('acctRestore').click(); try { $('acctCode').scrollIntoView({ block: 'center' }); } catch (e) {} });
})();
function showGift() { const g = $('giftNote'); if (g) g.hidden = BP.vxGift !== 1; }
$('giftOk').addEventListener('click', () => { BP.vxGift = 2; store.set('pass', BP); showGift(); showTab('loadout'); });
function renderRank() {
  const i = rankIdx(), r = RANKS[i], nx = RANKS[i + 1];
  $('rkBadge').textContent = r.i; $('rkName').textContent = r.n + ' · ' + RANK.rp + ' RP'; $('rkName').style.color = r.c;
  $('rkFill').style.width = (nx ? Math.round((RANK.rp - r.min) / (nx.min - r.min) * 100) : 100) + '%';
  $('rkNext').textContent = (nx ? (nx.min - RANK.rp) + ' RP to ' + nx.n : 'Top rank!') + ' · Ranked record ' + RANK.w + 'W ' + RANK.l + 'L · win +25 RP (+1 per elimination, up to 10), loss −15';
  $('rankChip').textContent = r.i + ' ' + r.n;
}
function rankResult(win, quit) {
  const before = rankIdx(), delta = win ? 25 + Math.min(10, P.kills) : -15 + (quit ? -5 : Math.min(5, Math.floor(P.kills / 5)));
  RANK.rp = Math.max(0, RANK.rp + delta); RANK.best = Math.max(RANK.best, RANK.rp); if (win) RANK.w++; else RANK.l++;
  store.set('rank', RANK); T.rankDelta = delta;
  const after = rankIdx();
  T.rankMsg = after > before ? 'PROMOTED to ' + RANKS[after].i + ' ' + RANKS[after].n + '!' : after < before ? 'Dropped to ' + RANKS[after].n : '';
  if (after > before) try { tone(523, 0.15, 'triangle', 0.12); tone(659, 0.15, 'triangle', 0.12, null, 0.15); tone(784, 0.3, 'triangle', 0.14, null, 0.3); } catch (e) {}
  renderRank(); setLobby();
}
function startGunGame() {
  ensureAudio(); clearSiege(); leaveBattle(); lockPointer();
  duel = false; mode = 'tdm'; gg = true; hpt = false; kcf = false; dom = false; snd = false; zmb = false; zDouble = 0; POWS.forEach(p => scene.remove(p.m)); POWS.length = 0; SCORE_LIMIT = 1e9; P.team = 'b';
  buildMap(selMap); newMatchLocal();
  state = 'play'; hideMenu(); updHud();
  banner('GUN GAME · ' + MAPS[curMap].name.toUpperCase(), 'Every elimination gives you the next gun. Get one with all ' + GG_GUNS.length + ' to win.', 4);
}
/* ---------- Domination (solo 5v5 with bots) ---------- */
const DOM = { flags: [], group: new THREE.Group(), tick: 0 }; scene.add(DOM.group);
function domBuild() {
  DOM.group.clear(); DOM.flags = [];
  const zs = [HALF * 0.42, 0, -HALF * 0.42];
  ['A', 'B', 'C'].forEach((n, i) => {
    let x = 0, z = zs[i]; for (let k = 0; k < 60 && insideSolid({ x, z }, 4.5); k++) { x = (Math.random() - 0.5) * 30; z = zs[i] + (Math.random() - 0.5) * 16; }
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.8, roughness: 0.3 })); pole.position.y = 1.6; g.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshStandardMaterial({ color: 0xdddddd, side: THREE.DoubleSide, roughness: 0.8 })); cloth.position.set(0.58, 2.8, 0); g.add(cloth);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    DOM.group.add(g); DOM.flags.push({ n, x, z, p: i === 0 ? 1 : i === 2 ? -1 : 0, owner: i === 0 ? 'b' : i === 2 ? 'r' : null, cloth, ring });
  });
  domColor();
}
function domColor() { for (const f of DOM.flags) { const c = f.owner === 'b' ? 0x4a8ae0 : f.owner === 'r' ? 0xe0543c : 0xdddddd; f.cloth.material.color.setHex(c); f.ring.material.color.setHex(c); } }
function domGoal(b) { // bots go for flags they don't own (nearest first), sometimes defend
  const want = DOM.flags.filter(f => f.owner !== b.team).sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z));
  const f = want.length && Math.random() < 0.8 ? want[0] : DOM.flags[Math.random() * DOM.flags.length | 0];
  return f ? { x: f.x + (Math.random() - 0.5) * 6, z: f.z + (Math.random() - 0.5) * 6 } : null;
}
function stepDom(dt) {
  DOM.group.visible = dom; $('domHud').hidden = !(dom && state === 'play'); if (!dom || T.win) return;
  for (const f of DOM.flags) {
    const n = { b: 0, r: 0 }; let meIn = false;
    for (const u of fieldUnits()) if (Math.hypot(u.x - f.x, u.z - f.z) < 5) { n[u.team]++; if (u.me) meIn = true; }
    const dir = n.b && !n.r ? 1 : n.r && !n.b ? -1 : 0, before = f.owner;
    if (!objClient()) { if (dir) f.p = clamp(f.p + dir * dt * 0.22 * Math.min(3, n.b + n.r), -1, 1);
    if (f.p >= 1) f.owner = 'b'; else if (f.p <= -1) f.owner = 'r'; else if ((f.owner === 'b' && f.p <= 0) || (f.owner === 'r' && f.p >= 0)) f.owner = null; }
    if (f.owner !== before) { domColor(); if (f.owner) { banner('FLAG ' + f.n + (f.owner === P.team ? ' SECURED' : ' LOST'), f.owner === P.team ? 'Hold it to score' : 'Take it back!', 2); if (f.owner === P.team && meIn) { addXP(100); addCoins(15); } try { tone(f.owner === P.team ? 880 : 300, 0.15, 'triangle', 0.12); } catch (e) {} } }
    const el = $('fl' + f.n); el.className = 'fl' + (f.owner ? ' ' + f.owner : '') + (meIn ? ' here' : ''); el.firstElementChild.style.width = Math.round(Math.abs(f.p) * 100) + '%'; el.firstElementChild.style.background = f.p > 0 ? '#8ec0ff' : '#ff9a86';
  }
  if (objClient()) return;
  DOM.tick += dt;
  if (DOM.tick >= 1.5) { DOM.tick = 0; for (const f of DOM.flags) if (f.owner) T.sc[f.owner]++; for (const t of ['b', 'r']) if (T.sc[t] >= SCORE_LIMIT && !T.win) { T.win = t; T.winT = 5; } updHud(); }
}
/* ---------- Search & Destroy (solo 5v5 with bots, one life per round) ---------- */
const SPEC = { i: 0, fireWas: false };
const SND = { seen: { b: false, r: false }, sites: [], group: new THREE.Group(), attack: 'b', planted: false, bomb: null, bombT: 0, plantP: 0, defP: 0, roundT: 0, over: 0, carrier: null, round: 0 }; scene.add(SND.group);
const sndBombMesh = (() => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.3), new THREE.MeshStandardMaterial({ color: 0x3a3f2a, roughness: 0.7 })); b.position.y = 0.09; g.add(b);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false })); l.position.set(0.12, 0.2, 0); g.add(l); g.userData.led = l; g.visible = false; scene.add(g); return g; })();
function fieldUnits() { // everyone who can stand on an objective: me, bots (host) and other players
  const out = []; if (P.alive) out.push({ id: myPeer, team: P.team, x: P.pos.x, z: P.pos.z, me: true });
  for (const b of T.bots) if (b.alive) out.push({ id: b.id, team: b.team, x: b.x, z: b.z });
  for (const e of T.ents.values()) if (e.kind === 'human' && e.alive) out.push({ id: e.id, team: e.team, x: e.rx, z: e.rz });
  return out;
}
const objClient = () => !!(troom && !T.isHost); // online and someone else runs the objective
function sndAlive(team) { return fieldUnits().filter(u => u.team === team).length; }
function sndRound(first) {
  SND.round = first ? 1 : SND.round + 1; SND.planted = false; SND.bombT = 0; SND.plantP = 0; SND.defP = 0; SND.roundT = 90; SND.over = 0; SND.seen = { b: false, r: false }; sndBombMesh.visible = false;
  const def = other(SND.attack), dz = def === 'b' ? 1 : -1; // sites sit on the defenders' half
  SND.group.clear(); SND.sites = [];
  [['A', -HALF * 0.33], ['B', HALF * 0.33]].forEach(([n, x0]) => {
    let x = x0, z = dz * HALF * 0.42; for (let k = 0; k < 60 && insideSolid({ x, z }, 3.5); k++) { x = x0 + (Math.random() - 0.5) * 20; z = dz * HALF * (0.3 + Math.random() * 0.25); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4, 40), new THREE.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.04, z); SND.group.add(ring);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ff5a3c'; g.font = '900 54px sans-serif'; g.textAlign = 'center'; g.fillText(n, 32, 52);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.position.set(x, 3.2, z); sp.scale.set(1.4, 1.4, 1); SND.group.add(sp);
    SND.sites.push({ n, x, z });
  });
  // everyone back to life at their spawn
  if (!first) respawnPlayer(); for (const b of T.bots) { const sp = spawnPoint(b.team); Object.assign(b, { x: sp.x, z: sp.z, hp: 100, alive: true, target: null, wp: null, vx: 0, vz: 0 }); }
  { const att = fieldUnits().filter(u => u.team === SND.attack && !String(u.id).match(/^[br][0-9]$/)).sort((a, b) => a.id < b.id ? -1 : 1); SND.carrier = att.length ? att[0].id : (T.bots.find(b => b.team === SND.attack) || {}).id || null; }
  banner('ROUND ' + SND.round + ' · ' + (SND.attack === P.team ? 'ATTACK' : 'DEFEND'), SND.attack === P.team ? (SND.carrier === myPeer ? 'You have the bomb: plant it on A or B (stand in the ring)' : 'Escort the bomb to A or B') : 'Stop the plant, or defuse the bomb', 3);
}
function sndPack() { return [SND.round, SND.attack, SND.planted ? 1 : 0, SND.bomb ? r2(SND.bomb.x) : 0, SND.bomb ? r2(SND.bomb.z) : 0, r2(SND.bombT), r2(SND.plantP), r2(SND.defP), r2(SND.over), SND.sites.map(st => [r2(st.x), r2(st.z)]), SND.carrier || '', r2(SND.roundT)]; }
function sndApply(a) { // a client mirrors the host's round
  if (!Array.isArray(a)) return; const round = +a[0] || 1, newRound = round !== SND.round;
  SND.attack = a[1] === 'r' ? 'r' : 'b';
  if (newRound) { SND.round = round - 1; sndRound(round === 1); SND.round = round; }
  if (Array.isArray(a[9]) && a[9].length === 2) a[9].forEach((p, i) => { const st = SND.sites[i]; if (st && (Math.abs(st.x - p[0]) > 0.5 || Math.abs(st.z - p[1]) > 0.5)) { st.x = p[0]; st.z = p[1]; const ring = SND.group.children[i * 2], spr = SND.group.children[i * 2 + 1]; if (ring) ring.position.set(st.x, 0.04, st.z); if (spr) spr.position.set(st.x, 3.2, st.z); } });
  const wasPlanted = SND.planted; SND.planted = !!a[2]; SND.bombT = +a[5] || 0; SND.plantP = +a[6] || 0; SND.defP = +a[7] || 0; SND.over = +a[8] || 0; SND.carrier = a[10] || null; SND.roundT = +a[11] || 0;
  if (SND.planted) { SND.bomb = { x: +a[3], z: +a[4] }; sndBombMesh.position.set(SND.bomb.x, 0, SND.bomb.z); sndBombMesh.visible = true; if (!wasPlanted) banner('BOMB PLANTED', SND.attack === P.team ? 'Defend it' : 'Defuse it!', 2); } else sndBombMesh.visible = false;
}
function sndClientHud() {
  const att = SND.attack, prog = SND.planted ? SND.defP : SND.plantP;
  if (SND.planted) { sndBombMesh.userData.led.visible = (SND.bombT % (SND.bombT < 10 ? 0.3 : 1)) < 0.15; $('sndTxt').textContent = 'BOMB · ' + Math.ceil(SND.bombT) + 's' + (SND.defP > 0 ? ' · DEFUSING' : ''); }
  else { const m = Math.floor(Math.max(0, SND.roundT) / 60), sec = Math.floor(Math.max(0, SND.roundT) % 60); $('sndTxt').textContent = 'ROUND ' + SND.round + ' · ' + (att === P.team ? 'ATTACK' : 'DEFEND') + ' · ' + m + ':' + String(sec).padStart(2, '0') + (SND.plantP > 0 ? ' · PLANTING' : '') + (SND.carrier === myPeer ? ' · YOU HAVE THE BOMB' : ''); }
  $('sndBarW').hidden = !prog; $('sndBar').style.width = Math.round(Math.min(1, prog) * 100) + '%';
}
function sndGoal(b) {
  if (SND.planted && SND.bomb) return { x: SND.bomb.x + (Math.random() - 0.5) * 6, z: SND.bomb.z + (Math.random() - 0.5) * 6 };
  const s = SND.sites[(b.id.charCodeAt(1) + SND.round) % SND.sites.length];
  if (b.id === SND.carrier) return { x: s.x, z: s.z };
  return { x: s.x + (Math.random() - 0.5) * 10, z: s.z + (Math.random() - 0.5) * 10 };
}
function sndEnd(w, why) {
  if (SND.over) return; SND.over = 4; T.sc[w]++; updHud();
  banner(TEAM_NAME[w] + ' WIN THE ROUND', why, 3); if (w === P.team) { addXP(60); addCoins(10); }
  if (T.sc[w] >= SCORE_LIMIT) { T.win = w; T.winT = 5; }
}
function stepSnd(dt) {
  SND.group.visible = snd; const hudEl = $('sndHud'); hudEl.hidden = !(snd && state === 'play');
  if (!snd || T.win) { if (!snd) sndBombMesh.visible = false; return; }
  if (objClient()) { sndClientHud(); return; }
  if (SND.over) { SND.over -= dt; if (SND.over <= 0) { SND.over = 0; SND.attack = other(SND.attack); sndRound(false); } return; }
  const att = SND.attack, def = other(att);
  for (const t of ['b', 'r']) if (sndAlive(t) > 0) SND.seen[t] = true; // a team only counts as wiped out after it has been on the field
  const gone = t => SND.seen[t] && sndAlive(t) === 0;
  let prog = 0, label = '';
  if (!SND.planted) {
    SND.roundT -= dt;
    if (gone(att)) return sndEnd(def, 'Attackers eliminated');
    if (gone(def)) return sndEnd(att, 'Defenders eliminated');
    if (SND.roundT <= 0) return sndEnd(def, 'Time ran out');
    // planting
    let planter = null;
    { const units = fieldUnits(), c = units.find(u => u.id === SND.carrier);
      if (!c) { const nb = units.find(u => u.team === att); SND.carrier = nb ? nb.id : null; }
      else for (const st of SND.sites) if (Math.hypot(c.x - st.x, c.z - st.z) < (String(c.id).match(/^[br][0-9]$/) ? 3 : 4)) planter = { x: c.x, z: c.z, me: !!c.me, human: !String(c.id).match(/^[br][0-9]$/) }; }
    if (planter) { SND.plantP += dt / (planter.human ? 3 : 4); prog = SND.plantP; label = planter.me ? 'PLANTING…' : att === P.team ? 'TEAMMATE PLANTING' : 'ENEMY PLANTING'; } else SND.plantP = Math.max(0, SND.plantP - dt);
    if (SND.plantP >= 1) { SND.planted = true; SND.bombT = 40; SND.bomb = { x: planter.x, z: planter.z }; sndBombMesh.position.set(planter.x, 0, planter.z); sndBombMesh.visible = true; banner('BOMB PLANTED', att === P.team ? 'Defend it for 40 seconds' : 'Defuse it!', 2.5); try { tone(1200, 0.2, 'square', 0.1); } catch (e) {} if (planter.me) { addXP(80); addCoins(10); } T.bots.forEach(b => { b.wp = null; }); }
    const m = Math.floor(Math.max(0, SND.roundT) / 60), sec = Math.floor(Math.max(0, SND.roundT) % 60);
    $('sndTxt').textContent = 'ROUND ' + SND.round + ' · ' + (att === P.team ? 'ATTACK' : 'DEFEND') + ' · ' + m + ':' + String(sec).padStart(2, '0') + (label ? ' · ' + label : '');
  } else {
    SND.bombT -= dt; sndBombMesh.userData.led.visible = (SND.bombT % (SND.bombT < 10 ? 0.3 : 1)) < 0.15;
    if (SND.bombT <= 0) { explosionFX(SND.bomb.x, 0, SND.bomb.z, 3); sndBombMesh.visible = false; if (P.alive && Math.hypot(P.pos.x - SND.bomb.x, P.pos.z - SND.bomb.z) < 10) takeDamage(200, null); return sndEnd(att, 'The bomb detonated'); }
    if (gone(def)) return sndEnd(att, 'Defenders eliminated');
    let defuser = null;
    for (const u of fieldUnits()) if (u.team === def && Math.hypot(u.x - SND.bomb.x, u.z - SND.bomb.z) < 2.2) { defuser = u.me ? 'me' : u; break; }
    if (defuser) { SND.defP += dt / (defuser === 'me' || !String(defuser.id).match(/^[br][0-9]$/) ? 5 : 7); prog = SND.defP; label = defuser === 'me' ? 'DEFUSING…' : 'ENEMY DEFUSING'; } else SND.defP = 0;
    if (SND.defP >= 1) { sndBombMesh.visible = false; if (defuser === 'me') { addXP(120); addCoins(15); } return sndEnd(def, 'Bomb defused'); }
    $('sndTxt').textContent = 'BOMB · ' + Math.ceil(SND.bombT) + 's' + (label ? ' · ' + label : '');
  }
  $('sndBarW').hidden = !prog; $('sndBar').style.width = Math.round(Math.min(1, prog) * 100) + '%';
}
function startSnd() {
  ensureAudio(); clearSiege(); leaveBattle(); lockPointer();
  duel = false; mode = 'tdm'; gg = false; hpt = false; kcf = false; dom = false; snd = true; zmb = false; zDouble = 0; POWS.forEach(p => scene.remove(p.m)); POWS.length = 0; SCORE_LIMIT = 4; P.team = 'b'; ranked = false;
  equip(loadout); buildMap(selMap); newMatchLocal();
  state = 'play'; hideMenu(); updHud();
}
/* ---------- Kill Confirmed (solo 5v5 with bots) ---------- */
const KCF = { tags: [], seq: 0 };
const kcfGeo = new THREE.BoxGeometry(0.22, 0.32, 0.03), kcfMats = { b: new THREE.MeshStandardMaterial({ color: 0x6aa8ff, emissive: 0x2a5aa8, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 }), r: new THREE.MeshStandardMaterial({ color: 0xff7a5a, emissive: 0xa83a22, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 }) };
function kcfTag(x, z, team) {
  const g = new THREE.Group(); g.position.set(x, 0.9, z);
  const a = new THREE.Mesh(kcfGeo, kcfMats[team]); a.rotation.z = 0.15; g.add(a); const b = new THREE.Mesh(kcfGeo, kcfMats[team]); b.position.set(0.06, -0.04, 0.03); b.rotation.z = -0.2; g.add(b);
  scene.add(g); KCF.tags.push({ g, x, z, team, life: 30, id: ++KCF.seq });
}
function kcfApply(list) { // clients mirror the host's dog tags
  if (!Array.isArray(list)) return; const ids = new Set(list.map(a => a[0]));
  for (let i = KCF.tags.length - 1; i >= 0; i--) if (!ids.has(KCF.tags[i].id)) { const t = KCF.tags[i]; scene.remove(t.g); KCF.tags.splice(i, 1); const d = Math.hypot(P.pos.x - t.x, P.pos.z - t.z); if (P.alive && d < 2) { if (t.team !== P.team) { banner('KILL CONFIRMED', '+1 for your team', 1.4); addXP(40); addCoins(5); } else { banner('KILL DENIED', 'You saved a teammate’s tag', 1.4); addXP(30); } } }
  for (const a of list) if (!KCF.tags.some(t => t.id === a[0])) { kcfTag(+a[1], +a[2], a[3] === 'r' ? 'r' : 'b'); KCF.tags[KCF.tags.length - 1].id = a[0]; }
}
function kcfClear() { KCF.tags.forEach(t => scene.remove(t.g)); KCF.tags.length = 0; }
function kcfGoal(b) { let best = null, bd = 28; for (const t of KCF.tags) { const d = Math.hypot(t.x - b.x, t.z - b.z); if (d < bd) { bd = d; best = t; } } return best ? { x: best.x, z: best.z } : randomOpenPoint(); }
function stepKcf(dt) {
  if (!kcf) { if (KCF.tags.length) kcfClear(); return; } if (T.win) return;
  if (objClient()) { KCF.tags.forEach((t, i) => { t.g.rotation.y += dt * 2.5; t.g.position.y = 0.9 + Math.sin(performance.now() / 300 + i) * 0.08; }); return; }
  for (let i = KCF.tags.length - 1; i >= 0; i--) {
    const t = KCF.tags[i]; t.life -= dt; t.g.rotation.y += dt * 2.5; t.g.position.y = 0.9 + Math.sin(performance.now() / 300 + i) * 0.08;
    let who = null, me = false;
    for (const u of fieldUnits()) if (Math.hypot(u.x - t.x, u.z - t.z) < (u.me ? 1.4 : 1.25)) { who = u.team; me = !!u.me; break; }
    if (who || t.life <= 0) {
      scene.remove(t.g); KCF.tags.splice(i, 1);
      if (who && who !== t.team) { T.sc[who]++; if (me) { banner('KILL CONFIRMED', '+1 for your team', 1.4); addXP(40); addCoins(5); try { tone(990, 0.08, 'triangle', 0.12); } catch (e) {} } }
      else if (who && me) { banner('KILL DENIED', 'You saved a teammate’s tag', 1.4); addXP(30); try { tone(660, 0.08, 'triangle', 0.12); } catch (e) {} }
      updHud(); for (const tm of ['b', 'r']) if (T.sc[tm] >= SCORE_LIMIT && !T.win) { T.win = tm; T.winT = 5; }
    }
  }
}
function startKcf() {
  ensureAudio(); clearSiege(); leaveBattle(); lockPointer();
  duel = false; mode = 'tdm'; gg = false; dom = false; snd = false; kcf = true; zmb = false; zDouble = 0; POWS.forEach(p => scene.remove(p.m)); POWS.length = 0; SCORE_LIMIT = 50; P.team = 'b'; ranked = false;
  equip(loadout); buildMap(selMap); newMatchLocal();
  state = 'play'; hideMenu(); updHud();
  banner('KILL CONFIRMED · ' + MAPS[curMap].name.toUpperCase(), 'Grab enemy dog tags to score, your team’s tags to deny. First to ' + SCORE_LIMIT + '.', 4);
}
/* ---------- Hardpoint (solo 5v5 with bots) ---------- */
const HPT = { spots: [], i: 0, t: 60, tick: 0, spot: null, ring: null, beam: null };
function hptSetup() {
  if (HPT.ring) { scene.remove(HPT.ring); scene.remove(HPT.beam); }
  HPT.spots = []; const cand = [[0, 0], [-HALF * 0.45, HALF * 0.15], [HALF * 0.45, -HALF * 0.15], [HALF * 0.2, HALF * 0.35], [-HALF * 0.2, -HALF * 0.35]];
  for (const [x0, z0] of cand) { let x = x0, z = z0; for (let k = 0; k < 60 && insideSolid({ x, z }, 5); k++) { x = x0 + (Math.random() - 0.5) * 16; z = z0 + (Math.random() - 0.5) * 16; } HPT.spots.push({ x, z }); }
  HPT.ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.2, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); HPT.ring.rotation.x = -Math.PI / 2;
  HPT.beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 8, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(HPT.ring, HPT.beam); HPT.i = 0; HPT.t = 60; HPT.tick = 0; hptMove(0);
}
function hptApply(a) { // clients mirror the host's hill
  if (!Array.isArray(a) || !HPT.ring) return; if (Array.isArray(a[2])) HPT.spots = a[2].map(p => ({ x: +p[0], z: +p[1] }));
  const i = +a[0] || 0; if (i !== HPT.i || !HPT.spot || Math.abs(HPT.spot.x - HPT.spots[i % HPT.spots.length].x) > 0.5) { const moved = i !== HPT.i; HPT.i = i; hptMove(i); if (moved) banner('HARDPOINT MOVED', 'Get to the new hill', 1.8); } HPT.t = +a[1] || 0;
}
function hptMove(i) { HPT.spot = HPT.spots[i % HPT.spots.length]; HPT.ring.position.set(HPT.spot.x, 0.05, HPT.spot.z); HPT.beam.position.set(HPT.spot.x, 4, HPT.spot.z); T.bots.forEach(b => { b.wp = null; }); }
function stepHpt(dt) {
  const show = hpt && state === 'play'; $('hptHud').hidden = !show; if (HPT.ring) HPT.ring.visible = HPT.beam.visible = hpt;
  if (!hpt || T.win || !HPT.spot) return;
  if (!objClient()) HPT.t -= dt; if (!objClient() && HPT.t <= 0) { HPT.i++; HPT.t = 60; hptMove(HPT.i); banner('HARDPOINT MOVED', 'Get to the new hill', 1.8); try { tone(500, 0.2, 'square', 0.08); } catch (e) {} }
  const n = { b: 0, r: 0 }; let meIn = false;
  if (P.alive && Math.hypot(P.pos.x - HPT.spot.x, P.pos.z - HPT.spot.z) < 6) { n[P.team]++; meIn = true; }
  for (const u of fieldUnits()) if (!u.me && Math.hypot(u.x - HPT.spot.x, u.z - HPT.spot.z) < 6) n[u.team]++;
  const owner = n.b && !n.r ? 'b' : n.r && !n.b ? 'r' : null, contested = n.b && n.r;
  const col = owner === 'b' ? 0x4a8ae0 : owner === 'r' ? 0xe0543c : contested ? 0xffd24a : 0xffffff; HPT.ring.material.color.setHex(col); HPT.beam.material.color.setHex(col);
  if (!objClient()) HPT.tick += dt; if (HPT.tick >= 1) { HPT.tick = 0; if (owner) { T.sc[owner]++; if (meIn && owner === P.team) addXP(5); updHud(); if (T.sc[owner] >= SCORE_LIMIT) { T.win = owner; T.winT = 5; } } }
  const el = $('hptHud'); el.className = owner || (contested ? 'c' : '');
  $('hptTxt').textContent = 'HARDPOINT · moves in ' + Math.ceil(HPT.t) + 's · ' + (contested ? 'CONTESTED' : owner ? (owner === P.team ? 'YOUR TEAM HOLDS IT' : 'ENEMY HOLDS IT') : 'NOBODY ON IT') + (meIn ? ' · YOU’RE IN' : '');
}
function startHpt() {
  ensureAudio(); clearSiege(); leaveBattle(); lockPointer();
  duel = false; mode = 'tdm'; gg = false; dom = false; snd = false; kcf = false; hpt = true; zmb = false; zDouble = 0; POWS.forEach(p => scene.remove(p.m)); POWS.length = 0; SCORE_LIMIT = 150; P.team = 'b'; ranked = false;
  equip(loadout); buildMap(selMap); newMatchLocal();
  state = 'play'; hideMenu(); updHud();
  banner('HARDPOINT · ' + MAPS[curMap].name.toUpperCase(), 'Hold the hill to score. It moves every minute. First to ' + SCORE_LIMIT + '.', 4);
}
function startDomination() {
  ensureAudio(); clearSiege(); leaveBattle(); lockPointer();
  duel = false; mode = 'tdm'; gg = false; hpt = false; kcf = false; dom = true; snd = false; zmb = false; zDouble = 0; POWS.forEach(p => scene.remove(p.m)); POWS.length = 0; SCORE_LIMIT = 150; P.team = 'b'; ranked = false;
  equip(loadout); buildMap(selMap); newMatchLocal(); domBuild(); DOM.tick = 0;
  state = 'play'; hideMenu(); updHud();
  banner('DOMINATION · ' + MAPS[curMap].name.toUpperCase(), 'Capture A, B and C. Each flag you hold scores. First to ' + SCORE_LIMIT + '.', 4);
}
function leaveBattle() { if (troom) { troom.leave().catch(() => {}); troom = null; } resetTDM(); }
function pause() {  // online match keeps running while the pause panel is open
  if (state !== 'play') return;
  state = 'paused';
  if (mode === 'tdm') {
    const others = T.humans.length - 1;
    $('pauseText').textContent = others > 0 ? 'Paused. The match keeps going for the ' + others + ' other player' + (others > 1 ? 's' : '') + ', so get to cover.' : 'Paused. Delta ' + T.sc.b + ', Viper ' + T.sc.r + '.';
    renderRoster();
  } else { $('pauseText').textContent = 'Paused. Wave ' + wave + ', score ' + score.toLocaleString() + '.'; $('roster').textContent = ''; }
  showMenu('pause');
}
let boardTap = false, boardHold = false;
function boardRows() {
  const rows = [], st = T.st || {}, kd = id => (Array.isArray(st[id]) ? st[id] : [0, 0]);
  for (const h of T.humans) { const id = h.me ? myPeer : h.peer, s = kd(id); rows.push({ id, team: h.me ? P.team : h.pr.tm, name: rankBadge(h.me ? rankIdx() : +h.pr.rk || 0) + ' ' + (h.me ? playerName : nameOf(h.peer)), me: !!h.me, bot: false, k: +s[0] || 0, d: +s[1] || 0 }); }
  for (const e of T.ents.values()) if (e.kind === 'bot') { const s = kd(e.id); rows.push({ id: e.id, team: e.team, name: BOT_NAMES[e.id] || 'Bot', me: false, bot: true, k: +s[0] || 0, d: +s[1] || 0 }); }
  rows.sort((a, b) => b.k - a.k || a.d - b.d || (a.bot - b.bot));
  return rows;
}
function renderBoard() {
  const rows = boardRows();
  for (const team of ['b', 'r']) {
    const col = $(team === 'b' ? 'boardB' : 'boardR'); col.textContent = '';
    const h = document.createElement('div'); h.className = 'bh t-' + team;
    h.innerHTML = '<span></span><span></span>'; h.children[0].textContent = TEAM_NAME[team]; h.children[1].textContent = T.sc[team]; col.appendChild(h);
    const hd = document.createElement('div'); hd.className = 'br hd'; hd.innerHTML = '<span>NAME</span><span>K</span><span>D</span>'; col.appendChild(hd);
    rows.filter(r => r.team === team).forEach(r => {
      const d = document.createElement('div'); d.className = 'br' + (r.me ? ' me' : '');
      d.innerHTML = '<span></span><span></span><span></span>';
      d.children[0].textContent = r.name + (r.me ? ' (you)' : ''); if (r.bot) { const b = document.createElement('span'); b.className = 'bot'; b.textContent = ' BOT'; d.children[0].appendChild(b); }
      d.children[1].textContent = r.k; d.children[2].textContent = r.d; col.appendChild(d);
    });
  }
}
function updBoard(dt) {
  const show = mode === 'tdm' && state === 'play' && (boardTap || boardHold || !!T.win);
  const el = $('board'); if (el.hidden === show) el.hidden = !show;
  hud.root.classList.toggle('board-on', show);
  if (!show) return;
  T.bdT -= dt; if (T.bdT <= 0) { T.bdT = 0.25; renderBoard(); }
}
$('scorebar').addEventListener('click', () => { if (isTouch) return; boardTap = !boardTap; T.bdT = 0; });
function renderRoster() {
  const ul = $('roster'); ul.textContent = '';
  const rows = boardRows();
  for (const team of ['b', 'r']) rows.filter(r => r.team === team).forEach(r => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('small');
    a.className = 't-' + team; a.textContent = r.name + (r.me ? ' (you)' : ''); b.textContent = r.k + ' / ' + r.d + (r.bot ? ' · BOT' : ''); li.append(a, b); ul.appendChild(li);
  });
}
function resume() { state = 'play'; hideMenu(); lockPointer(); clock.getDelta(); }
$('tdmBtn').addEventListener('click', () => { if (!$('tdmBtn').disabled) startTDM(false); });
$('duelBtn').addEventListener('click', () => { if (!$('duelBtn').disabled) startTDM(true); });
$('siegeBtn').addEventListener('click', startSiege);
$('ggBtn').addEventListener('click', () => { if (!$('ggBtn').disabled) startTDM(false, false, 'gg'); });
$('domBtn').addEventListener('click', () => { if (!$('domBtn').disabled) startTDM(false, false, 'dom'); });
$('sndBtn').addEventListener('click', () => { if (!$('sndBtn').disabled) startTDM(false, false, 'snd'); });
$('rangeBtn').addEventListener('click', startRange);
$('phBtn').addEventListener('click', startPropHunt);
$('brBtn').addEventListener('click', () => { if (!$('brBtn').disabled) startTDM(false, false, 'br'); });
$('kcfBtn').addEventListener('click', () => { if (!$('kcfBtn').disabled) startTDM(false, false, 'kcf'); });
$('hcBtn').addEventListener('click', () => { if (!$('hcBtn').disabled) startTDM(false, false, 'hc'); });
$('hpBtn').addEventListener('click', () => { if (!$('hpBtn').disabled) startTDM(false, false, 'hpt'); });
$('rangeGun').addEventListener('click', () => { const ks = Object.keys(WEAPONS).filter(k => weaponOwned(k)); RNG.gunI = (RNG.gunI + 1) % ks.length; equip(ks[RNG.gunI]); P.res = 999; updHud(); $('rangeTxt').textContent = WEAPONS[ks[RNG.gunI]].name; });
$('rankedBtn').addEventListener('click', () => { if (!$('rankedBtn').disabled) startTDM(false, true); });
[0, 1, 2].forEach(i => $('ks' + i).addEventListener('click', () => useKS(KSEL[i])));
$('resumeBtn').addEventListener('click', resume);
$('quitBtn').addEventListener('click', () => { try { phClear(); brClear(); } catch (e) {} br = false; document.body.classList.remove('brmode'); leaveBattle(); clearSiege(); state = 'menu'; buildMap(selMap); showMenu('main'); });
$('againBtn').addEventListener('click', () => zmb ? startZombies() : startSiege());
$('zmbBtn').addEventListener('click', () => startZombies());
$('zBuy').addEventListener('click', () => zBuyGun());
$('menuBtn').addEventListener('click', () => { state = 'menu'; showMenu('main'); });
$('pauseBtn').addEventListener('touchstart', ev => { ev.preventDefault(); ev.stopPropagation(); pause(); }, { passive: false });
$('pauseBtn').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- aiming help ---------- */
let assist = null;
function hostileTargets() {
  const out = [];
  if (mode === 'siege') for (const e of enemies) out.push({ x: e.g.position.x, y: e.aimY != null ? e.aimY : e.g.position.y, z: e.g.position.z, r: e.radius });
  else for (const e of T.ents.values()) if (e.alive && isFoe(e)) out.push({ x: e.rx, y: 1.2 - e.rc * 0.3, z: e.rz, r: 0.4 });
  return out;
}
function computeAssist() {
  assist = null;
  if (!P.alive) return;
  const cp = Math.cos(P.pitch), fx = -Math.sin(P.yaw) * cp, fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * cp;
  let bestA = 1e9;
  for (const t of hostileTargets()) {
    const dx = t.x - camera.position.x, dy = t.y - camera.position.y, dz = t.z - camera.position.z, d = Math.hypot(dx, dy, dz);
    if (d > 60 || d < 0.5) continue;
    const ang = Math.acos(clamp((dx * fx + dy * fy + dz * fz) / d, -1, 1));
    if (ang < 0.1 + 0.25 * aimA() && ang < bestA && !losBlocked(P.pos.x, P.pos.z, t.x, t.z)) { bestA = ang; assist = { d, ang, dx, dy, dz, r: t.r }; }
  }
}

/* ---------- shooting ---------- */
function hitMeshes() {
  if (mode === 'siege') return enemies.map(e => e.g);
  const out = []; for (const e of T.ents.values()) if (e.alive) out.push(e.v.g); return out;
}
function currentSpread() {
  const w = W(), moving = Math.min(1, Math.hypot(P.vx, P.vz) / 5);
  return (hasPerk('steady') ? 1 - 0.3 * (1 - P.adsT) : 1) * (hasAtt(P.w, 'laser') ? 1 - 0.25 * (1 - P.adsT) : 1) * w.spread * (P.crouch ? 0.7 : 1) * (1 - P.adsT * 0.65) + (w.hip || 0) * (1 - P.adsT) + P.bloom + moving * w.move * (1 - P.adsT * 0.5) + (P.jy > 0 ? 0.04 : 0);
}
const muzzle = new THREE.Vector3();
function fire() {
  if (snowb && mode === 'tdm') { throwSnowball(); return; }
  const w = W();
  if (w.rocket) { if (!P.alive || P.reloading > 0 || P.cooldown > 0 || (mode === 'tdm' && T.win)) return; if (P.ammo <= 0) { sfx.empty(); P.cooldown = 0.25; startReload(); return; } P.ammo--; P.cooldown = w.rate; P.kick += 0.08; fireRocket(); updHud(); if (P.ammo <= 0) setTimeout(() => startReload(), 350); return; }
  if (!P.alive || P.reloading > 0 || P.cooldown > 0 || (mode === 'tdm' && T.win)) return;
  if (P.ammo <= 0) { sfx.empty(); P.cooldown = 0.25; startReload(); return; }
  P.ammo--; P.cooldown = w.rate; P.shots++;
  const sup = hasAtt(P.w, 'supp'); flash.visible = !sup; flashLight.intensity = sup ? 0 : 3; P.flashT = 0.045; flash.rotation.z = Math.random() * 3;
  sfx.shot(w.snd, P.w); haptic('fire');
  if (w.snd !== 'snp' && P.w !== 'rev') ejectCasing(w.snd === 'sg' ? 'sg' : w.snd); else if (P.w === 'snp') setTimeout(() => ejectCasing('snp'), 450);
  flash.getWorldPosition(muzzle);
  const n = w.pellets || 1, sp = currentSpread(), tf = Math.tan(camera.fov * Math.PI / 360), targets = solids.concat(hitMeshes(), [ground]);
  const dmgTo = new Map(); let headHit = false;
  for (let i = 0; i < n; i++) {
    const a = sp * Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2;
    ray.setFromCamera({ x: Math.tan(a * Math.cos(th)) / (tf * camera.aspect), y: Math.tan(a * Math.sin(th)) / tf }, camera);
    const hits = ray.intersectObjects(targets, true);
    const end = hits.length ? hits[0].point : ray.ray.origin.clone().addScaledVector(ray.ray.direction, 120);
    if (i < 3) { shotStreak(muzzle, end); if (i === 0) tracer(muzzle, end, 0xfff0c0); }
    if (!hits.length) continue;
    const h = hits[0], ent = h.object.userData.ent, d = h.distance;
    const fall = d <= w.r0 ? 1 : Math.max(w.fall, 1 - (d - w.r0) / (w.r1 - w.r0) * (1 - w.fall));
    if (h.object.userData.rangeT) { const rt = h.object.userData.rangeT; rangeHit(rt, w.dmg * fall * (rt.part === 'head' ? w.head : 1)); spark(h.point, 0xffe0a0, 3); hitMarker(rt.part === 'head' ? 'head' : ''); continue; }
    if (ent && (ent.kind === 'drone' || (ent.kind === 'zombie' && ent.hp > 0) || (mode === 'tdm' && isFoe(ent) && ent.alive))) {
      const part = h.object.userData.part, mul = ent.kind === 'drone' ? 1 : part === 'head' ? w.head : part === 'leg' ? 0.75 : 1;
      if (part === 'head' && ent.kind !== 'drone') headHit = true;
      dmgTo.set(ent, (dmgTo.get(ent) || 0) + w.dmg * fall * mul * (isForged(P.w) ? 2 : 1));
      spark(h.point, ent.kind === 'drone' ? 0xffd27a : 0x8a1c12, i < 3 ? 6 : 2); if (i < 3 && ent.kind !== 'drone') hitPuff(h.point, part === 'head' ? 0xb01a12 : 0x7a1410, part === 'head' ? 1.3 : 1);
    } else { spark(h.point, ent ? 0xcfc3a5 : 0xd9c9a3, i < 3 ? 4 : 1); if (!ent && i < 4) bulletHole(h); if (i < 2) hitPuff(h.point, 0xc8b89a, 0.7); }
  }
  for (const [ent, raw] of dmgTo) {
    const dmg = Math.round(raw);
    if (ent.kind === 'prop') { phHit(ent, dmg); continue; }
    if (ent.kind === 'zombie') { hitZombie(ent, dmg, headHit); continue; }
    if (ent.kind === 'drone') { ent.hp -= dmg; ent.flash = 0.08; if (ent.hp <= 0) killDrone(ent); else { sfx.hit(); hitMarker(''); } continue; }
    ent.v.flashT = 0.06;
    if (hasPerk('tracker')) ent.trackT = 4;
    if (ent.hp - dmg <= 0) salvageDrop(ent.rx, ent.rz, hasPerk('salvager'));
    if (ent.kind === 'bot' && T.isHost) botDamage(ent.id, dmg, myPeer);
    else T.myDm[ent.id] = (T.myDm[ent.id] || 0) + dmg;
    ent.hp -= dmg;
    if (headHit) { sfx.head(); try { tone(2600, 0.05, 'triangle', 0.07); tone(3400, 0.04, 'sine', 0.05, null, 0.03); } catch (e) {} C.heads++; P.lastHead = performance.now(); } else sfx.hit();
    hitMarker(ent.hp <= 0 ? 'kill' : headHit ? 'head' : '');
  }
  // recoil: part stays as climb, part is a kick that recovers
  const rec = w.recoil * (P.crouch ? 0.75 : 1) * (1 - P.adsT * 0.3) * (hasAtt(P.w, 'grip') ? 0.75 : 1);
  P.pitch = clamp(P.pitch + rec * 0.35, -1.4, 1.4); P.kick += rec * 0.65; P.yaw += (Math.random() - 0.5) * rec * 0.6;
  P.bloom = Math.min(0.05, P.bloom + w.recoil * 0.25);
  if (P.ammo === 0) startReload();
  updHud();
}
const RELOAD_MUL = 0.7; // every gun reloads 30% faster than its base time
function startReload() {
  if (snowb && mode === 'tdm') return;
  if (P.reloading > 0 || P.ammo >= magOf(P.w) || !P.alive || !(P.res > 0)) return;
  P.reloading = W().reload * RELOAD_MUL * (hasPerk('fasthands') ? 0.75 : 1); sfx.reload(P.reloading); updHud();
}

/* ---------- input: keyboard & mouse ---------- */
function lockPointer() {
  if (isTouch) return;
  try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
const isTyping = ev => ev.target && (ev.target.tagName === 'INPUT');
window.addEventListener('keydown', ev => {
  if (isTyping(ev)) return;
  input.keys[ev.code] = true;
  if (ev.code === 'Tab') { ev.preventDefault(); boardHold = true; if (T.bdT !== undefined) T.bdT = 0; }
  if (state === 'play') {
    if (ev.code === 'KeyT' && !ev.repeat) openPW();
    if (ev.code === 'KeyR') startReload();
    if (ev.code === 'KeyE') { if (!(br && toggleVehicle())) knifeAttack(); }
    if ((ev.code === 'KeyQ' || ((ev.code === 'Digit1' || ev.code === 'Digit2') && $('qcPanel').hidden && !(mode === 'tdm' && T.win))) && !(ev.code === 'Digit1' && P.w === loadout) && !(ev.code === 'Digit2' && P.w !== loadout)) swapWeapon();
    if (ev.code === 'KeyG') throwNade();
    if (ev.code === 'KeyB' && zmb) zBuyGun();
    if (ev.code === 'KeyI') startInspect();
    if (ev.code === 'KeyX') $('qcPanel').hidden = !$('qcPanel').hidden;
    if (!$('qcPanel').hidden && /^Digit[1-7]$/.test(ev.code)) sendQc(+ev.code.slice(5) - 1);
    if (ev.code === 'KeyZ') useKS(KSEL[0]);
    if (ev.code === 'KeyF') useKS(KSEL[1]);
    if (ev.code === 'KeyV') useKS(KSEL[2]);
    if (/^Digit[0-9]$/.test(ev.code) && mode === 'tdm' && T.win) castVote(Object.keys(MAPS)[(+ev.code.slice(5) || 10) - 1]);
    if (ev.code === 'Space') { input.jump = true; ev.preventDefault(); }
    if (ev.code === 'KeyC' || ev.code === 'ControlLeft'){ if (!(P.sprinting && startSlide())) P.crouch = !P.crouch; }
    if (ev.code === 'Escape' || ev.code === 'KeyP') pause();
  } else if (state === 'paused' && ev.code === 'KeyP') resume();
});
window.addEventListener('keyup', ev => { input.keys[ev.code] = false; if (ev.code === 'KeyT') closePW(true); if (ev.code === 'Tab') boardHold = false; });
let dragLook = false, lastMX = 0, lastMY = 0;
canvas.addEventListener('contextmenu', ev => ev.preventDefault());
window.addEventListener('wheel', ev => { if (state === 'play' && !isTouch && Math.abs(ev.deltaY) > 20) swapWeapon(); }, { passive: true });
canvas.addEventListener('mousedown', ev => {
  if (state !== 'play' || isTouch) return;
  if (!document.pointerLockElement) { lockPointer(); dragLook = true; lastMX = ev.clientX; lastMY = ev.clientY; }
  if (ev.button === 0) input.fire = true;
  if (ev.button === 2) P.ads = S.holdAds ? true : !P.ads;
});
window.addEventListener('mouseup', ev => { if (isTouch) return; if (ev.button === 0) input.fire = false; if (ev.button === 2 && S.holdAds) P.ads = false; dragLook = false; });
window.addEventListener('mousemove', ev => {
  if (state !== 'play' || isTouch) return;
  let dx = 0, dy = 0;
  if (PW.open) { PW.dx += ev.movementX || 0; PW.dy += ev.movementY || 0; pwFromVec(PW.dx / 60, PW.dy / 60); return; }
  if (document.pointerLockElement === canvas) { dx = ev.movementX; dy = ev.movementY; }
  else if (dragLook) { dx = ev.clientX - lastMX; dy = ev.clientY - lastMY; lastMX = ev.clientX; lastMY = ev.clientY; }
  look(dx * 0.0022, dy * 0.0022);
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !isTouch && !dragLook && ($('rematch').hidden && !(duel && T.win))) pause(); });
function look(dx, dy, smooth) {
  const s = S.sens * (assist && aimA() > 0 ? 1 - 0.65 * aimA() : 1) * (1 + P.adsT * (S.adsSens / Math.pow(W().zoom, 0.3) - 1));
  dy *= S.invertY ? -1 : 1;
  if (smooth) { input.ldx += dx * s; input.ldy += dy * s; }
  else { P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.4, 1.4); }
  if (dx || dy) input.looked = 0.25;
}

/* ---------- input: touch ---------- */
const stickEl = $('stick'), knobEl = $('knob'), fireBtn = $('fireBtn'), adsBtn = $('adsBtn'), crouchBtn = $('crouchBtn'), slideBtn = $('slideBtn');
let stickId = null, stickX = 0, stickY = 0, lookId = null, lookX = 0, lookY = 0, fireId = null, fireX = 0, fireY = 0, adsId = null, adsX = 0, adsY = 0;
const STICK_R = 58, TOUCH_LOOK = 0.0048;
function onTouchStart(ev) {
  if (state !== 'play') return;
  for (const t of ev.changedTouches) {
    const el = t.target && t.target.closest ? t.target : document.body;
    { const tb = el.closest('.tbtn'); if (tb) { tb.classList.add('press'); setTimeout(() => tb.classList.remove('press'), 150); haptic(tb.id === 'fireBtn' ? 'fire' : 'tap', true); } }
    if (el.closest('#fireBtn')) { fireId = t.identifier; fireX = t.clientX; fireY = t.clientY; input.fire = true; fireBtn.classList.add('on'); continue; }
    if (el.closest('#reloadBtn')) { startReload(); continue; }
    if (el.closest('#swapBtn')) { swapWeapon(); continue; }
    if (el.closest('#knifeBtn')) { if (!(br && toggleVehicle())) knifeAttack(); continue; }
    if (el.closest('#jumpBtn')) { input.jump = true; continue; }
    if (el.closest('#nadeBtn')) { throwNade(); continue; }
    if (el.closest('#zBuy')) { zBuyGun(); continue; }
    if (el.closest('#pingBtn')) { openPW(); continue; }
    if (el.closest('#micBtn')) { micToggle(); continue; }
    if (el.closest('#inspBtn')) { startInspect(); continue; }
    if (el.closest('#qcBtn')) { $('qcPanel').hidden = !$('qcPanel').hidden; continue; }
    { const qb = el.closest('[data-qc]'); if (qb) { sendQc(+qb.dataset.qc); continue; } }
    { const kb = el.closest('[data-slot]'); if (kb) { useKS(KSEL[+kb.dataset.slot]); continue; } }
    if (el.closest('#adsBtn')) { adsId = t.identifier; adsX = t.clientX; adsY = t.clientY; P.ads = !P.ads; adsBtn.classList.toggle('on', P.ads); continue; }
    if (el.closest('#slideBtn')) { startSlide(); continue; }
    if (el.closest('#crouchBtn')) { P.crouch = !P.crouch; continue; }
    if (el.closest('#scorebar')) { boardTap = !boardTap; T.bdT = 0; continue; }
    if (el.closest('#pauseBtn') || el.closest('#vote')) continue;
    const moveSide = S.lefty ? t.clientX > window.innerWidth * 0.55 : t.clientX < window.innerWidth * 0.45;
    if (moveSide && stickId === null) {
      stickId = t.identifier; stickX = t.clientX; stickY = t.clientY;
      stickEl.style.left = stickX + 'px'; stickEl.style.top = stickY + 'px'; stickEl.style.opacity = 1; knobEl.style.transform = '';
    } else if (lookId === null) { lookId = t.identifier; lookX = t.clientX; lookY = t.clientY; }
  }
  ev.preventDefault();
}
function onTouchMove(ev) {
  if (state !== 'play') return;
  for (const t of ev.changedTouches) {
    if (t.identifier === stickId) {
      let dx = t.clientX - stickX, dy = t.clientY - stickY;
      const d = Math.hypot(dx, dy);
      if (d > STICK_R) { dx *= STICK_R / d; dy *= STICK_R / d; }
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      input.mx = dx / STICK_R; input.mz = dy / STICK_R;
    } else if (t.identifier === lookId) { look((t.clientX - lookX) * TOUCH_LOOK, (t.clientY - lookY) * TOUCH_LOOK, true); lookX = t.clientX; lookY = t.clientY; }
    else if (t.identifier === fireId) { look((t.clientX - fireX) * TOUCH_LOOK, (t.clientY - fireY) * TOUCH_LOOK, true); fireX = t.clientX; fireY = t.clientY; }
    else if (t.identifier === adsId) { look((t.clientX - adsX) * TOUCH_LOOK, (t.clientY - adsY) * TOUCH_LOOK, true); adsX = t.clientX; adsY = t.clientY; }
  }
  ev.preventDefault();
}
function onTouchEnd(ev) {
  for (const t of ev.changedTouches) {
    if (t.identifier === stickId) { stickId = null; input.mx = input.mz = 0; stickEl.style.opacity = 0; }
    if (t.identifier === lookId) lookId = null;
    if (t.identifier === fireId) { fireId = null; input.fire = false; fireBtn.classList.remove('on'); }
    if (t.identifier === adsId) adsId = null;
  }
}
[canvas, $('hud')].forEach(el => {
  el.addEventListener('touchstart', onTouchStart, { passive: false });
  el.addEventListener('touchmove', onTouchMove, { passive: false });
  el.addEventListener('touchend', onTouchEnd);
  el.addEventListener('touchcancel', onTouchEnd);
});
document.addEventListener('gesturestart', ev => ev.preventDefault());

/* ---------- slide & mantle ---------- */
function startSlide(){
  if (!P.alive || !onGround() || P.slideT > 0 || P.slideCd > 0 || P.vault || state !== 'play') return false;
  const hsp = Math.hypot(P.vx, P.vz); if (hsp < 3.4) return false;
  const k = 10.5 / hsp; P.vx *= k; P.vz *= k;
  P.slideT = 0.75; P.slideCd = 1.1; P.ads = false; if (TUT.on) TUT.slid = 1;
  sfx.slide();
  return true;
}
function wallBeside(sd) { // a tall wall right next to you on the left (-1) or right (1)
  const rx = Math.cos(P.yaw) * sd, rz = -Math.sin(P.yaw) * sd, px = P.pos.x + rx * 0.75, pz = P.pos.z + rz * 0.75;
  for (const b of boxes) if (b.h >= 2.4 && px > b.minX && px < b.maxX && pz > b.minZ && pz < b.maxZ) return b; return null;
}
function tryVault(){
  if (!P.alive || !onGround() || P.vault) return false;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const probe = { x: P.pos.x + fx * 0.75, z: P.pos.z + fz * 0.75 };
  let box = null;
  for (const b of boxes){ if (b.h > 1.8 || b.h < 0.5 || b.h <= P.jy + 0.05) continue; if (probe.x > b.minX - 0.1 && probe.x < b.maxX + 0.1 && probe.z > b.minZ - 0.1 && probe.z < b.maxZ + 0.1){ box = b; break; } }
  if (!box) return false;
  { // mantle up: if there's room to stand on top, climb onto it
    const inside = (x, z, m) => x > box.minX + m && x < box.maxX - m && z > box.minZ + m && z < box.maxZ - m;
    let dIn = -1; for (let d = 0.3; d < 2.2; d += 0.05) if (inside(P.pos.x + fx * d, P.pos.z + fz * d, 0)) { dIn = d; break; }
    if (dIn > 0 && box.h <= 1.6) { const lx = P.pos.x + fx * (dIn + 0.45), lz = P.pos.z + fz * (dIn + 0.45);
      if (inside(lx, lz, 0.15) && !boxes.some(o => o !== box && o.h > box.h + 0.3 && lx > o.minX - 0.4 && lx < o.maxX + 0.4 && lz > o.minZ - 0.4 && lz < o.maxZ + 0.4)) {
        P.vault = { up: true, t: 0, dur: 0.36, sx: P.pos.x, sz: P.pos.z, ex: lx, ez: lz, sh: P.jy, eh: box.h };
        P.crouch = false; P.ads = false; P.slideT = 0; P.vx = P.vz = 0; sfx.vault(); return true; } }
  }
  let clearPt = null;
  for (let d = 0.9; d < 3.4; d += 0.2){ const px = P.pos.x + fx * d, pz = P.pos.z + fz * d; if (!(px > box.minX - 0.1 && px < box.maxX + 0.1 && pz > box.minZ - 0.1 && pz < box.maxZ + 0.1)){ clearPt = { x: P.pos.x + fx * (d + 0.4), z: P.pos.z + fz * (d + 0.4) }; break; } }
  if (!clearPt || insideSolid(clearPt, 0.3)) return false;
  P.vault = { t: 0, dur: 0.42, sx: P.pos.x, sz: P.pos.z, ex: clearPt.x, ez: clearPt.z, sh: P.jy, peak: box.h - P.jy + 0.35 };
  P.crouch = false; P.ads = false; P.slideT = 0; P.vx = P.vz = 0; sfx.vault();
  return true;
}

/* ---------- game controllers (PlayStation / Xbox / Backbone / MFi) ---------- */
const GP = { prev: [], mx: 0, mz: 0, fire: false, ads: false, sprint: false, on: false };
window.addEventListener('gamepadconnected', e => { GP.on = true; banner('🎮 CONTROLLER CONNECTED', String(e.gamepad.id || '').replace(/\(.*\)/, '').slice(0, 40) || 'Ready to play', 2.5); });
window.addEventListener('gamepaddisconnected', () => { GP.on = false; GP.mx = GP.mz = 0; if (GP.fire) input.fire = false; GP.fire = false; });
function pollPad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const p of pads) if (p && p.connected) { g = p; break; }
  if (!g) return; GP.on = true;
  const dz = v => Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85, ax = i => dz(g.axes[i] || 0), btn = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.35));
  const down = i => btn(i) && !GP.prev[i];
  if (!$('menu').hidden && state !== 'play') { padMenu(g, btn, down, ax); for (let i = 0; i < g.buttons.length; i++) GP.prev[i] = btn(i); return; }
  // start: pause / resume (works in menus too)
  if (down(9)) { if (state === 'play') { const pb = $('pauseBtn'); if (pb) pb.click(); else pause(); } else if (state === 'paused') resume(); }
  if (state === 'play' && P.alive) {
    GP.mx = ax(0); GP.mz = ax(1);
    const rx = ax(2), ry = ax(3), sens = (S.sens || 1.2) * (P.ads ? (S.adsSens || 0.8) : 1) * 2.6;
    P.yaw -= rx * Math.abs(rx) * sens * dt; P.pitch = clamp(P.pitch - ry * Math.abs(ry) * sens * dt * (S.invertY ? -1 : 1), -1.4, 1.4);
    const f = btn(7); if (f !== GP.fire) { GP.fire = f; input.fire = f; }
    const a = btn(6); if (a !== GP.ads) { GP.ads = a; P.ads = a; }
    if (down(0)) input.jump = true;
    if (down(1)) { if (!(P.sprinting && startSlide())) P.crouch = !P.crouch; }
    if (down(2)) startReload();
    if (down(3)) swapWeapon();
    if (down(4)) try { throwNade(); } catch (e) {}
    if (down(10)) GP.sprint = !GP.sprint;
    if (down(11)) { if (!(br && toggleVehicle())) knifeAttack(); }
    if (down(12)) sendQc(0); if (down(15)) sendQc(2); if (down(13)) openPW(); if (PW.open && !btn(13) && GP.prev[13]) closePW(true); if (PW.open) pwFromVec(ax(2), ax(3)); if (down(14)) sendQc(4);
    if (down(5)) { try { const k = document.querySelector('.tbtn.ks:not([hidden])'); if (k) k.click(); } catch (e) {} }
  } else { GP.mx = GP.mz = 0; if (GP.fire) { GP.fire = false; input.fire = false; } }
  if (Math.hypot(GP.mx, GP.mz) < 0.3) GP.sprint = false;
  for (let i = 0; i < g.buttons.length; i++) GP.prev[i] = btn(i);
}
// controller menu navigation: D-pad / left stick move a highlight, A presses, B goes back, LB/RB switch tabs
const PM = { el: null, rep: 0 };
function padTargets() { const open = $('msel') && !$('msel').hidden; return [...document.querySelectorAll(open ? '#msel button, #msel .maps > *' : '#menu button, #menu [data-tab], #menu input, #menu select, #menu a.btn')].filter(e => { if (e.disabled) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && e.offsetParent !== null; }); }
function padFocus(el) { if (PM.el) PM.el.classList.remove('padfocus'); PM.el = el; if (!el) return; el.classList.add('padfocus'); try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
function padMove(dx, dy) {
  const list = padTargets(); if (!list.length) return; if (!PM.el || !list.includes(PM.el)) { padFocus(list[0]); return; }
  const a = PM.el.getBoundingClientRect(), ax0 = a.left + a.width / 2, ay0 = a.top + a.height / 2; let best = null, bs = 1e9;
  for (const e of list) { if (e === PM.el) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - ax0, y = r.top + r.height / 2 - ay0, along = x * dx + y * dy; if (along <= 4) continue; const side = Math.abs(x * dy - y * dx), sc = along + side * 2.2; if (sc < bs) { bs = sc; best = e; } }
  if (best) padFocus(best);
}
function padMenu(g, btn, down, ax) {
  PM.rep -= 1 / 60; const sx = ax(0), sy = ax(1);
  const dir = down(12) || (sy < -0.6 && PM.rep <= 0) ? [0, -1] : down(13) || (sy > 0.6 && PM.rep <= 0) ? [0, 1] : down(14) || (sx < -0.6 && PM.rep <= 0) ? [-1, 0] : down(15) || (sx > 0.6 && PM.rep <= 0) ? [1, 0] : null;
  if (dir) { padMove(dir[0], dir[1]); PM.rep = 0.22; }
  if (down(0) && PM.el) { if (PM.el.tagName === 'INPUT' && PM.el.type !== 'range') PM.el.focus(); else PM.el.click(); }
  if (PM.el && PM.el.type === 'range' && (down(14) || down(15))) { const st = +PM.el.step || 0.05; PM.el.value = +PM.el.value + (down(15) ? st : -st); PM.el.dispatchEvent(new Event('input', { bubbles: true })); PM.el.dispatchEvent(new Event('change', { bubbles: true })); }
  if (down(4) || down(5)) { const tabs = [...document.querySelectorAll('[data-tab]')], cur = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'), nx = tabs[(cur + (down(5) ? 1 : tabs.length - 1)) % tabs.length]; if (nx) { nx.click(); padFocus(nx); } }
  if (down(1) && $('msel') && !$('msel').hidden) { closeModeSel(); return; }
  if (down(1)) { if (state === 'paused') resume(); else { const pt = document.querySelector('[data-tab=play]'); if (pt) { pt.click(); padFocus(pt); } } }
  if (down(9) && state === 'paused') resume();
}
/* ---------- player step ---------- */
function stepPlayer(dt) {
  try { pollPad(dt); } catch (e) {}
  const kL = Math.min(1, dt * 40), ax = input.ldx * kL, ay = input.ldy * kL;
  input.ldx -= ax; input.ldy -= ay; P.yaw -= ax; P.pitch = clamp(P.pitch - ay, -1.4, 1.4);
  let mx = input.mx + GP.mx, mz = input.mz + GP.mz;
  const k = input.keys;
  if (k.KeyW || k.ArrowUp) mz -= 1;
  if (k.KeyS || k.ArrowDown) mz += 1;
  if (k.KeyA || k.ArrowLeft) mx -= 1;
  if (k.KeyD || k.ArrowRight) mx += 1;
  let len = Math.hypot(mx, mz);
  const wantSprint = (k.ShiftLeft || k.ShiftRight || GP.sprint || (stickId !== null && len > 0.95 && mz < -0.6)) && mz < 0 && !P.crouch && !P.ads;
  const sprint = wantSprint && P.stamina > 0;
  if (sprint) { P.stamina = Math.max(0, P.stamina - (hasPerk('fleetfoot') ? 13 : 20) * dt); P.stWait = 0.9; } else { P.stWait -= dt; if (P.stWait <= 0) P.stamina = Math.min(100, P.stamina + 16 * dt); }
  if (sprint && P.ads) P.ads = false;
  if (len > 1) { mx /= len; mz /= len; len = 1; }
  const mob = (W().mob || 1) * (hasPerk('fleetfoot') ? 1.08 : 1), speed = (P.downed ? 0.6 : sprint ? 8.2 : P.crouch ? 2.7 : 5.2 * (P.ads ? 0.65 : 1)) * mob, sin = Math.sin(P.yaw), cos = Math.cos(P.yaw);
  const tvx = P.alive ? (mx * cos + mz * sin) * speed : 0, tvz = P.alive ? (-mx * sin + mz * cos) * speed : 0;
  const acc = Math.min(1, dt * (len > 0.05 ? 10 : 13) * (onGround() ? 1 : 0.3));
  P.sprinting = sprint;
  if (P.slideT > 0 || P.vault) { P.vx += (tvx - P.vx) * dt * 0.9; P.vz += (tvz - P.vz) * dt * 0.9; }
  else { P.vx += (tvx - P.vx) * acc; P.vz += (tvz - P.vz) * acc; }
  if (P.slideT > 0){ P.slideT -= dt; const sp0 = Math.hypot(P.vx, P.vz) || 1, ns = Math.max(2.6, sp0 - dt * 9); P.vx = P.vx * ns / sp0; P.vz = P.vz * ns / sp0; if (ns <= 2.7) P.slideT = 0; }
  P.slideCd = Math.max(0, P.slideCd - dt);
  if (P.alive) {
    if (P.vault){
      P.vault.t += dt; const u = Math.min(1, P.vault.t / P.vault.dur);
      P.pos.x = THREE.MathUtils.lerp(P.vault.sx, P.vault.ex, u); P.pos.z = THREE.MathUtils.lerp(P.vault.sz, P.vault.ez, u);
      if (P.vault.up) { const e = 1 - (1 - u) * (1 - u); P.jy = P.vault.sh + (P.vault.eh - P.vault.sh) * e + Math.sin(u * Math.PI) * 0.25; }
      else P.jy = P.vault.sh + Math.sin(u * Math.PI) * P.vault.peak;
      if (u >= 1){ P.jy = P.vault.up ? P.vault.eh : floorAt(P.pos.x, P.pos.z, P.vault.sh + 0.1); P.jvy = 0; P.vault = null; sfx.land(); }
    } else {
      const ox = P.pos.x, oz = P.pos.z;
      P.pos.x += P.vx * dt; P.pos.z += P.vz * dt;
      collide(P.pos, 0.45, P.jy);
      const idt = 1 / Math.max(dt, 1e-4); P.vx = (P.pos.x - ox) * idt; P.vz = (P.pos.z - oz) * idt;
      const fl = floorAt(P.pos.x, P.pos.z, P.jy);
      // v145 movement: wall-run along tall walls in the air, slide-jumps keep your speed
      if (P.wr) { P.wr.t -= dt; const wb = wallBeside(P.wr.side); if (!wb || P.wr.t <= 0 || P.jy <= fl + 0.05) { P.wr = null; P.wrCd = 0.5; } else { const hs = Math.hypot(P.vx, P.vz) || 1, k = Math.max(hs, 7.4) / hs; P.vx *= k; P.vz *= k; P.jvy = Math.max(P.jvy, 0.4 - (1.3 - P.wr.t) * 1.6); } }
      P.wrCd = Math.max(0, (P.wrCd || 0) - dt);
      if (!P.wr && P.wrCd <= 0 && P.jy > fl + 0.35 && Math.hypot(P.vx, P.vz) > 5 && mz < 0) for (const sd of [-1, 1]) if (wallBeside(sd)) { P.wr = { side: sd, t: 1.3 }; P.jvy = Math.max(P.jvy, 1.2); try { noise(0.12, 0.08, 1800); } catch (e) {} break; }
      if (input.jump && P.wr) { const sd = P.wr.side; P.wr = null; P.wrCd = 0.35; P.jvy = 5.4; P.vx += -sd * Math.cos(P.yaw) * 4.2; P.vz += sd * Math.sin(P.yaw) * 4.2; sfx.jump(); input.jump = false; }
      if (input.jump){ if (!tryVault()){ const sj = P.slideT > 0; if (sj) P.slideT = 0; if (P.jy <= fl + 0.02 && P.jvy <= 0 && P.stamina > 10){ P.jvy = sj ? 5.6 : 5; if (sj) { P.vx *= 1.15; P.vz *= 1.15; } P.stamina -= 10; sfx.jump(); } } }
      if (P.jy > fl + 0.001 || P.jvy > 0){ P.jvy -= 15 * dt; P.jy += P.jvy * dt; if (P.jy <= fl){ P.jy = fl; P.jvy = 0; sfx.land(); P.bob += 0.6; } }
      else P.jy = fl;
    }
  }
  input.jump = false;
  const hsp = Math.hypot(P.vx, P.vz), moveAmt = Math.min(1, hsp / 5.2), motion = S.motion ? 1 : 0;
  if (onGround() && P.alive) { const prev = P.bob; P.bob += hsp * dt * 1.6; if (hsp > 1 && !P.crouch && Math.floor(prev / Math.PI) !== Math.floor(P.bob / Math.PI)) sfx.step(); }
  P.crouchT += ((P.crouch || P.slideT > 0 ? 1 : 0) - P.crouchT) * Math.min(1, dt * 10);
  P.adsT += ((P.ads && P.alive && P.reloading <= 0 ? 1 : 0) - P.adsT) * Math.min(1, dt * (hasPerk('quickdraw') ? 17 : 12));
  computeAssist();
  input.looked = Math.max(0, input.looked - dt);
  if (assist && aimA() > 0) {
    const wantYaw = Math.atan2(-assist.dx, -assist.dz), wantPitch = Math.atan2(assist.dy, Math.hypot(assist.dx, assist.dz));
    // magnetism: strong while firing, medium while aiming, gentle otherwise
    const strength = input.fire ? 7 : (P.ads || P.adsT > 0.3) ? 4.5 : (len > 0.05 || input.looked > 0) ? 3 : 1.6;
    const rate = Math.min(1, dt * strength * aimA() * 1.65);
    P.yaw += angDiff(P.yaw, wantYaw) * rate; P.pitch += (wantPitch - P.pitch) * rate * 0.85;
  }
  const onTarget = !!assist && assist.ang < Math.atan2(assist.r * 1.1, assist.d);
  hud.cross.classList.toggle('lock', onTarget);
  const spr = currentSpread(), gap = 3 + Math.tan(spr) / Math.tan(camera.fov * Math.PI / 360) * appH() / 2;
  hud.cross.style.setProperty('--gap', gap.toFixed(1) + 'px');
  const optic = W().optic;
  hud.cross.style.opacity = (1 - P.adsT * (optic !== 'irons' ? 1 : 0.6)).toFixed(2);
  const scoped = drawScope(optic, P.adsT);
  const breath = scoped ? Math.sin(performance.now() / 900) * (optic === 'sniper' ? 0.0013 : 0.0008) : 0;

  const eye = P.downed ? 0.55 : 1.6 - P.crouchT * 0.48;
  // kill cam: while waiting to respawn, watch from just behind the player who got you
  let kc = null;
  if (!P.alive && mode === 'tdm' && P.killer && P.respawn > 0.35) { const ke = T.ents.get(P.killer); if (ke && ke.v && ke.v.g.visible) kc = ke; }
  // Search & Destroy: once the kill cam ends, spectate a living teammate (tap Fire to switch)
  let spec = null;
  if (!P.alive && snd && !kc && !SND.over) {
    const mates = T.bots.filter(b => b.team === P.team && b.alive).map(b => ({ id: b.id, x: b.x, z: b.z, yaw: b.yaw }));
    for (const e of T.ents.values()) if (e.team === P.team && e.alive && !mates.some(m => m.id === e.id)) mates.push({ id: e.id, x: e.rx, z: e.rz, yaw: e.ryaw });
    if (input.fire && !SPEC.fireWas) SPEC.i++; SPEC.fireWas = input.fire;
    if (mates.length) { spec = mates[SPEC.i % mates.length]; P.yaw += angDiff(P.yaw, spec.yaw) * Math.min(1, dt * 6); P.pitch = -0.12; }
  }
  if (kc || spec) hud.cross.style.opacity = 0;
  { const el = $('killcam'); if (el) { el.hidden = !(kc || spec); const t = kc ? 'KILL CAM · ' + nameOf(P.killer).toUpperCase() : spec ? 'SPECTATING · ' + nameOf(spec.id).toUpperCase() + ' · tap Fire to switch' : ''; if (t && $('kcName').textContent !== t) $('kcName').textContent = t; el.classList.toggle('spec', !!spec); } }
  if (P.alive) camera.position.set(P.pos.x, eye + P.jy + Math.sin(P.bob) * 0.03 * moveAmt * motion * (1 - P.adsT * 0.7), P.pos.z);
  else if (kc) { const dx = P.pos.x - kc.rx, dz = P.pos.z - kc.rz, d = Math.hypot(dx, dz) || 1; camera.position.set(kc.rx - dx / d * 1.3 + dz / d * 0.45, 2.0, kc.rz - dz / d * 1.3 - dx / d * 0.45); }
  else if (spec) { const fx = -Math.sin(spec.yaw), fz = -Math.cos(spec.yaw); camera.position.set(spec.x - fx * 2.4 + fz * 0.5, 2.1, spec.z - fz * 2.4 - fx * 0.5); }
  else camera.position.set(P.pos.x, Math.min(4, camera.position.y + dt * 1.5), P.pos.z);
  if (P.shake > 0) { P.shake = Math.max(0, P.shake - dt); camera.position.x += (Math.random() - .5) * P.shake * 0.1 * motion; camera.position.y += (Math.random() - .5) * P.shake * 0.1 * motion; }
  const lateral = P.vx * cos - P.vz * sin;
  P.roll += (-lateral * 0.003 * motion - (P.slideT > 0 ? 0.07 * motion : 0) + (P.wr ? -P.wr.side * 0.2 * (motion || 0.5) : 0) - P.roll) * Math.min(1, dt * 8);
  P.kick = Math.max(0, P.kick - P.kick * Math.min(1, dt * 9));
  P.bloom = Math.max(0, P.bloom - dt * 0.06);
  if (kc) camera.lookAt(P.pos.x, 0.9, P.pos.z);
  else camera.rotation.set(P.alive ? P.pitch + P.kick + breath : -0.6, P.yaw + breath * 0.6, P.alive ? P.roll : 0);
  const wantFov = (baseFov + (sprint && hsp > 6.5 ? 6 : 0) + (P.slideT > 0 ? 9 : 0) + (P.vault ? 6 : 0)) / (1 + P.adsT * (W().zoom - 1));
  if (Math.abs(camera.fov - wantFov) > 0.03) { camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix(); }
  const ks = Math.min(1, dt * 10), dyaw = angDiff(P.lastYaw, P.yaw), dpit = P.pitch - P.lastPitch, idt2 = 1 / Math.max(dt, 1e-3);
  P.lastYaw = P.yaw; P.lastPitch = P.pitch;
  P.sway += (clamp(dyaw * idt2 * 0.012 * motion, -0.05, 0.05) * (1 - P.adsT * 0.8) - P.sway) * ks;
  P.swayY += (clamp(-dpit * idt2 * 0.012 * motion, -0.04, 0.04) * (1 - P.adsT * 0.8) - P.swayY) * ks;
  gun.visible = P.alive && !(optic && optic !== 'irons' && P.adsT > 0.5) && !(snowb && mode === 'tdm') && !((P.knifeT || 0) > 0);
  try { snowHand.visible = snowb && mode === 'tdm' && P.alive && SNOWB.cd <= 0.25; } catch (e) {}
  P.cooldown = Math.max(0, P.cooldown - dt); if (P.swapT > 0) P.swapT = Math.max(0, P.swapT - dt);
  if (P.flashT > 0) { P.flashT -= dt; if (P.flashT <= 0) { flash.visible = false; flashLight.intensity = 0; } }
  if (P.reloading > 0) { P.reloading -= dt; if (P.reloading <= 0) { P.reloading = 0; const take = Math.min(magOf(P.w) - P.ammo, P.res || 0); P.ammo += take; P.res = (P.res || 0) - take; updHud(); } }
  if (input.fire || (S.auto && onTarget)) fire();
  const rT = W().reload, dip = (P.reloading > 0 ? Math.sin((rT - P.reloading) / rT * Math.PI) * 0.22 : 0) + (P.swapT > 0 ? Math.min(1, P.swapT / 0.45 * 1.6) * 0.3 : 0);
  const hb = (1 - P.adsT) * motion, sprintTilt = sprint ? 1 : 0;
  gun.position.set(
    THREE.MathUtils.lerp(GUN_HIP.x, GUN_ADS.x, P.adsT) + Math.cos(P.bob * 0.5) * 0.012 * moveAmt * hb + P.sway,
    THREE.MathUtils.lerp(GUN_HIP.y, GUN_ADS.y, P.adsT) - dip - Math.abs(Math.sin(P.bob)) * 0.012 * moveAmt * hb + P.swayY - P.jvy * 0.003 * motion - sprintTilt * 0.03,
    THREE.MathUtils.lerp(GUN_HIP.z, GUN_ADS.z, P.adsT) + P.kick * 1.6);
  gun.rotation.set(P.kick * 1.2 - dip + P.swayY * 1.5, P.sway * 2 + sprintTilt * 0.5, -P.sway * 1.5 + sprintTilt * 0.25);
  // weapon inspect: turn the gun to show its side and camo, then flip to the other side
  if (P.inspT > 0) {
    if (input.fire || P.ads || P.reloading > 0 || sprint) P.inspT = 0;
    else { P.inspT -= dt; const t = 1 - P.inspT / 3.2, e = Math.sin(Math.min(1, t) * Math.PI), side = t < 0.5 ? 1 : -1, sw = Math.sin(t * Math.PI * 2);
      gun.position.x += -0.12 * e; gun.position.y += 0.05 * e; gun.position.z += 0.08 * e;
      gun.rotation.y += (0.95 * sw) * e; gun.rotation.z += 0.55 * side * e; gun.rotation.x += 0.12 * e; }
  }
  if (isTouch) { adsBtn.classList.toggle('on', P.ads); crouchBtn.classList.toggle('on', P.crouch); slideBtn.classList.toggle('on', P.slideT > 0); }
  hud.st.style.width = P.stamina.toFixed(0) + '%';
}

/* ---------- minimap ---------- */
const radar = $('radar'), rg = radar.getContext('2d');
function drawRadar() {
  const s = radar.width, c = s / 2, R = 32, scale = (c - 6) / R;
  rg.clearRect(0, 0, s, s);
  rg.save(); rg.beginPath(); rg.arc(c, c, c - 2, 0, 7); rg.fillStyle = 'rgba(18,20,15,0.72)'; rg.fill(); rg.clip();
  rg.translate(c, c); rg.scale(scale, scale); rg.rotate(P.yaw); rg.translate(-P.pos.x, -P.pos.z);
  rg.fillStyle = 'rgba(239,232,214,0.28)';
  for (const b of boxes) rg.fillRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
  const dot = (x, z, col, r) => { rg.fillStyle = col; rg.beginPath(); rg.arc(x, z, r / scale, 0, 7); rg.fill(); };
  if (mode === 'siege') enemies.forEach(e => dot(e.g.position.x, e.g.position.z, '#e5533d', 5));
  else for (const e of T.ents.values()) {
    if (!e.alive) continue;
    if (!isFoe(e)) dot(e.rx, e.rz, e.team === 'b' ? '#6aa8e0' : '#e0603f', 5);
    else if (scanT > 0 || e.trackT > 0 || !losBlocked(P.pos.x, P.pos.z, e.rx, e.rz)) dot(e.rx, e.rz, '#e5533d', 5);
  }
  rg.restore();
  if (scanT > 0) { const ph = (performance.now() / 1200) % 1; rg.strokeStyle = 'rgba(229,83,61,' + (0.6 * (1 - ph)).toFixed(2) + ')'; rg.lineWidth = 2; rg.beginPath(); rg.arc(c, c, (c - 2) * ph, 0, 7); rg.stroke(); }
  rg.strokeStyle = 'rgba(' + ACC_RGB + ',0.45)'; rg.lineWidth = 2; rg.beginPath(); rg.arc(c, c, c - 2, 0, 7); rg.stroke();
  rg.fillStyle = '#efe8d6'; rg.beginPath(); rg.moveTo(c, c - 9); rg.lineTo(c - 6, c + 6); rg.lineTo(c + 6, c + 6); rg.fill();
}

/* ---------- effects ---------- */
function fx(dt) {
  updateBullets(dt);
  for (const sp of sparkPool) if (sp.life > 0) { sp.life -= dt; sp.v.y -= 12 * dt; sp.m.position.addScaledVector(sp.v, dt); sp.m.material.opacity = Math.max(0, sp.life * 2); if (sp.life <= 0) sp.m.visible = false; }
  for (const t of tracerPool) if (t.life > 0) { t.life -= dt; t.l.material.opacity = Math.max(0, t.life / 0.06) * 0.8; if (t.life <= 0) t.l.visible = false; }
  if (dmgDirT > 0) { dmgDirT -= dt; dmgDir.style.transform = 'translate(-50%,-50%) rotate(' + (-angDiff(P.yaw, dmgAng)).toFixed(3) + 'rad)'; }
  dmgDir.style.opacity = Math.max(0, Math.min(1, dmgDirT)).toFixed(2);
  hitT = Math.max(0, hitT - dt); hud.hit.style.opacity = hitT > 0 ? 1 : 0;
  hurtT = Math.max(0, hurtT - dt); hud.hurt.style.opacity = hurtT > 0 ? 1 : (P.hp < 30 && P.alive && state === 'play' ? 0.45 : 0);
  bannerT = Math.max(0, bannerT - dt); hud.banner.style.opacity = bannerT > 0.3 ? 1 : 0;
}

/* ---------- main loop ---------- */
const clock = new THREE.Clock();
let musT = 0, sizeT = 0, achT = 0, menuT = 0, radarT = 0, ftAvg = 16, resT = 0, fpsT = 0, fpsN = 0, perfCool = 0, goodN = 0;
const aoTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const img = x.createImageData(64, 64);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const dx = Math.max(0, Math.abs(i - 31.5) - 14) / 18, dy = Math.max(0, Math.abs(j - 31.5) - 14) / 18, d = Math.min(1, Math.hypot(dx, dy)); const a = Math.pow(1 - d, 2.2) * 255; const o = (j * 64 + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = 0; img.data[o + 3] = a; }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); return t; })();
const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const aoGeo = new THREE.PlaneGeometry(1, 1); aoGeo.rotateX(-Math.PI / 2); aoGeo.userData = {};
function rebuildAO() {
  aoDirty = false; if (aoMesh) { mapGroup.remove(aoMesh); aoMesh.dispose && aoMesh.dispose(); aoMesh = null; }
  if (lowQ() || !AO_LIST.length) return;
  const n = AO_LIST.length / 4, im = new THREE.InstancedMesh(aoGeo, aoMat, n), m4 = new THREE.Matrix4();
  for (let k = 0; k < n; k++) { const x = AO_LIST[k * 4], z = AO_LIST[k * 4 + 1], w = AO_LIST[k * 4 + 2], d = AO_LIST[k * 4 + 3]; m4.makeScale(w + 1.1, 1, d + 1.1); m4.setPosition(x, 0.015, z); im.setMatrixAt(k, m4); }
  im.renderOrder = 1; im.userData.sharedGeo = true; im.frustumCulled = false; aoMesh = im; mapGroup.add(im);
}
/* floating dust in the air around the player (cheap points) */
const DUST = (() => { const n = 160, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 24; g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,240,215,1)'); gr.addColorStop(1, 'rgba(255,240,215,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const m = new THREE.PointsMaterial({ size: 0.06, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true });
  const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); return p; })();
function stepDust(dt) {
  const show = state === 'play' && !lowQ() && !zmbAtmo; DUST.visible = show; if (!show) return;
  const a = DUST.geometry.attributes.position, t = performance.now() * 0.0003;
  for (let i = 0; i < a.count; i++) { let x = a.getX(i) + Math.sin(t + i) * dt * 0.15, y = a.getY(i) + Math.cos(t * 1.3 + i) * dt * 0.08, z = a.getZ(i) + dt * 0.12;
    if (x - P.pos.x > 12) x -= 24; if (x - P.pos.x < -12) x += 24; if (z - P.pos.z > 12) z -= 24; if (z - P.pos.z < -12) z += 24; if (y < 0.2) y = 4; if (y > 4.5) y = 0.3; a.setXYZ(i, x, y, z); }
  a.needsUpdate = true;
}
let menuSkip = false;
function loop() {
  requestAnimationFrame(loop);
  if (state === 'menu' && isTouch && (menuSkip = !menuSkip)) return; // v143: menus run at 30 FPS on phones/iPads (cooler, saves battery)
  if (aoDirty) rebuildAO();
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
  try { stepDust(dt); } catch (e) {}
  try { stepDom(dt); } catch (e) {}
  try { stepPings(dt); } catch (e) {}
  try { stepKcf(dt); } catch (e) {}
  try { stepHpt(dt); } catch (e) {}
  if (state !== 'play') try { pollPad(dt); } catch (e) {}
  try { stepSnd(dt); } catch (e) {}
  fpsT += raw; fpsN++;
  if (fpsT > 0.5) { if (S.fps) hud.fps.textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsT = 0; fpsN = 0; }
  if (state === 'play') {
    ftAvg += (Math.min(raw, 0.1) * 1000 - ftAvg) * 0.05; resT += raw;
    // 60 FPS guard: if frames take longer than ~18 ms, lower resolution first, then shadow detail; win them back when there is headroom
    const floor = Math.min(DPR_MAX, S.quality === 'ultra' || S.quality === 'high' ? 1 : S.quality === 'smooth' ? 0.6 : 0.8);
    perfCool -= raw;
    if (!S.uncap && resT > 1) {
      resT = 0;
      if (ftAvg > 18.2) { goodN = 0; perfCool = 8;
        if (dpr > floor + 0.01) { dpr = Math.max(floor, dpr - 0.15); renderer.setPixelRatio(dpr); resize(); }
        else if (perfLvl < 2 && !lowQ()) { perfLvl++; applyShadows(); } }
      else if (ftAvg < 17.3 && perfCool <= 0 && ++goodN >= 3) { goodN = 0;
        if (perfLvl > 0) { perfLvl--; applyShadows(); }
        else if (dpr < DPR_MAX) { dpr = Math.min(DPR_MAX, dpr + 0.1); renderer.setPixelRatio(dpr); resize(); } }
    }
    else if (S.uncap && dpr !== DPR_MAX) { dpr = DPR_MAX; renderer.setPixelRatio(dpr); resize(); }
    stepPlayer(dt); try { stepFinisher(dt); } catch (e) { FIN = null; } try { stepFKC(dt); } catch (e) { FKC = null; } try { stepSpectate(dt); } catch (e) {}
    if (mode === 'siege') { if (zmb) stepZombies(dt); else if (PH.on) stepPH(dt); else stepSiege(dt); } else netTick(dt);
  } else if (state === 'paused' && mode === 'tdm') {
    netTick(dt);
  } else if (state === 'menu') {
    gun.visible = false;
    try { stepMenuOp(dt); } catch (e) {}
    menuT += dt * 0.06;
    camera.position.set(Math.cos(menuT) * 58, 15, Math.sin(menuT) * 58); camera.lookAt(0, 2, 0);
    if (Math.abs(camera.fov - baseFov) > 0.01) { camera.fov = baseFov; camera.updateProjectionMatrix(); }
  }
  if (mode === 'tdm') renderEnts(dt);
  if (state === 'play') { try { stepBR(dt); stepVehicles(dt); } catch (e) {} }
  achT -= raw; if (achT <= 0) { achT = 1; checkAch(); }
  musT -= raw; if (musT <= 0) { musT = 0.5; if (actx && !musicTimer && state !== 'play') startMusic(); updMusic(); }
  // iPad browsers don't always report toolbar size changes, so check the visible size ourselves
  sizeT -= raw; if (sizeT <= 0) { sizeT = 0.5; const vh = appH(), cv = document.getElementById('view').clientHeight; if (vh !== lastAppH || Math.abs(cv - vh) > 2 || window.innerWidth !== lastAppW) resize(); }
  stepBulletFx(dt); stepFX(dt);
  if (state === 'play') { stepNades(dt); stepSalvage(dt); stepMissile(dt); try { stepKS(dt); stepRockets(dt); stepKnife(dt); stepCamoAnim(dt); stepPuffs(dt); } catch (e) {} try { stepSnow(dt); } catch (e) {} if (scanT > 0) scanT = Math.max(0, scanT - dt); updStreak(); }
  if (state === 'play' || (state === 'paused' && mode === 'tdm')) fx(dt);
  radarT -= dt; if (state === 'play' && S.radar && radarT <= 0) { radarT = 0.1; drawRadar(); if (window.scrollY || (document.scrollingElement && document.scrollingElement.scrollTop)) fixViewport(); }
  if (NY) FW.tick(raw, camera);
  renderer.render(scene, camera);
}

/* ---------- boot ---------- */
{ const a = THEME.accent, n = parseInt(a.slice(1), 16), ar = (n >> 16) & 255, ag = (n >> 8) & 255, ab = n & 255, rgb = [ar, ag, ab].join(','), ds = document.documentElement.style;
  ACC_RGB = rgb; const mix = (k, base) => Math.round(base + (k - base) * 0.09); // tint the dark panels with the season colour
  ds.setProperty('--accent', a); ds.setProperty('--accent-rgb', rgb); ds.setProperty('--line', 'rgba(' + rgb + ',0.3)');
  ds.setProperty('--panel', `rgba(${mix(ar, 18)},${mix(ag, 20)},${mix(ab, 15)},0.86)`); ds.setProperty('--panel2', `rgba(${mix(ar, 30)},${mix(ag, 32)},${mix(ab, 24)},0.9)`); ds.setProperty('--bg', `rgb(${mix(ar, 15)},${mix(ag, 17)},${mix(ab, 13)})`);
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.setAttribute('content', `rgb(${mix(ar, 15)},${mix(ag, 17)},${mix(ab, 13)})`);
  $('brandSub').textContent = 'Season ' + SEASON + ' · ' + THEME.name; }
buildMap(selMap);
equip(loadout);
applyCamo('none'); PREV = renderPreviews(); applyCamo();
renderMaps(); renderLoadout(); renderSettings(); renderCareer(); updCoins();
applyQuality(); applySettings();
$('bestScore').textContent = C.bestScore.toLocaleString();
showMenu('main');
loop();
})();
