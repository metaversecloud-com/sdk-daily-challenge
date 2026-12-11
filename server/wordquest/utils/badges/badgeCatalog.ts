// The badges the award rules (evaluateBadges.ts) can grant, by inventory item name. Names must match the WordQuest
// BADGE items (metadata.game "wordquest") in the ecosystem inventory exactly. Everything shown on the Badges tab
// (display name, description, group, order, picture) comes from those items.
export const BADGES = {
  // Daily word
  firstWin: "First Win",
  hotStreak: "Hot Streak",
  weekWarrior: "Week Warrior",
  monthMaster: "Month Master",
  holeInOne: "Hole in One",
  quickDraw: "Quick Draw",
  closeCall: "Close Call",
  regular: "Regular",
  century: "Century",
  // Timed
  firstTick: "First Tick",
  beatTheClock: "Beat the Clock",
  speedDemon: "Speed Demon",
  photoFinish: "Photo Finish",
  efficient: "Efficient",
  timedPodium: "Timed Podium",
  timeKeeper: "Time Keeper",
  // One Shot
  openingShot: "Opening Shot",
  survivor: "Survivor",
  sharpshooter: "Sharpshooter",
  luckyStrike: "Lucky Strike",
  nervesOfSteel: "Nerves of Steel",
  oneShotPodium: "One Shot Podium",
  ironWill: "Iron Will",
  // Across modes
  allRounder: "All-Rounder",
  tripleThreat: "Triple Threat",
  dailyDevotion: "Daily Devotion",
} as const;

export type BadgeName = (typeof BADGES)[keyof typeof BADGES];
