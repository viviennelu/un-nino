import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Lock,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  FloodStage,
  ScenarioCard,
  SimulationConfig,
  SimulationRuntime,
  UrgencyThresholds,
} from '../types/simulation';
import { formatMMSSCentis } from '../utils/time';
import { CompletionScreen } from './CompletionScreen';
import { FloodProgressionBar } from './FloodProgressionBar';
import { FloodWaterBackdrop } from './FloodWaterBackdrop';
import { ScenarioCardView } from './ScenarioCardView';

interface DisplayedContext {
  mode: 'objective' | 'alert' | 'none';
  card: ScenarioCard | null;
  isPrimaryObjective: boolean;
  objectiveIndex: number;
}

interface ParticipantViewProps {
  config: SimulationConfig;
  runtime: SimulationRuntime;
  remainingMs: number;
  remainingSeconds: number;
  progressPercent: number;
  waterLevelPercent: number;
  urgencyThresholds: UrgencyThresholds;
  currentFloodStage: FloodStage | null;
  currentFloodStageIndex: number;
  objectiveQueue: ScenarioCard[];
  unacknowledgedAlerts: ScenarioCard[];
  primaryObjective: ScenarioCard | null;
  displayedContext: DisplayedContext;
  activeIncomingCard: ScenarioCard | null;
  onDismissIncomingOverlap: () => void;
  onNavigateObjectives: (direction: 'prev' | 'next') => void;
  onReturnToPrimaryObjective: () => void;
  onInspectAlert: (alertId: string) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onCompleteObjectiveCard: (cardId: string) => void;
  onToggleChecklistItem: (cardId: string, itemId: string) => void;
  onReturnToAdmin: () => void;
}

