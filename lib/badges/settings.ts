import {
  Award,
  Flag,
  Flame,
  GraduationCap,
  Layers,
  Mountain,
  Sparkles,
  Swords,
  Users,
  type LucideIcon,
} from "lucide-react";

/*
 * Badges: every rule in one place. Each badge is earned when one fact about
 * the student (worked out on the server, lib/badges/check.ts) reaches
 * `min`. Ids are stored in user_badges: never rename one; add new badges at
 * the end. Safe for the browser.
 */

export type BadgeFact =
  | "lessons_passed"
  | "perfect_scores"
  | "best_streak"
  | "standards_completed"
  | "review_answers"
  | "duel_wins"
  | "team_matches"
  | "reports_fixed";

export type BadgeRule = {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  fact: BadgeFact;
  min: number;
};

export const BADGES: readonly BadgeRule[] = [
  { id: "first_lesson", name: "First lesson passed", description: "Pass your first lesson quiz.", icon: GraduationCap, fact: "lessons_passed", min: 1 },
  { id: "perfect_score", name: "Perfect score", description: "Score 100% on a lesson quiz, practice quiz or standard test.", icon: Sparkles, fact: "perfect_scores", min: 1 },
  { id: "streak_7", name: "7-day streak", description: "Reach your daily goal 7 days in a row.", icon: Flame, fact: "best_streak", min: 7 },
  { id: "streak_30", name: "30-day streak", description: "Reach your daily goal 30 days in a row.", icon: Mountain, fact: "best_streak", min: 30 },
  { id: "standard_completed", name: "Standard completed", description: "Pass a standard test.", icon: Award, fact: "standards_completed", min: 1 },
  { id: "review_100", name: "100 review cards", description: "Answer 100 daily review questions or cards.", icon: Layers, fact: "review_answers", min: 100 },
  { id: "first_duel_win", name: "First duel win", description: "Win a live duel.", icon: Swords, fact: "duel_wins", min: 1 },
  { id: "team_player", name: "Team player", description: "Play 5 team challenges.", icon: Users, fact: "team_matches", min: 5 },
  { id: "helpful_reporter", name: "Helpful reporter", description: "Report a problem that we fix.", icon: Flag, fact: "reports_fixed", min: 1 },
];

export function badgeById(id: string): BadgeRule | undefined {
  return BADGES.find((b) => b.id === id);
}

/** Toast: how long one badge stays on screen. */
export const BADGE_TOAST_MS = 6000;
/** Toast: check at most this often while moving between pages. */
export const BADGE_CHECK_EVERY_MS = 20_000;
/** Toast: wait after a page opens before checking. */
export const BADGE_FIRST_DELAY_MS = 1200;
