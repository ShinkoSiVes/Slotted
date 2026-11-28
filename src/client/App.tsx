import React, { useEffect, useState } from 'react';
import { FixedBlock, PlannedBlock } from '../shared/types.js';
import { useSlotted } from './store.js';
import { getSampleDayState } from './utils/sampleData.js';
import { classesForToday } from './utils/day.js';
import { addProgress, planDay, toggleDone, viewOfDay } from './utils/progress.js';
import { Welcome } from './components/Welcome.js';
import { Today } from './components/Today.js';
import { NewDay } from './components/NewDay.js';
import { Account } from './components/Account.js';
import { ScheduleInputModal } from './components/ScheduleInputModal.js';
import { QuizModal } from './components/QuizModal.js';
import { SomethingCameUpModal } from './components/SomethingCameUpModal.js';

export const App: React.FC = () => {
  const { data, update, user, authReady, status, signIn, signOut, deleteEverything } = useSlotted();
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [showSomethingCameUp, setShowSomethingCameUp] = useState(false);
  // The weekly schedule being edited in setup, before it is saved.
  const [stagingSchedule, setStagingSchedule] = useState<FixedBlock[]>([]);
  const [extraHabit, setExtraHabit] = useState('');

  const day = viewOfDay(data);
  const isSampleDay = !!day && (day.plannedBy === 'sample' || !!day.isSampleData);

  const openSetup = () => {
    setStagingSchedule(data.schedule);
    setShowScheduleModal(true);
  };

  // Links from the landing page: ?sample=1 opens the sample day, ?habit=… starts setup with that habit.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const habit = (params.get('habit') || '').trim().slice(0, 60);
    if (params.get('sample') === '1') {
      update((prev) => ({ ...prev, day: getSampleDayState() }));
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

  const handleReset = () => {
    if (window.confirm("Clear today's plan? Your setup, schedule and streaks stay saved.")) {
      update((prev) => ({ ...prev, day: null }));
    }
  };

  const handleApplyReplan = (newBlocks: PlannedBlock[], newEvent: FixedBlock) => {
    update((prev) =>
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
        onSomethingCameUp={() => setShowSomethingCameUp(true)}
        onNewPlan={openSetup}
        onReset={handleReset}
        onUpdateProgress={(id, delta) => update((prev) => addProgress(prev, id, delta))}
        onToggleComplete={(id) => update((prev) => toggleDone(prev, id))}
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
        onSample={() => update((prev) => ({ ...prev, day: getSampleDayState() }))}
      />
    );
  }

  return (
    <>
      {screen}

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
