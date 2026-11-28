import React, { useEffect, useState } from 'react';
import { DayState, FixedBlock, PlannedBlock, QuizAnswers } from '../shared/types.js';
import { clearSavedState, loadSavedState, saveState } from './utils/storage.js';
import { getSampleDayState } from './utils/sampleData.js';
import { Welcome } from './components/Welcome.js';
import { Today } from './components/Today.js';
import { ScheduleInputModal } from './components/ScheduleInputModal.js';
import { QuizModal } from './components/QuizModal.js';
import { SomethingCameUpModal } from './components/SomethingCameUpModal.js';

export const App: React.FC = () => {
  const [dayState, setDayState] = useState<DayState | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);
  const [showQuizModal, setShowQuizModal] = useState<boolean>(false);
  const [showSomethingCameUp, setShowSomethingCameUp] = useState<boolean>(false);
  const [stagingFixedBlocks, setStagingFixedBlocks] = useState<FixedBlock[]>([]);
  const [extraHabit, setExtraHabit] = useState<string>('');

  useEffect(() => {
    const saved = loadSavedState();
    if (saved) setDayState(saved);

    const params = new URLSearchParams(window.location.search);
    const habit = (params.get('habit') || '').trim().slice(0, 60);
    if (params.get('sample') === '1') {
      setDayState(getSampleDayState());
    } else if (habit) {
      setExtraHabit(habit);
      setStagingFixedBlocks(saved?.fixedBlocks || []);
      setShowScheduleModal(true);
    }
    if (params.toString()) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  useEffect(() => {
    if (dayState) saveState(dayState);
  }, [dayState]);

  const handleLoadSample = () => setDayState(getSampleDayState());

  const handleReset = () => {
    if (window.confirm('Reset today and start over?')) {
      clearSavedState();
      setDayState(null);
    }
  };

  const handleOpenSetup = () => {
    setStagingFixedBlocks(dayState?.fixedBlocks || []);
    setShowScheduleModal(true);
  };

  const handleScheduleContinued = (blocks: FixedBlock[]) => {
    setStagingFixedBlocks(blocks);
    setShowScheduleModal(false);
    setShowQuizModal(true);
  };

  const handlePlanComplete = (data: any, quiz: QuizAnswers) => {
    const dateStr = new Date().toISOString().split('T')[0];
    const plannedBlocks: PlannedBlock[] = (data.blocks || []).map((b: any) => {
      const habit = quiz.habits.find((h) => h.id === b.habitId);
      return {
        habitId: b.habitId,
        title: habit?.title || 'Habit',
        type: habit?.type || 'check',
        start: b.start,
        end: b.end,
        reason: b.reason || 'Slotted into a free gap.',
        target: habit?.target || 1,
        unit: habit?.unit,
        progress: 0,
        completed: false,
      };
    });

    setDayState({
      date: dateStr,
      fixedBlocks: stagingFixedBlocks,
      habits: quiz.habits,
      plan: plannedBlocks,
      wakeTime: quiz.wakeTime,
      sleepTime: quiz.sleepTime,
      energyPeak: quiz.energyPeak,
      commitmentLevel: quiz.commitmentLevel,
      plannedBy: data.plannedBy || 'gemini',
      overallStreak: dayState?.overallStreak || 0,
    });
    setShowQuizModal(false);
  };

  const handleUpdateProgress = (habitId: string, delta: number) => {
    if (!dayState) return;
    let targetMet = false;
    const nextPlan = dayState.plan.map((p) => {
      if (p.habitId !== habitId) return p;
      const nextProgress = p.progress + delta;
      const complete = nextProgress >= p.target;
      if (complete && !p.completed) targetMet = true;
      return { ...p, progress: nextProgress, completed: complete };
    });
    const nextHabits = dayState.habits.map((h) => {
      if (h.id !== habitId) return h;
      const nextProgress = h.progress + delta;
      return {
        ...h,
        progress: nextProgress,
        completed: nextProgress >= h.target,
        streak: targetMet ? h.streak + 1 : h.streak,
      };
    });
    setDayState({ ...dayState, plan: nextPlan, habits: nextHabits });
  };

  const handleToggleComplete = (habitId: string) => {
    if (!dayState) return;
    let targetMet = false;
    const nextPlan = dayState.plan.map((p) => {
      if (p.habitId !== habitId) return p;
      const nextVal = !p.completed;
      if (nextVal) targetMet = true;
      return { ...p, completed: nextVal, progress: nextVal ? p.target : 0 };
    });
    const nextHabits = dayState.habits.map((h) => {
      if (h.id !== habitId) return h;
      const nextVal = !h.completed;
      return {
        ...h,
        completed: nextVal,
        progress: nextVal ? h.target : 0,
        streak: targetMet ? h.streak + 1 : Math.max(0, h.streak - 1),
      };
    });
    setDayState({ ...dayState, plan: nextPlan, habits: nextHabits });
  };

  // The timeline animates the moved cards itself, so applying a replan is just new state.
  const handleApplyReplan = (newBlocks: PlannedBlock[], newEvent: FixedBlock) => {
    if (!dayState) return;
    setDayState({ ...dayState, fixedBlocks: [...dayState.fixedBlocks, newEvent], plan: newBlocks });
  };

  // Replans start from the real time in Manila, except the sample day, which pretends it is 2 PM.
  const isSampleDay = dayState?.plannedBy === 'sample' || !!dayState?.isSampleData;
  const getRealCurrentTime = () => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Manila',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date());
    } catch {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  };
  const currentTime = isSampleDay ? '14:00' : getRealCurrentTime();

  return (
    <>
      {dayState && dayState.plan.length > 0 ? (
        <Today
          day={dayState}
          isSample={isSampleDay}
          onSomethingCameUp={() => setShowSomethingCameUp(true)}
          onNewPlan={handleOpenSetup}
          onReset={handleReset}
          onUpdateProgress={handleUpdateProgress}
          onToggleComplete={handleToggleComplete}
        />
      ) : (
        <Welcome onSetup={handleOpenSetup} onSample={handleLoadSample} />
      )}

      {showScheduleModal && (
        <ScheduleInputModal
          initialBlocks={stagingFixedBlocks}
          onContinue={handleScheduleContinued}
          onClose={() => setShowScheduleModal(false)}
        />
      )}

      {showQuizModal && (
        <QuizModal
          fixedBlocks={stagingFixedBlocks}
          extraHabit={extraHabit}
          onBack={() => {
            setShowQuizModal(false);
            setShowScheduleModal(true);
          }}
          onPlanComplete={handlePlanComplete}
          onClose={() => setShowQuizModal(false)}
        />
      )}

      {showSomethingCameUp && dayState && (
        <SomethingCameUpModal
          currentTime={currentTime}
          isSampleTime={isSampleDay}
          wakeTime={dayState.wakeTime}
          sleepTime={dayState.sleepTime}
          fixedBlocks={dayState.fixedBlocks}
          habits={dayState.habits}
          currentPlan={dayState.plan}
          onApplyReplan={handleApplyReplan}
          onClose={() => setShowSomethingCameUp(false)}
        />
      )}
    </>
  );
};
