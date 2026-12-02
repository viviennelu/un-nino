import { FloodStage } from '../types/simulation';

const MAX_COMPLETION_WATER_PERCENT = 85;

/**
 * Smoothly interpolates water level (0 to ~85% of viewport height) based on
 * elapsed simulation progress and configured flood stages.
 */
export function computeInterpolatedWaterLevel(
  progressPercent: number,
  stages: FloodStage[]
): number {
  const clampedProgress = Math.max(0, Math.min(100, progressPercent));
  if (clampedProgress <= 0) return 0;

  const sorted = [...stages].sort((a, b) => a.thresholdPercent - b.thresholdPercent);
  if (sorted.length === 0) {
    return (clampedProgress / 100) * MAX_COMPLETION_WATER_PERCENT;
  }

  // Build ordered keyframe points (progress%, waterLevel%)
  const points: { t: number; level: number }[] = sorted.map((stage, idx) => {
    const defaultLevel =
      sorted.length === 1
        ? 0
        : Math.round((idx / sorted.length) * MAX_COMPLETION_WATER_PERCENT);
    const level =
      typeof stage.waterLevelPercent === 'number'
        ? Math.max(0, Math.min(92, stage.waterLevelPercent))
        : defaultLevel;
    return { t: Math.max(0, Math.min(100, stage.thresholdPercent)), level };
  });

  if (points[0].t > 0) {
    points.unshift({ t: 0, level: 0 });
  }

  const lastLevel = points[points.length - 1].level;
  const finalPeak = Math.max(lastLevel, Math.min(92, lastLevel + 9));
  if (points[points.length - 1].t < 100) {
    points.push({ t: 100, level: finalPeak });
  }

  if (clampedProgress >= 100) {
    return points[points.length - 1].level;
  }

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (clampedProgress >= a.t && clampedProgress <= b.t) {
      const span = b.t - a.t;
      if (span <= 0) return b.level;
      const ratio = (clampedProgress - a.t) / span;
      return a.level + (b.level - a.level) * ratio;
    }
  }

  return points[points.length - 1].level;
}
