export type CardType = 'action' | 'breaking_news' | 'hazard' | 'informational';

export type AlertPriority = 'normal' | 'warning' | 'critical';

export type MediaType = 'none' | 'image' | 'video';

export interface ChecklistItem {
  id: string;
  text: string;
}

export interface ScenarioCard {
  id: string;
  /** Time remaining on the countdown (in seconds) when this card triggers. */
  triggerRemainingSeconds: number;
  type: CardType;
  title: string;
  description: string;
  priority: AlertPriority;
  mediaType: MediaType;
  mediaUrl?: string;
  checklistEnabled?: boolean;
  checklistItems?: ChecklistItem[];
  autoCompleteOnAllChecked?: boolean;
}

export interface FloodStage {
  id: string;
  label: string;
  description: string;
  /** Elapsed simulation percentage (0-100) at which this stage begins. */
  thresholdPercent: number;
  /** Target water height percentage (0-90) at this milestone. */
  waterLevelPercent?: number;
}

export interface UrgencyThresholds {
  warningSeconds: number;
  criticalSeconds: number;
  finalSeconds: number;
}

export interface SimulationConfig {
  title: string;
  locationLabel: string;
  totalDurationSeconds: number;
  cards: ScenarioCard[];
  floodStages: FloodStage[];
  urgencyThresholds?: UrgencyThresholds;
}

export type SimulationStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface SimulationRuntime {
  status: SimulationStatus;
  /** Accumulated elapsed milliseconds prior to the current running span. */
  accumulatedElapsedMs: number;
  /** Epoch timestamp (Date.now()) when the current running span started, or null if paused/idle/completed. */
  anchorEpochMs: number | null;
  /** Ordered chronological list of card IDs whose trigger timestamp has been reached. */
  triggeredCardIds: string[];
  /** IDs of weather/info alerts explicitly acknowledged by participants. */
  acknowledgedAlertIds: string[];
  /** IDs of action cards explicitly marked completed by participants. */
  completedTaskIds: string[];
  /** Checklist item IDs checked off per cardId. */
  checkedItemsByCard: Record<string, string[]>;
}

export type AppViewMode = 'admin' | 'participant';
