export const difficultyBands = ["Baja", "Media", "Alta"] as const;
export type DifficultyBand = typeof difficultyBands[number];
export type DifficultyLevel = DifficultyBand | "Mixta";
export type DifficultyDistribution = Record<DifficultyBand, number>;
export const difficultyPresets: Record<DifficultyLevel, DifficultyDistribution> = {
  Baja: { Baja: 70, Media: 25, Alta: 5 },
  Media: { Baja: 30, Media: 50, Alta: 20 },
  Alta: { Baja: 10, Media: 30, Alta: 60 },
  Mixta: { Baja: 30, Media: 40, Alta: 30 },
};
export function validDifficultyDistribution(value: unknown): value is DifficultyDistribution {
  if (!value || typeof value !== "object") return false;
  const v = value as DifficultyDistribution;
  return difficultyBands.every(k => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 100)
    && difficultyBands.reduce((sum, k) => sum + v[k], 0) === 100;
}
export function parseDifficulty(level: unknown, distribution?: unknown) {
  if (typeof level !== "string" || !Object.prototype.hasOwnProperty.call(difficultyPresets, level)) return null;
  const profile = level as DifficultyLevel;
  const percentages = distribution === undefined ? difficultyPresets[profile] : distribution;
  if (!validDifficultyDistribution(percentages)) return null;
  return { nivel: profile, porcentajes: { Baja: percentages.Baja, Media: percentages.Media, Alta: percentages.Alta } };
}
// Largest-remainder allocation: integer counts always sum to requested size.
export function difficultyCounts(percentages: DifficultyDistribution, count: number): DifficultyDistribution {
  const n = Math.max(0, Math.floor(count));
  const counts = { Baja: 0, Media: 0, Alta: 0 };
  for (const k of difficultyBands) counts[k] = Math.floor(percentages[k] * n / 100);
  const order = [...difficultyBands].sort((a,b) => (percentages[b]*n % 100) - (percentages[a]*n % 100));
  const left = n - difficultyBands.reduce((sum,k) => sum+counts[k],0);
  for (let i=0;i<left;i++) counts[order[i]]++;
  return counts;
}
export function measuredDifficulty(items: unknown[]): DifficultyDistribution | null {
  const counts = { Baja: 0, Media: 0, Alta: 0 };
  for (const item of items) {
    const band = (item as {dificultad?: unknown} | null)?.dificultad;
    if (!difficultyBands.includes(band as DifficultyBand)) return null;
    counts[band as DifficultyBand]++;
  }
  return counts;
}
export function difficultyMatches(items: unknown[], target: DifficultyDistribution): boolean {
  const counts = measuredDifficulty(items);
  return !!counts && difficultyBands.every(k => counts[k] === target[k]);
}
export function difficultySummary(config: any): string {
  const parsed = parseDifficulty(config?.nivel, config?.porcentajes);
  if (!parsed) return "";
  return parsed.nivel + " · " + difficultyBands.map(k => k + ": " + parsed.porcentajes[k] + "%").join(" · ");
}
export function isWrittenAssessment(instrument: string): boolean {
  return ["Prueba mixta", "Prueba de respuesta abierta", "Prueba objetiva"].includes(instrument);
}
