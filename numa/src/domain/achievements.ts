export interface AchStats {
  sessions: number;
  answers: number;
  streakBest: number;
  /** meilleur taux de réussite (0..100) sur une session d'au moins 10 calculs */
  bestAccuracy: number;
  perfectSessions: number;
  /** meilleur nombre de bonnes réponses par minute (session d'au moins 12 calculs) */
  bestRate: number;
  exercisesTried: number;
  tablesMastered: number;
  tipsMastered: number;
  level: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  target: number;
  value: (s: AchStats) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first', title: 'Premier pas', desc: 'Terminer un premier entraînement', icon: 'flag', target: 1, value: (s) => s.sessions },
  { id: 'calc100', title: 'Centurion', desc: 'Réaliser 100 calculs', icon: 'checkmark-done', target: 100, value: (s) => s.answers },
  { id: 'calc1000', title: 'Millier', desc: 'Réaliser 1 000 calculs', icon: 'infinite', target: 1000, value: (s) => s.answers },
  { id: 'streak3', title: 'Régulier', desc: '3 jours d’entraînement d’affilée', icon: 'flame-outline', target: 3, value: (s) => s.streakBest },
  { id: 'streak7', title: 'Semaine parfaite', desc: '7 jours consécutifs', icon: 'flame', target: 7, value: (s) => s.streakBest },
  { id: 'streak30', title: 'Inarrêtable', desc: '30 jours consécutifs', icon: 'ribbon', target: 30, value: (s) => s.streakBest },
  { id: 'acc90', title: 'Précision', desc: '90 % de réussite sur une session (10 calculs min.)', icon: 'locate', target: 90, value: (s) => s.bestAccuracy },
  { id: 'perfect', title: 'Sans faute', desc: 'Une session parfaite (10 calculs min.)', icon: 'sparkles', target: 1, value: (s) => s.perfectSessions },
  { id: 'speed', title: 'Éclair', desc: '35 bonnes réponses par minute', icon: 'flash', target: 35, value: (s) => s.bestRate },
  { id: 'poly', title: 'Polyvalent', desc: 'Essayer les 11 exercices', icon: 'apps', target: 11, value: (s) => s.exercisesTried },
  { id: 'tablesall', title: 'Maître des tables', desc: 'Maîtriser les 66 calculs des tables', icon: 'school', target: 66, value: (s) => s.tablesMastered },
  { id: 'tips5', title: 'Stratège', desc: 'Maîtriser 5 astuces', icon: 'bulb', target: 5, value: (s) => s.tipsMastered },
  { id: 'tipsall', title: 'Encyclopédie', desc: 'Maîtriser les 30 astuces', icon: 'library', target: 30, value: (s) => s.tipsMastered },
  { id: 'level10', title: 'Niveau 10', desc: 'Atteindre le niveau 10', icon: 'trending-up', target: 10, value: (s) => s.level },
];

export interface AchievementProgress {
  def: AchievementDef;
  current: number;
  done: boolean;
}

export function achievementProgress(def: AchievementDef, s: AchStats): AchievementProgress {
  const raw = def.value(s);
  return { def, current: Math.min(raw, def.target), done: raw >= def.target };
}

export function allProgress(s: AchStats): AchievementProgress[] {
  return ACHIEVEMENTS.map((d) => achievementProgress(d, s));
}
