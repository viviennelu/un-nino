import { SimulationConfig, UrgencyThresholds } from '../types/simulation';

export function formatMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatMMSSCentis(remainingMs: number): {
  main: string;
  centis: string;
  full: string;
} {
  const clampedMs = Math.max(0, remainingMs);
  const totalCentis = Math.ceil(clampedMs / 10);
  const minutes = Math.floor(totalCentis / 6000);
  const seconds = Math.floor((totalCentis % 6000) / 100);
  const centis = totalCentis % 100;
  const main = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const centisStr = String(centis).padStart(2, '0');
  return {
    main,
    centis: centisStr,
    full: `${main}.${centisStr}`,
  };
}

export function parseMMSS(input: string): number | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = parseInt(trimmed, 10);
    return Number.isFinite(secs) && secs >= 0 ? secs : null;
  }
  const match = /^(\d{1,3}):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  const mins = parseInt(match[1], 10);
  const secs = parseInt(match[2], 10);
  return mins * 60 + secs;
}

export function createId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getEffectiveUrgencyThresholds(config: SimulationConfig): UrgencyThresholds {
  if (config.urgencyThresholds) {
    return config.urgencyThresholds;
  }
  const total = config.totalDurationSeconds;
  if (total >= 90) {
    return { warningSeconds: 30, criticalSeconds: 15, finalSeconds: 10 };
  }
  // Proportional scaling for short test simulations (< 90s)
  const warningSeconds = Math.max(5, Math.round(total * 0.25));
  const criticalSeconds = Math.max(3, Math.min(warningSeconds - 1, Math.round(total * 0.12)));
  const finalSeconds = Math.max(2, Math.min(criticalSeconds - 1, Math.round(total * 0.08)));
  return { warningSeconds, criticalSeconds, finalSeconds };
}
