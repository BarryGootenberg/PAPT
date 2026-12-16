// Profiles that own every cosmetic from the start (Oran, Dec 16 2026): the 7th grader (`main`) gets every profile
// frame, the crown, every badge, every sound pack and every fighter color without earning them. Other children
// (the 9th grader included) still earn them. Gameplay items (2nd-chance shields) are never handed out this way.
export const ALL_UNLOCKED = new Set(['main']);
export const allUnlocked = student => ALL_UNLOCKED.has(String(student || ''));
