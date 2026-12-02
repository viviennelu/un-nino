import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SIMULATION_CONFIG } from '../data/defaultScenarios';
import {
  FloodStage,
  ScenarioCard,
  SimulationConfig,
  SimulationRuntime,
} from '../types/simulation';
import { createId, getEffectiveUrgencyThresholds } from '../utils/time';
import { computeInterpolatedWaterLevel } from '../utils/water';

const CONFIG_STORAGE_KEY = 'flood_escape_room_config_v4';
const RUNTIME_STORAGE_KEY = 'flood_escape_room_runtime_v4';
const CHANNEL_NAME = 'flood_escape_room_sync_v4';

const INITIAL_RUNTIME: SimulationRuntime = {
  status: 'idle',
  accumulatedElapsedMs: 0,
  anchorEpochMs: null,
  triggeredCardIds: [],
  acknowledgedAlertIds: [],
  completedTaskIds: [],
  checkedItemsByCard: {},
};

function sortCardsDescending(cards: ScenarioCard[]): ScenarioCard[] {
  return [...cards].sort((a, b) => b.triggerRemainingSeconds - a.triggerRemainingSeconds);
}

function sortStagesAscending(stages: FloodStage[]): FloodStage[] {
  return [...stages].sort((a, b) => a.thresholdPercent - b.thresholdPercent);
}

function loadInitialConfig(): SimulationConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_SIMULATION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SimulationConfig>;
    if (!parsed || typeof parsed.totalDurationSeconds !== 'number' || !Array.isArray(parsed.cards)) {
      return DEFAULT_SIMULATION_CONFIG;
    }
    return {
      title: parsed.title || DEFAULT_SIMULATION_CONFIG.title,
      locationLabel: parsed.locationLabel || DEFAULT_SIMULATION_CONFIG.locationLabel,
      totalDurationSeconds: Math.max(10, Math.min(3600, parsed.totalDurationSeconds)),
      cards: parsed.cards,
      floodStages:
        Array.isArray(parsed.floodStages) && parsed.floodStages.length > 0
          ? sortStagesAscending(parsed.floodStages)
          : DEFAULT_SIMULATION_CONFIG.floodStages,
      urgencyThresholds: parsed.urgencyThresholds,
    };
  } catch {
    return DEFAULT_SIMULATION_CONFIG;
  }
}

function loadInitialRuntime(): SimulationRuntime {
  try {
    const raw = localStorage.getItem(RUNTIME_STORAGE_KEY);
    if (!raw) return INITIAL_RUNTIME;
    const parsed = JSON.parse(raw) as Partial<SimulationRuntime>;
    if (!parsed || typeof parsed.status !== 'string') return INITIAL_RUNTIME;
    return {
      ...INITIAL_RUNTIME,
      ...parsed,
      acknowledgedAlertIds: parsed.acknowledgedAlertIds ?? [],
      completedTaskIds: parsed.completedTaskIds ?? [],
      checkedItemsByCard: parsed.checkedItemsByCard ?? {},
    };
  } catch {
    return INITIAL_RUNTIME;
  }
}

