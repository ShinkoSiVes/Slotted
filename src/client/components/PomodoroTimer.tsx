import { useEffect, useRef, useState } from 'react';

const WORK_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

// A 25/5 pomodoro. Each finished focus sprint logs 25 minutes toward the habit.
export function usePomodoro(onSessionComplete: (minutes: number) => void) {
  const [mode, setMode] = useState<'work' | 'break'>('work');
  const [timeLeft, setTimeLeft] = useState<number>(WORK_SECONDS);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [started, setStarted] = useState<boolean>(false);
  const done = useRef(onSessionComplete);
  done.current = onSessionComplete;

  useEffect(() => {
    if (!isRunning) return;
    if (timeLeft <= 0) {
      if (mode === 'work') {
        done.current(25);
        setMode('break');
        setTimeLeft(BREAK_SECONDS);
      } else {
        setMode('work');
        setTimeLeft(WORK_SECONDS);
      }
      setIsRunning(false);
      return;
    }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [isRunning, timeLeft, mode]);

  const total = mode === 'work' ? WORK_SECONDS : BREAK_SECONDS;

  return {
    mode,
    isRunning,
    started,
    label: `${String(Math.floor(timeLeft / 60)).padStart(2, '0')}:${String(timeLeft % 60).padStart(2, '0')}`,
    elapsed: (total - timeLeft) / total,
    toggle: () => {
      setStarted(true);
      setIsRunning((r) => !r);
    },
    reset: () => {
      setIsRunning(false);
      setTimeLeft(total);
    },
    logNow: () => done.current(25),
  };
}
