import { useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { ParticipantView } from './components/ParticipantView';
import { useSimulation } from './hooks/useSimulation';
import { AppViewMode } from './types/simulation';

export default function App() {
  const [viewMode, setViewMode] = useState<AppViewMode>('admin');
  const {
    config,
    setConfig,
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
    dismissIncomingOverlap,
    navigateObjectives,
    returnToPrimaryObjective,
    inspectAlert,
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
  } = useSimulation();

  if (viewMode === 'participant') {
    return (
      <ParticipantView
        config={config}
        runtime={runtime}
        remainingMs={remainingMs}
        remainingSeconds={remainingSeconds}
        progressPercent={progressPercent}
        waterLevelPercent={waterLevelPercent}
        urgencyThresholds={urgencyThresholds}
        currentFloodStage={currentFloodStage}
        currentFloodStageIndex={currentFloodStageIndex}
        objectiveQueue={objectiveQueue}
        unacknowledgedAlerts={unacknowledgedAlerts}
        primaryObjective={primaryObjective}
        displayedContext={displayedContext}
        activeIncomingCard={activeIncomingCard}
        onDismissIncomingOverlap={dismissIncomingOverlap}
        onNavigateObjectives={navigateObjectives}
        onReturnToPrimaryObjective={returnToPrimaryObjective}
        onInspectAlert={inspectAlert}
        onStart={startSimulation}
        onPause={pauseSimulation}
        onResume={resumeSimulation}
        onReset={resetSimulation}
        onAcknowledgeAlert={acknowledgeAlert}
        onCompleteObjectiveCard={completeObjectiveCard}
        onToggleChecklistItem={toggleChecklistItem}
        onReturnToAdmin={() => setViewMode('admin')}
      />
    );
  }

  return (
    <AdminDashboard
      config={config}
      runtime={runtime}
      remainingSeconds={remainingSeconds}
      progressPercent={progressPercent}
      onUpdateConfig={setConfig}
      onStart={startSimulation}
      onPause={pauseSimulation}
      onResume={resumeSimulation}
      onReset={resetSimulation}
      onAddCard={addCard}
      onUpdateCard={updateCard}
      onDuplicateCard={duplicateCard}
      onDeleteCard={deleteCard}
      onMoveCard={moveCard}
      onSortByTimeline={sortCardsByTimeline}
      onRestoreDefaults={restoreDefaults}
      onOpenParticipantView={() => setViewMode('participant')}
    />
  );
}
