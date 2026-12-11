// Names must match the BADGE items in the ecosystem inventory exactly
// (the ZIP you upload to Topia). Pictures come from those inventory items.
// Inventory item names have to be unique, so the two Podiums are different names.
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
  timedPodium: "Podium (Timed)",
  timeKeeper: "Time Keeper",
  // One Shot
  openingShot: "Opening Shot",
  survivor: "Survivor",
  sharpshooter: "Sharpshooter",
  luckyStrike: "Lucky Strike",
  nervesOfSteel: "Nerves of Steel",
  oneShotPodium: "Podium (One Shot)",
  ironWill: "Iron Will",
  // Across modes
  allRounder: "All-Rounder",
  tripleThreat: "Triple Threat",
  dailyDevotion: "Daily Devotion",
} as const;

export type BadgeName = (typeof BADGES)[keyof typeof BADGES];
