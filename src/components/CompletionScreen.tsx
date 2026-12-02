import React from 'react';
import { CheckCircle2, Play, RotateCcw, SlidersHorizontal, XCircle } from 'lucide-react';
import { FloodStage, ScenarioCard } from '../types/simulation';
import { formatMMSS } from '../utils/time';

interface CompletionScreenProps {
  title: string;
  totalDurationSeconds: number;
  cards: ScenarioCard[];
  completedTaskIds: string[];
  finalFloodStage: FloodStage | null;
  onRestartSimulation: () => void;
  onResetToStandby: () => void;
  onReturnToAdmin: () => void;
}

export const CompletionScreen: React.FC<CompletionScreenProps> = ({
  title,
  totalDurationSeconds,
  cards,
  completedTaskIds,
  finalFloodStage,
  onRestartSimulation,
  onResetToStandby,
  onReturnToAdmin,
}) => {
  const actionCards = cards.filter((c) => c.type === 'action');
  const completedObjectives = actionCards.filter((c) => completedTaskIds.includes(c.id));
  const missedObjectives = actionCards.filter((c) => !completedTaskIds.includes(c.id));
  const allComplete = actionCards.length > 0 && missedObjectives.length === 0;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="rounded-lg border border-slate-800 bg-[#0F1520] p-6 sm:p-8">
        <div className="border-b border-slate-800 pb-5">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {title} · {formatMMSS(totalDurationSeconds)} Complete
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white text-balance">
            {allComplete
              ? 'All Objectives Completed'
              : 'Time Expired'}
          </h1>
          <p className="mt-2 text-base text-slate-300">
            Final Flood Condition:{' '}
            <span className="font-semibold text-red-400">
              {finalFloodStage ? finalFloodStage.label : 'Flood emergency'}
            </span>
          </p>
        </div>

        {/* Objectives Summary */}
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <span>Completed</span>
              <span className="font-mono-tabular">{completedObjectives.length}</span>
            </div>
            {completedObjectives.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">None completed.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {completedObjectives.map((card) => (
                  <li key={card.id} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{card.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs font-semibold uppercase tracking-wider text-red-400">
              <span>Missed</span>
              <span className="font-mono-tabular">{missedObjectives.length}</span>
            </div>
            {missedObjectives.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">None missed.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {missedObjectives.map((card) => (
                  <li key={card.id} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                      aria-hidden="true"
                    />
                    <span>{card.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Facilitator Restart Options */}
        <div className="mt-8 flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 pt-5">
          <button
            type="button"
            onClick={onReturnToAdmin}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin Setup</span>
          </button>
          <button
            type="button"
            onClick={onResetToStandby}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onRestartSimulation}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restart Simulation</span>
          </button>
        </div>
      </div>
    </div>
  );
};
