export const DIFFICULTY_VERSION = 2;

const LEGACY_MODES = {
  story: { name:'Easy', rules:'story', harm:.68, food:.73, power:1.18, recovery:1.14, awareness:.9,
    dash:1.3, dashGuard:.17, rest:.42, levelHeal:18, drop:.39, patrol:0, pursuit:0, foeDamage:1, foeSpeed:1 },
  standard: { name:'Medium', rules:'standard', harm:1.23, food:1.51, power:1, recovery:.9, awareness:1.09,
    dash:1.5, dashGuard:.155, rest:.19, levelHeal:10, drop:.32, patrol:64, pursuit:1, foeDamage:1, foeSpeed:1 },
  hard: { name:'Hard', rules:'hard', harm:1.61, food:1.96, power:1, recovery:.76, awareness:1.25,
    dash:1.71, dashGuard:.135, rest:.065, levelHeal:5, drop:.23, patrol:42, pursuit:2, foeDamage:1, foeSpeed:1 }
};

export const MODES = {
  story: { ...LEGACY_MODES.standard, name:'Easy', description:'The former Medium. Wounds heal slowly and the ascent draws pursuers.' },
  standard: { ...LEGACY_MODES.hard, name:'Medium', description:'Three extra enemies per floor. Scarcer supplies and more pursuers.', extraEnemies:3 },
  hard: { ...LEGACY_MODES.hard, description:'Six extra enemies per floor. Enemies deal double damage and move 25% faster than on Medium.',
    extraEnemies:6, foeDamage:2, foeSpeed:1.25, extraHealingChance:.012 }
};

export function modeFor(id, version) {
  const modes=version>=DIFFICULTY_VERSION?MODES:LEGACY_MODES;
  return Object.hasOwn(modes,id)?modes[id]:modes.standard;
}