export const ParticipantView: React.FC<ParticipantViewProps> = ({
  config,
  runtime,
  remainingMs,
  remainingSeconds,
  progressPercent,
  waterLevelPercent,
  urgencyThresholds,
  currentFloodStage,
  currentFloodStageIndex,
  objectiveQueue,
  unacknowledgedAlerts,
  primaryObjective,
  displayedContext,
  activeIncomingCard,
  onDismissIncomingOverlap,
  onNavigateObjectives,
  onReturnToPrimaryObjective,
  onInspectAlert,
  onStart,
  onPause,
  onResume,
  onReset,
  onAcknowledgeAlert,
  onCompleteObjectiveCard,
  onToggleChecklistItem,
  onReturnToAdmin,
}) => {
  const [facilitatorMenuOpen, setFacilitatorMenuOpen] = useState(false);

  const timerDisplay = formatMMSSCentis(
    runtime.status === 'idle' ? config.totalDurationSeconds * 1000 : remainingMs
  );

  // Progressive countdown urgency states (white -> amber -> red pulse -> final pulse)
  const getTimerUrgencyClasses = () => {
    if (runtime.status === 'idle') {
      return 'text-slate-100';
    }
    if (runtime.status === 'completed') {
      return 'text-red-500';
    }
    const isRunning = runtime.status === 'running';
    if (remainingSeconds <= urgencyThresholds.finalSeconds) {
      return `text-red-500 ${isRunning ? 'animate-timer-final' : ''}`;
    }
    if (remainingSeconds <= urgencyThresholds.criticalSeconds) {
      return `text-red-400 ${isRunning ? 'animate-timer-critical' : ''}`;
    }
    if (remainingSeconds <= urgencyThresholds.warningSeconds) {
      return 'text-amber-400';
    }
    return 'text-white';
  };

  const displayedCard = displayedContext.card;
  const hasActiveCard =
    (runtime.status === 'running' || runtime.status === 'paused') &&
    displayedCard !== null;

  const nextObjective = objectiveQueue[1] ?? null;
  const leadAlert = unacknowledgedAlerts[0] ?? null;

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#090D14] text-slate-100">
      {/* Background Rising Water Animation (z-0, synchronized with shared simulation clock) */}
      <FloodWaterBackdrop
        waterLevelPercent={waterLevelPercent}
        status={runtime.status}
      />

      {/* Quiet Top Bar (z-40) */}
      <header className="relative z-40 px-6 pt-5 pb-2">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <div className="flex items-center gap-3 text-xs font-medium tracking-wider uppercase text-slate-500">
            <span>{config.title}</span>
            {runtime.status === 'paused' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">Paused</span>
              </>
            )}
            {runtime.status === 'idle' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">Standby</span>
              </>
            )}
          </div>

          {/* Discreet Facilitator Controls (no scenario editing exposed) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFacilitatorMenuOpen((prev) => !prev)}
              aria-expanded={facilitatorMenuOpen}
              aria-label="Facilitator controls"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-900 hover:text-slate-300 transition-colors whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Facilitator</span>
            </button>

            {facilitatorMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setFacilitatorMenuOpen(false)}
                />
                <div className="absolute right-0 top-full z-50 mt-1.5 w-52 rounded-lg border border-slate-800 bg-[#101622] p-1.5 shadow-xl">
                  {runtime.status === 'idle' && (
                    <button
                      type="button"
                      onClick={() => {
                        onStart();
                        setFacilitatorMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-emerald-300 hover:bg-slate-800"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Start Simulation</span>
                    </button>
                  )}
                  {runtime.status === 'running' && (
                    <button
                      type="button"
                      onClick={() => {
                        onPause();
                        setFacilitatorMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-amber-300 hover:bg-slate-800"
                    >
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause Simulation</span>
                    </button>
                  )}
                  {runtime.status === 'paused' && (
                    <button
                      type="button"
                      onClick={() => {
                        onResume();
                        setFacilitatorMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-emerald-300 hover:bg-slate-800"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Resume Simulation</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      setFacilitatorMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Simulation</span>
                  </button>
                  <div className="my-1 border-t border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setFacilitatorMenuOpen(false);
                      onReturnToAdmin();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Admin Setup</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Centered Stage */}
      <main className="relative z-20 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-6 py-5">
        {runtime.status === 'completed' ? (
          <CompletionScreen
            title={config.title}
            totalDurationSeconds={config.totalDurationSeconds}
            cards={config.cards}
            completedTaskIds={runtime.completedTaskIds}
            finalFloodStage={currentFloodStage}
            onRestartSimulation={onStart}
            onResetToStandby={onReset}
            onReturnToAdmin={onReturnToAdmin}
          />
        ) : hasActiveCard && displayedCard ? (
          <div className="relative flex w-full flex-col items-center gap-4">
            {/* Always-Visible Millisecond Countdown Timer */}
            <div
              className="relative z-40 rounded-2xl px-6 py-2 text-center"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(9,13,20,0.62) 0%, rgba(9,13,20,0.22) 60%, transparent 82%)',
              }}
            >
              <div
                className={`font-mono-tabular text-4xl sm:text-6xl font-bold leading-none tracking-tight drop-shadow-[0_2px_12px_rgba(9,13,20,0.85)] transition-colors duration-500 ${getTimerUrgencyClasses()}`}
              >
                <span>{timerDisplay.main}</span>
                <span className="text-[0.68em] opacity-85">.{timerDisplay.centis}</span>
              </div>
              {runtime.status === 'paused' && (
                <div className="mt-2 text-xs font-medium uppercase tracking-wider text-amber-400">
                  Simulation Paused
                </div>
              )}
            </div>

            {/* Central Card Slot with Direct Overlap Container */}
            <div className="relative w-full">
              <AnimatePresence mode="wait">
                <motion.div
                  key={displayedCard.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className={`w-full transition-opacity duration-200 ${
                    activeIncomingCard ? 'opacity-20 pointer-events-none' : 'opacity-100'
                  }`}
                >
                  <ScenarioCardView
                    card={displayedCard}
                    interactive
                    checkedItemIds={runtime.checkedItemsByCard[displayedCard.id] ?? []}
                    onToggleChecklistItem={onToggleChecklistItem}
                    onAcknowledge={onAcknowledgeAlert}
                    onCompleteObjective={onCompleteObjectiveCard}
                    isQueuedPreview={
                      displayedContext.mode === 'objective' &&
                      !displayedContext.isPrimaryObjective
                    }
                    statusHint={
                      displayedContext.mode === 'objective'
                        ? displayedContext.isPrimaryObjective
                          ? objectiveQueue.length > 1
                            ? 'Current Priority'
                            : undefined
                          : `Objective ${displayedContext.objectiveIndex + 1} of ${objectiveQueue.length} · Preview`
                        : unacknowledgedAlerts.length > 1
                        ? `Alert 1 of ${unacknowledgedAlerts.length}`
                        : undefined
                    }
                  />
                </motion.div>
              </AnimatePresence>

              {/* Incoming Notification Overlap: Directly overlaps the active card frame */}
              <AnimatePresence>
                {activeIncomingCard && (
                  <motion.div
                    key={`overlap_${activeIncomingCard.id}`}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 z-30 flex items-center justify-center"
                  >
                    <div className="relative w-full">
                      <button
                        type="button"
                        onClick={onDismissIncomingOverlap}
                        aria-label="Dismiss incoming notification preview"
                        className="absolute right-4 top-4 z-10 rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <ScenarioCardView
                        card={activeIncomingCard}
                        isIncomingPopup
                        statusHint={
                          activeIncomingCard.type === 'action'
                            ? 'New Objective · Added to Queue'
                            : 'Incoming Weather Alert'
                        }
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Distinct Category Bar 1: Unresolved Objective Queue Navigation */}
            {displayedContext.mode === 'objective' && objectiveQueue.length > 1 && (
              <nav
                aria-label="Unresolved objective queue navigation"
                className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-[#12141C]/95 px-4 py-2.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3 text-xs">
                  <span className="font-mono-tabular font-semibold text-amber-300 shrink-0">
                    {displayedContext.objectiveIndex + 1} OF {objectiveQueue.length} OBJECTIVES
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  {displayedContext.isPrimaryObjective ? (
                    <span className="truncate text-slate-300">
                      Next up: {nextObjective?.title}
                    </span>
                  ) : (
                    <span className="truncate text-slate-300">
                      Priority: <span className="text-white">{primaryObjective?.title}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!displayedContext.isPrimaryObjective && (
                    <button
                      type="button"
                      onClick={onReturnToPrimaryObjective}
                      className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                    >
                      Back to Priority
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onNavigateObjectives('prev')}
                    disabled={displayedContext.objectiveIndex <= 0}
                    aria-label="Previous objective"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateObjectives('next')}
                    disabled={displayedContext.objectiveIndex >= objectiveQueue.length - 1}
                    aria-label="Next objective"
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors whitespace-nowrap"
                  >
                    <span>{displayedContext.isPrimaryObjective ? 'Next Up' : 'Next'}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}

            {/* Distinct Category Bar 2: Compact Unacknowledged Weather Alerts Indicator */}
            {displayedContext.mode === 'objective' && leadAlert && (
              <div
                role="status"
                className={`mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 ${
                  leadAlert.type === 'breaking_news' || leadAlert.priority === 'critical'
                    ? 'border-red-500/40 bg-[#171016]/95'
                    : 'border-amber-500/35 bg-[#15141B]/95'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5 text-xs">
                  {leadAlert.type === 'breaking_news' ? (
                    <Radio className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  )}
                  <span
                    className={`font-semibold uppercase tracking-wider shrink-0 ${
                      leadAlert.type === 'breaking_news' ? 'text-red-400' : 'text-amber-400'
                    }`}
                  >
                    {unacknowledgedAlerts.length > 1
                      ? `${unacknowledgedAlerts.length} Weather Alerts`
                      : 'Weather Alert'}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="truncate font-medium text-slate-100">
                    {leadAlert.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onInspectAlert(leadAlert.id)}
                    className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
                  >
                    Review
                  </button>
                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(leadAlert.id)}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-white transition-colors whitespace-nowrap"
                  >
                    Acknowledge
                  </button>
                </div>
              </div>
            )}

            {/* Return link when inspecting a Weather Alert while Objectives remain */}
            {displayedContext.mode === 'alert' && objectiveQueue.length > 0 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onReturnToPrimaryObjective}
                  className="inline-flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Back to Active Objective ({objectiveQueue.length} pending)
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Pure Timer-First View with Millisecond Precision & Urgency States */
          <div
            className="flex flex-col items-center rounded-3xl px-8 py-6 text-center"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(9,13,20,0.68) 0%, rgba(9,13,20,0.28) 58%, transparent 82%)',
            }}
          >
            <div
              className={`font-mono-tabular font-bold leading-none tracking-tight drop-shadow-[0_4px_20px_rgba(9,13,20,0.9)] transition-colors duration-500 ${getTimerUrgencyClasses()}`}
              style={{ fontSize: 'clamp(3.25rem, 12.5vw, 8.75rem)' }}
            >
              <span>{timerDisplay.main}</span>
              <span className="text-[0.68em] opacity-85">.{timerDisplay.centis}</span>
            </div>

            {runtime.status === 'idle' && (
              <div className="mt-8">
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold uppercase tracking-wider text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Start Simulation</span>
                </button>
              </div>
            )}

            {runtime.status === 'paused' && (
              <div className="mt-6 flex items-center gap-4">
                <span className="text-sm font-medium uppercase tracking-wider text-amber-400">
                  Paused
                </span>
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-slate-700 transition-colors"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Resume</span>
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Understated Bottom Flood Progression Line (synchronized with shared clock) */}
      <footer className="relative z-20 px-6 pb-6 pt-2">
        <div className="mx-auto max-w-4xl">
          <FloodProgressionBar
            stages={config.floodStages}
            currentStage={currentFloodStage}
            currentStageIndex={currentFloodStageIndex}
            progressPercent={progressPercent}
          />
        </div>
      </footer>
    </div>
  );
};
