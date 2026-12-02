import React from 'react';
import { FloodStage } from '../types/simulation';

interface FloodProgressionBarProps {
  stages: FloodStage[];
  currentStage: FloodStage | null;
  currentStageIndex: number;
  progressPercent: number;
}

export const FloodProgressionBar: React.FC<FloodProgressionBarProps> = ({
  stages,
  currentStage,
  currentStageIndex,
  progressPercent,
}) => {
  const total = Math.max(1, stages.length);
  const ratio = total <= 1 ? 0 : currentStageIndex / (total - 1);

  const lineColor =
    ratio >= 0.75
      ? 'bg-red-500/85'
      : ratio >= 0.45
      ? 'bg-orange-500/85'
      : ratio >= 0.2
      ? 'bg-amber-500/85'
      : 'bg-sky-400/75';

  const clampedWidth = Math.min(100, Math.max(0, progressPercent));

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
        <span>{currentStage ? currentStage.label : 'Storm approaching'}</span>
        <span className="font-mono-tabular">
          {Math.round(clampedWidth)}%
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800/80">
        {/* Directly driven by shared clock (no independent CSS transition delay) */}
        <div
          className={`h-full ${lineColor}`}
          style={{ width: `${clampedWidth}%` }}
        />
      </div>
    </div>
  );
};