export function useSimulation() {
  const [config, setConfigState] = useState<SimulationConfig>(loadInitialConfig);
  const [runtime, setRuntimeState] = useState<SimulationRuntime>(loadInitialRuntime);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Sequential queue for incoming overlap animations (~1.6s each)
  const [incomingAnimationQueue, setIncomingAnimationQueue] = useState<string[]>([]);

  // Participant-controlled view pointers (never alter resolution state)
  const [inspectedObjectiveId, setInspectedObjectiveId] = useState<string | null>(null);
  const [inspectedAlertId, setInspectedAlertId] = useState<string | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const prevTriggeredRef = useRef<string[]>(runtime.triggeredCardIds);

  const broadcast = useCallback((type: 'config' | 'runtime', payload: unknown) => {
    try {
      channelRef.current?.postMessage({ type, payload });
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const setConfig = useCallback(
    (updater: SimulationConfig | ((prev: SimulationConfig) => SimulationConfig)) => {
      setConfigState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const normalized: SimulationConfig = {
          ...next,
          cards: next.cards,
          floodStages: sortStagesAscending(next.floodStages),
        };
        try {
          localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(normalized));
        } catch {
          // Ignore storage quota errors
        }
        broadcast('config', normalized);
        return normalized;
      });
    },
    [broadcast]
  );

  const setRuntime = useCallback(
    (updater: SimulationRuntime | ((prev: SimulationRuntime) => SimulationRuntime)) => {
      setRuntimeState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        try {
          localStorage.setItem(RUNTIME_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        broadcast('runtime', next);
        return next;
      });
    },
    [broadcast]
  );

  // Sync across tabs via BroadcastChannel and storage events
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (!event.data) return;
        if (event.data.type === 'config') {
          setConfigState(event.data.payload);
        } else if (event.data.type === 'runtime') {
          setRuntimeState(event.data.payload);
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === CONFIG_STORAGE_KEY && e.newValue) {
        try {
          setConfigState(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      } else if (e.key === RUNTIME_STORAGE_KEY && e.newValue) {
        try {
          setRuntimeState(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('storage', onStorage);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, []);

  // Shared 60fps simulation clock driving timer, water, and progress bar together
  useEffect(() => {
    if (runtime.status !== 'running' || runtime.anchorEpochMs === null) {
      return;
    }

    let rafId = 0;
    const tick = () => {
      setNowMs(Date.now());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 200);

    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(intervalId);
    };
  }, [runtime.status, runtime.anchorEpochMs]);

  const totalDurationMs = config.totalDurationSeconds * 1000;

  const elapsedMs = useMemo(() => {
    if (runtime.status === 'idle') return 0;
    if (runtime.status === 'completed') return totalDurationMs;
    if (runtime.status === 'paused' || runtime.anchorEpochMs === null) {
      return Math.min(totalDurationMs, runtime.accumulatedElapsedMs);
    }
    const delta = Math.max(0, nowMs - runtime.anchorEpochMs);
    return Math.min(totalDurationMs, runtime.accumulatedElapsedMs + delta);
  }, [runtime.status, runtime.accumulatedElapsedMs, runtime.anchorEpochMs, nowMs, totalDurationMs]);

  const remainingMs = Math.max(0, totalDurationMs - elapsedMs);
  const remainingSeconds =
    runtime.status === 'idle' ? config.totalDurationSeconds : Math.ceil(remainingMs / 1000);
  const progressPercent =
    totalDurationMs > 0 ? Math.min(100, (elapsedMs / totalDurationMs) * 100) : 0;

  // Trigger scheduled cards strictly by simulation clock
  useEffect(() => {
    if (runtime.status !== 'running') return;

    if (remainingMs <= 0) {
      setRuntime((prev) => {
        if (prev.status === 'completed') return prev;
        return {
          ...prev,
          status: 'completed',
          accumulatedElapsedMs: totalDurationMs,
          anchorEpochMs: null,
        };
      });
      return;
    }

    const orderedCards = sortCardsDescending(config.cards);
    const newlyTriggered: string[] = [];

    for (const card of orderedCards) {
      const clampedTriggerRemaining = Math.min(
        config.totalDurationSeconds,
        Math.max(0, card.triggerRemainingSeconds)
      );
      const triggerElapsedMs = (config.totalDurationSeconds - clampedTriggerRemaining) * 1000;
      if (elapsedMs >= triggerElapsedMs && !runtime.triggeredCardIds.includes(card.id)) {
        newlyTriggered.push(card.id);
      }
    }

    if (newlyTriggered.length > 0) {
      setRuntime((prev) => {
        const merged = Array.from(new Set([...prev.triggeredCardIds, ...newlyTriggered]));
        return {
          ...prev,
          triggeredCardIds: merged,
        };
      });
    }
  }, [
    runtime.status,
    runtime.triggeredCardIds,
    elapsedMs,
    remainingMs,
    totalDurationMs,
    config.cards,
    config.totalDurationSeconds,
    setRuntime,
  ]);

  // Separate triggered cards into Objectives vs Weather Alerts
  const triggeredCards = useMemo(() => {
    return runtime.triggeredCardIds
      .map((id) => config.cards.find((c) => c.id === id))
      .filter((c): c is ScenarioCard => Boolean(c));
  }, [runtime.triggeredCardIds, config.cards]);

  const objectiveQueue = useMemo(() => {
    return triggeredCards.filter(
      (c) => c.type === 'action' && !runtime.completedTaskIds.includes(c.id)
    );
  }, [triggeredCards, runtime.completedTaskIds]);

  const unacknowledgedAlerts = useMemo(() => {
    return triggeredCards.filter(
      (c) => c.type !== 'action' && !runtime.acknowledgedAlertIds.includes(c.id)
    );
  }, [triggeredCards, runtime.acknowledgedAlertIds]);

  const primaryObjective = objectiveQueue[0] ?? null;
  const primaryAlert = unacknowledgedAlerts[0] ?? null;

  // Determine what is currently displayed in the central card area
  const displayedContext = useMemo(() => {
    // 1. If participant explicitly opened an unacknowledged alert to inspect
    if (inspectedAlertId) {
      const foundAlert = unacknowledgedAlerts.find((a) => a.id === inspectedAlertId);
      if (foundAlert) {
        return {
          mode: 'alert' as const,
          card: foundAlert,
          isPrimaryObjective: false,
          objectiveIndex: -1,
        };
      }
    }

    // 2. If unresolved objectives exist, show the inspected or oldest primary objective
    if (objectiveQueue.length > 0) {
      const target =
        (inspectedObjectiveId &&
          objectiveQueue.find((o) => o.id === inspectedObjectiveId)) ||
        primaryObjective;
      const idx = target ? objectiveQueue.findIndex((o) => o.id === target.id) : 0;
      return {
        mode: 'objective' as const,
        card: target,
        isPrimaryObjective: Boolean(target && primaryObjective && target.id === primaryObjective.id),
        objectiveIndex: idx,
      };
    }

    // 3. Otherwise, if unacknowledged weather alerts exist, show the oldest one
    if (primaryAlert) {
      return {
        mode: 'alert' as const,
        card: primaryAlert,
        isPrimaryObjective: false,
        objectiveIndex: -1,
      };
    }

    // 4. Otherwise timer-first empty stage
    return {
      mode: 'none' as const,
      card: null,
      isPrimaryObjective: false,
      objectiveIndex: -1,
    };
  }, [
    inspectedAlertId,
    inspectedObjectiveId,
    unacknowledgedAlerts,
    objectiveQueue,
    primaryObjective,
    primaryAlert,
  ]);

  // Enqueue incoming overlap animations sequentially whenever new cards arrive while another card is active
  useEffect(() => {
    const prevIds = prevTriggeredRef.current;
    const currentIds = runtime.triggeredCardIds;
    const addedIds = currentIds.filter((id) => !prevIds.includes(id));
    prevTriggeredRef.current = currentIds;

    if (runtime.status !== 'running' || addedIds.length === 0) return;

    // Check whether an older card was already unresolved/unacknowledged before these addedIds
    const hadPriorActiveCard = prevIds.some((id) => {
      const c = config.cards.find((card) => card.id === id);
      if (!c) return false;
      if (c.type === 'action') return !runtime.completedTaskIds.includes(id);
      return !runtime.acknowledgedAlertIds.includes(id);
    });

    if (hadPriorActiveCard) {
      setIncomingAnimationQueue((prev) =>
        Array.from(new Set([...prev, ...addedIds]))
      );
    } else if (addedIds.length > 1) {
      // If multiple trigger on the exact same tick from idle, overlap the subsequent ones
      setIncomingAnimationQueue((prev) =>
        Array.from(new Set([...prev, ...addedIds.slice(1)]))
      );
    }
  }, [
    runtime.triggeredCardIds,
    runtime.status,
    runtime.completedTaskIds,
    runtime.acknowledgedAlertIds,
    config.cards,
  ]);

  // Drain incomingAnimationQueue one card at a time (~1.6s per overlap)
  const activeIncomingCardId = incomingAnimationQueue[0] ?? null;

  useEffect(() => {
    if (!activeIncomingCardId) return;
    if (runtime.status === 'idle' || runtime.status === 'completed') {
      setIncomingAnimationQueue([]);
      return;
    }
    if (runtime.status === 'paused') {
      return;
    }

    const timerId = window.setTimeout(() => {
      setIncomingAnimationQueue((prev) => prev.slice(1));
    }, 1600);

    return () => {
      clearTimeout(timerId);
    };
  }, [activeIncomingCardId, runtime.status]);

  const activeIncomingCard = useMemo(() => {
    if (!activeIncomingCardId) return null;
    const card = config.cards.find((c) => c.id === activeIncomingCardId);
    if (!card) return null;
    if (card.type === 'action' && runtime.completedTaskIds.includes(card.id)) return null;
    if (card.type !== 'action' && runtime.acknowledgedAlertIds.includes(card.id)) return null;
    return card;
  }, [activeIncomingCardId, config.cards, runtime.completedTaskIds, runtime.acknowledgedAlertIds]);

  const dismissIncomingOverlap = useCallback(() => {
    setIncomingAnimationQueue((prev) => prev.slice(1));
  }, []);

  // Navigation controls for unresolved Objectives & reviewing Alerts
  const navigateObjectives = useCallback(
    (direction: 'prev' | 'next') => {
      if (objectiveQueue.length <= 1) return;
      setInspectedAlertId(null);
      const currentIdx =
        displayedContext.mode === 'objective' && displayedContext.objectiveIndex >= 0
          ? displayedContext.objectiveIndex
          : 0;
      const targetIdx =
        direction === 'prev'
          ? Math.max(0, currentIdx - 1)
          : Math.min(objectiveQueue.length - 1, currentIdx + 1);
      setInspectedObjectiveId(targetIdx === 0 ? null : objectiveQueue[targetIdx].id);
    },
    [objectiveQueue, displayedContext]
  );

  const returnToPrimaryObjective = useCallback(() => {
    setInspectedAlertId(null);
    setInspectedObjectiveId(null);
  }, []);

  const inspectAlert = useCallback((alertId: string) => {
    setIncomingAnimationQueue((prev) => prev.filter((id) => id !== alertId));
    setInspectedAlertId(alertId);
  }, []);

  const inspectObjective = useCallback(
    (objectiveId: string) => {
      setIncomingAnimationQueue((prev) => prev.filter((id) => id !== objectiveId));
      setInspectedAlertId(null);
      if (primaryObjective && objectiveId === primaryObjective.id) {
        setInspectedObjectiveId(null);
      } else {
        setInspectedObjectiveId(objectiveId);
      }
    },
    [primaryObjective]
  );

  // Simulation controls
  const startSimulation = useCallback(() => {
    const startEpoch = Date.now();
    const orderedCards = sortCardsDescending(config.cards);
    const immediateIds = orderedCards
      .filter((c) => c.triggerRemainingSeconds >= config.totalDurationSeconds)
      .map((c) => c.id);

    prevTriggeredRef.current = immediateIds;
    setIncomingAnimationQueue([]);
    setInspectedObjectiveId(null);
    setInspectedAlertId(null);
    setNowMs(startEpoch);
    setRuntime({
      status: 'running',
      accumulatedElapsedMs: 0,
      anchorEpochMs: startEpoch,
      triggeredCardIds: immediateIds,
      acknowledgedAlertIds: [],
      completedTaskIds: [],
      checkedItemsByCard: {},
    });
  }, [config.cards, config.totalDurationSeconds, setRuntime]);

  const pauseSimulation = useCallback(() => {
    if (runtime.status !== 'running' || runtime.anchorEpochMs === null) return;
    const currentNow = Date.now();
    const currentElapsed = Math.min(
      totalDurationMs,
      runtime.accumulatedElapsedMs + Math.max(0, currentNow - runtime.anchorEpochMs)
    );
    setNowMs(currentNow);
    setRuntime((prev) => ({
      ...prev,
      status: 'paused',
      accumulatedElapsedMs: currentElapsed,
      anchorEpochMs: null,
    }));
  }, [runtime.status, runtime.anchorEpochMs, runtime.accumulatedElapsedMs, totalDurationMs, setRuntime]);

  const resumeSimulation = useCallback(() => {
    if (runtime.status !== 'paused') return;
    const resumeEpoch = Date.now();
    setNowMs(resumeEpoch);
    setRuntime((prev) => ({
      ...prev,
      status: 'running',
      anchorEpochMs: resumeEpoch,
    }));
  }, [runtime.status, setRuntime]);

  const resetSimulation = useCallback(() => {
    prevTriggeredRef.current = [];
    setIncomingAnimationQueue([]);
    setInspectedObjectiveId(null);
    setInspectedAlertId(null);
    setNowMs(Date.now());
    setRuntime(INITIAL_RUNTIME);
  }, [setRuntime]);

  // Acknowledge Weather Alert (never affects objective queue or completion)
  const acknowledgeAlert = useCallback(
    (alertId: string) => {
      setIncomingAnimationQueue((prev) => prev.filter((id) => id !== alertId));
      setInspectedAlertId((prev) => (prev === alertId ? null : prev));
      setRuntime((prev) => ({
        ...prev,
        acknowledgedAlertIds: prev.acknowledgedAlertIds.includes(alertId)
          ? prev.acknowledgedAlertIds
          : [...prev.acknowledgedAlertIds, alertId],
      }));
    },
    [setRuntime]
  );

  // Complete Objective (explicitly removes from objectiveQueue and promotes next oldest objective)
  const completeObjectiveCard = useCallback(
    (cardId: string) => {
      setIncomingAnimationQueue((prev) => prev.filter((id) => id !== cardId));
      setInspectedObjectiveId(null);
      setInspectedAlertId(null);
      setRuntime((prev) => ({
        ...prev,
        completedTaskIds: prev.completedTaskIds.includes(cardId)
          ? prev.completedTaskIds
          : [...prev.completedTaskIds, cardId],
      }));
    },
    [setRuntime]
  );

  // Toggle individual checklist item on an action card
  const toggleChecklistItem = useCallback(
    (cardId: string, itemId: string) => {
      const card = config.cards.find((c) => c.id === cardId);
      let didAutoComplete = false;
      setRuntime((prev) => {
        const currentChecked = prev.checkedItemsByCard[cardId] ?? [];
        const exists = currentChecked.includes(itemId);
        const nextChecked = exists
          ? currentChecked.filter((id) => id !== itemId)
          : [...currentChecked, itemId];

        const nextMap = {
          ...prev.checkedItemsByCard,
          [cardId]: nextChecked,
        };

        const totalItems = card?.checklistItems?.length ?? 0;
        const shouldAutoComplete =
          Boolean(card?.checklistEnabled) &&
          Boolean(card?.autoCompleteOnAllChecked) &&
          totalItems > 0 &&
          nextChecked.length >= totalItems;

        if (shouldAutoComplete) {
          didAutoComplete = true;
          return {
            ...prev,
            checkedItemsByCard: nextMap,
            completedTaskIds: prev.completedTaskIds.includes(cardId)
              ? prev.completedTaskIds
              : [...prev.completedTaskIds, cardId],
          };
        }

        return {
          ...prev,
          checkedItemsByCard: nextMap,
        };
      });
      if (didAutoComplete) {
        setInspectedObjectiveId(null);
        setInspectedAlertId(null);
      }
    },
    [config.cards, setRuntime]
  );

  // Admin scenario CRUD
  const addCard = useCallback(
    (card: Omit<ScenarioCard, 'id'>) => {
      const newCard: ScenarioCard = { ...card, id: createId('card') };
      setConfig((prev) => ({
        ...prev,
        cards: [...prev.cards, newCard],
      }));
      return newCard.id;
    },
    [setConfig]
  );

  const updateCard = useCallback(
    (cardId: string, patch: Partial<ScenarioCard>) => {
      setConfig((prev) => ({
        ...prev,
        cards: prev.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
      }));
    },
    [setConfig]
  );

  const duplicateCard = useCallback(
    (cardId: string) => {
      let duplicatedId = '';
      setConfig((prev) => {
        const index = prev.cards.findIndex((c) => c.id === cardId);
        if (index === -1) return prev;
        const source = prev.cards[index];
        duplicatedId = createId('card');
        const copy: ScenarioCard = {
          ...source,
          id: duplicatedId,
          title: `${source.title} (Copy)`,
          triggerRemainingSeconds: Math.max(0, source.triggerRemainingSeconds - 5),
          checklistItems: source.checklistItems?.map((item) => ({
            ...item,
            id: createId('item'),
          })),
        };
        const nextCards = [...prev.cards];
        nextCards.splice(index + 1, 0, copy);
        return { ...prev, cards: nextCards };
      });
      return duplicatedId;
    },
    [setConfig]
  );

  const deleteCard = useCallback(
    (cardId: string) => {
      setConfig((prev) => ({
        ...prev,
        cards: prev.cards.filter((c) => c.id !== cardId),
      }));
    },
    [setConfig]
  );

  const moveCard = useCallback(
    (cardId: string, direction: 'up' | 'down') => {
      setConfig((prev) => {
        const index = prev.cards.findIndex((c) => c.id === cardId);
        if (index === -1) return prev;
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= prev.cards.length) return prev;
        const nextCards = [...prev.cards];
        const [removed] = nextCards.splice(index, 1);
        nextCards.splice(targetIndex, 0, removed);
        return { ...prev, cards: nextCards };
      });
    },
    [setConfig]
  );

  const sortCardsByTimeline = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      cards: sortCardsDescending(prev.cards),
    }));
  }, [setConfig]);

  const restoreDefaults = useCallback(() => {
    setConfig(DEFAULT_SIMULATION_CONFIG);
    resetSimulation();
  }, [setConfig, resetSimulation]);

  const currentFloodStage = useMemo(() => {
    const stages = sortStagesAscending(config.floodStages);
    if (stages.length === 0) return null;
    let active = stages[0];
    for (const stage of stages) {
      if (progressPercent >= stage.thresholdPercent) {
        active = stage;
      }
    }
    return active;
  }, [config.floodStages, progressPercent]);

  const currentFloodStageIndex = useMemo(() => {
    const stages = sortStagesAscending(config.floodStages);
    if (!currentFloodStage) return 0;
    return Math.max(0, stages.findIndex((s) => s.id === currentFloodStage.id));
  }, [config.floodStages, currentFloodStage]);

  const waterLevelPercent = useMemo(() => {
    if (runtime.status === 'idle') return 0;
    return computeInterpolatedWaterLevel(progressPercent, config.floodStages);
  }, [runtime.status, progressPercent, config.floodStages]);

  const urgencyThresholds = useMemo(
    () => getEffectiveUrgencyThresholds(config),
    [config]
  );

  return {
    config,
    setConfig,
    runtime,
    elapsedMs,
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
    dismissIncomingOverlap,
    navigateObjectives,
    returnToPrimaryObjective,
    inspectAlert,
    inspectObjective,
    startSimulation,
    pauseSimulation,
    resumeSimulation,
    resetSimulation,
    acknowledgeAlert,
    completeObjectiveCard,
    toggleChecklistItem,
    addCard,
    updateCard,
    duplicateCard,
    deleteCard,
    moveCard,
    sortCardsByTimeline,
    restoreDefaults,
  };
}
