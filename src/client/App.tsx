import React, { useEffect, useState } from 'react';
import { DayState, FixedBlock, Habit, PlannedBlock } from '../shared/types.js';
import { useSlotted } from './store.js';
import { getSampleDayState } from './utils/sampleData.js';
import { classesForToday } from './utils/day.js';
import {
  addHabitToData,
  addProgress,
  editHabitInData,
  planDay,
  removeHabitFromData,
  slotOneHabit,
  toggleDone,
  viewOfDay,
} from './utils/progress.js';
import { HabitSheet } from './components/HabitSheet.js';
import { emptyData, SavedData } from './utils/storage.js';
import { Welcome } from './components/Welcome.js';
import { Today } from './components/Today.js';
import { NewDay } from './components/NewDay.js';
import { Account } from './components/Account.js';
import { NewAccountChoice } from './components/NewAccountChoice.js';
import { ScheduleInputModal } from './components/ScheduleInputModal.js';
import { QuizModal } from './components/QuizModal.js';
import { SomethingCameUpModal } from './components/SomethingCameUpModal.js';

export const App: React.FC = () => {
  const { data, update, user, authReady, status, signIn, signOut, deleteEverything, newAccountChoice, chooseNewAccountStart } =
    useSlotted();
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [showSomethingCameUp, setShowSomethingCameUp] = useState(false);
  // The weekly schedule being edited in setup, before it is saved.
  const [stagingSchedule, setStagingSchedule] = useState<FixedBlock[]>([]);
  const [extraHabit, setExtraHabit] = useState('');
  // The sample day is a demo: it lives only on screen and is never saved or synced.
  const [sample, setSample] = useState<DayState | null>(null);
  // The add or edit habit window: open with no habit to add one, or with a habit to edit it.
  const [habitSheet, setHabitSheet] = useState<{ habit: Habit | null } | null>(null);

  const day = sample ?? viewOfDay(data);
  const isSampleDay = !!sample;

  // Applies a change to whichever day is on screen: the sample day in memory, or the real, saved one.
  const changeDay = (change: (d: SavedData) => SavedData) => {
    if (sample) setSample((prev) => (prev ? change({ ...emptyData(), day: prev }).day : prev));
    else update(change);
  };

  const openSetup = () => {
    setStagingSchedule(data.schedule);
    setShowScheduleModal(true);
  };

  // Links from the landing page: ?sample=1 opens the sample day, ?habit=… starts setup with that habit.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const habit = (params.get('habit') || '').trim().slice(0, 60);
    if (params.get('sample') === '1') {
      setSample(getSampleDayState());
    } else if (habit) {
      setExtraHabit(habit);
      openSetup();
    }
    if (params.toString()) window.history.replaceState(null, '', window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const account = (
    <Account
      user={user}
      authReady={authReady}
      status={status}
      onSignIn={signIn}
      onSignOut={signOut}
      onDelete={deleteEverything}
    />
  );

  // A new habit joins the setup and, on a planned day, gets a free gap later today.
  const handleSaveHabit = async (habit: Habit): Promise<string | void> => {
    if (!data.setup) return;
    const exists = data.setup.habits.some((h) => h.id === habit.id);
    if (exists) {
      update((prev) => editHabitInData(prev, habit));
      setHabitSheet(null);
      return;
    }
    let block: PlannedBlock | null = null;
    if (data.day && data.day.plan.length > 0) block = await slotOneHabit(data.setup, data.day, habit);
    update((prev) => addHabitToData(prev, habit, block));
    setHabitSheet(null);
    if (data.day && data.day.plan.length > 0 && !block) {
      window.alert(`No free gap is left today, so "${habit.title}" starts with tomorrow's plan.`);
    }
  };

  const editHabitById = (id: string) => {
    const habit = data.setup?.habits.find((h) => h.id === id);
    if (habit) setHabitSheet({ habit });
  };

  const handleReset = () => {
    if (sample) {
      setSample(null);
      return;
    }
    if (window.confirm("Clear today's plan? Your setup, schedule and streaks stay saved.")) {
      update((prev) => ({ ...prev, day: null }));
    }
  };

  const handleApplyReplan = (newBlocks: PlannedBlock[], newEvent: FixedBlock) => {
    changeDay((prev) =>
      prev.day ? { ...prev, day: { ...prev.day, fixedBlocks: [...prev.day.fixedBlocks, newEvent], plan: newBlocks } } : prev
    );
  };

  // Replans start from the real time in Manila, except the sample day, which pretends it is 2 PM.
  const currentTime = isSampleDay
    ? '14:00'
    : new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Manila',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date());

  let screen: React.ReactNode;
  if (day && day.plan.length > 0) {
    screen = (
      <Today
        day={day}
        isSample={isSampleDay}
        account={account}
        scheduleCount={data.schedule.length}
        onSomethingCameUp={() => setShowSomethingCameUp(true)}
        onNewPlan={() => {
          setSample(null);
          openSetup();
        }}
        onReset={handleReset}
        onAddHabit={sample || !data.setup ? undefined : () => setHabitSheet({ habit: null })}
        onEditHabit={sample || !data.setup ? undefined : editHabitById}
        onUpdateProgress={(id, delta) => changeDay((prev) => addProgress(prev, id, delta))}
        onToggleComplete={(id) => changeDay((prev) => toggleDone(prev, id))}
      />
    );
  } else if (data.setup && data.setup.habits.length > 0) {
    const setup = data.setup;
    screen = (
      <NewDay
        setup={setup}
        classesToday={classesForToday(data.schedule)}
        overallStreak={data.streak.overall}
        account={account}
        onChangeSetup={openSetup}
        onAddHabit={() => setHabitSheet({ habit: null })}
        onEditHabit={editHabitById}
        onPlan={async () => {
          const planned = await planDay(setup, classesForToday(data.schedule));
          update((prev) => ({ ...prev, day: planned }));
        }}
      />
    );
  } else {
    screen = (
      <Welcome
        account={account}
        onSetup={openSetup}
        onSample={() => setSample(getSampleDayState())}
      />
    );
  }

  return (
    <>
      {screen}

      {habitSheet && (
        <HabitSheet
          habit={habitSheet.habit}
          onSave={handleSaveHabit}
          onRemove={(habit) => {
            update((prev) => removeHabitFromData(prev, habit.id));
            setHabitSheet(null);
          }}
          onClose={() => setHabitSheet(null)}
        />
      )}

      {newAccountChoice && (
        <NewAccountChoice data={data} name={user?.displayName} onChoose={chooseNewAccountStart} />
      )}

      {showScheduleModal && (
        <ScheduleInputModal
          initialBlocks={stagingSchedule}
          onContinue={(blocks) => {
            setStagingSchedule(blocks);
            setShowScheduleModal(false);
            setShowQuizModal(true);
          }}
          onClose={() => setShowScheduleModal(false)}
        />
      )}

      {showQuizModal && (
        <QuizModal
          fixedBlocks={classesForToday(stagingSchedule)}
          initialSetup={data.setup}
          extraHabit={extraHabit}
          onBack={() => {
            setShowQuizModal(false);
            setShowScheduleModal(true);
          }}
          onPlanComplete={(planned, quiz) => {
            update((prev) => ({ ...prev, setup: quiz, schedule: stagingSchedule, day: planned }));
            setExtraHabit('');
            setShowQuizModal(false);
          }}
          onClose={() => setShowQuizModal(false)}
        />
      )}

      {showSomethingCameUp && day && (
        <SomethingCameUpModal
          currentTime={currentTime}
          isSampleTime={isSampleDay}
          wakeTime={day.wakeTime}
          sleepTime={day.sleepTime}
          fixedBlocks={day.fixedBlocks}
          habits={day.habits}
          currentPlan={day.plan}
          onApplyReplan={handleApplyReplan}
          onClose={() => setShowSomethingCameUp(false)}
        />
      )}
    </>
  );
};
