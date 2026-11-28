import React, { useLayoutEffect, useRef } from 'react';
import { Moon, Sun, Zap } from 'lucide-react';
import { FixedBlock, Habit, PlannedBlock } from '../../shared/types.js';
import { HabitCard } from './HabitCard.js';
import { fmtRange, fmtTime, toMins } from '../utils/time.js';

interface TimelineProps {
  wakeTime: string;
  sleepTime: string;
  fixedBlocks: FixedBlock[];
  habits: Habit[];
  plan: PlannedBlock[];
  isSampleData?: boolean;
  onUpdateProgress: (habitId: string, delta: number) => void;
  onToggleComplete: (habitId: string) => void;
  onEdit?: (habitId: string) => void;
}

type Item =
  | { kind: 'wake'; key: string; time: string }
  | { kind: 'sleep'; key: string; time: string }
  | { kind: 'fixed'; key: string; time: string; block: FixedBlock }
  | { kind: 'habit'; key: string; time: string; block: PlannedBlock; habit?: Habit };

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const Timeline: React.FC<TimelineProps> = ({
  wakeTime,
  sleepTime,
  fixedBlocks,
  habits,
  plan,
  isSampleData,
  onUpdateProgress,
  onToggleComplete,
  onEdit,
}) => {
  // Bedtime after midnight sorts last, not first.
  const order = (i: Item) => (i.kind === 'sleep' && toMins(i.time) <= toMins(wakeTime) ? 24 * 60 + toMins(i.time) : toMins(i.time));
  const items: Item[] = [
    { kind: 'wake' as const, key: 'wake', time: wakeTime },
    ...fixedBlocks.map((block) => ({ kind: 'fixed' as const, key: `f-${block.id}`, time: block.start, block })),
    ...plan.map((block) => ({
      kind: 'habit' as const,
      key: `h-${block.habitId}`,
      time: block.start,
      block,
      habit: habits.find((h) => h.id === block.habitId),
    })),
    { kind: 'sleep' as const, key: 'sleep', time: sleepTime },
  ].sort((a, b) => order(a) - order(b));

  // Replans move cards to new places in the list. Each card glides from where it was to
  // where it is now (FLIP), so the reshuffle is visible. Only runs when the order changes.
  const nodes = useRef(new Map<string, HTMLElement>());
  const previous = useRef(new Map<string, number>());
  const firstRender = useRef(true);
  const signature = items.map((i) => `${i.key}@${i.time}`).join('|');

  useLayoutEffect(() => {
    const next = new Map<string, number>();
    const animate = !firstRender.current && !reduceMotion();
    nodes.current.forEach((el, key) => {
      const top = el.offsetTop;
      next.set(key, top);
      const before = previous.current.get(key);
      if (!animate) return;
      if (before === undefined) {
        el.animate(
          [
            { opacity: 0, transform: 'translateX(32px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 560, delay: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
        );
      } else if (Math.abs(before - top) > 1) {
        el.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], {
          duration: 620,
          easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
        });
      }
    });
    previous.current = next;
    firstRender.current = false;
  }, [signature]);

  const bind = (key: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(key, el);
    else nodes.current.delete(key);
  };

  // On first load the classes land first, then each habit slides into its gap.
  let fixedIndex = 0;
  let habitIndex = 0;

  return (
    <ol className="relative flex flex-col gap-2.5" aria-label="Today's plan">
      {items.map((item) => {
        if (item.kind === 'wake' || item.kind === 'sleep') {
          const Icon = item.kind === 'wake' ? Sun : Moon;
          return (
            <li
              key={item.key}
              ref={bind(item.key)}
              className="flex items-center gap-2 px-1 py-1 text-[14px] text-ink-soft block-in"
            >
              <Icon className="w-4 h-4" />
              <span className="font-semibold text-ink">{fmtTime(item.time)}</span>
              {item.kind === 'wake' ? 'Wake up' : 'Bedtime'}
            </li>
          );
        }

        if (item.kind === 'fixed') {
          const surprise = item.block.id.startsWith('surprise');
          const delay = firstRender.current ? `${fixedIndex++ * 70 + 100}ms` : '0ms';
          return (
            <li
              key={item.key}
              ref={bind(item.key)}
              className={`rounded-card px-4 py-3 flex items-center justify-between gap-3 ${firstRender.current ? "block-in" : ""} ${
                surprise ? 'bg-coral-soft' : 'bg-block'
              }`}
              style={{ ['--delay' as string]: delay }}
            >
              <div className="min-w-0">
                <div className="text-[13px] text-ink-soft">{fmtRange(item.block.start, item.block.end)}</div>
                <div className="text-[16px] font-semibold leading-snug">{item.block.title}</div>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[13px] shrink-0 ${
                  surprise ? 'text-coral-ink font-semibold' : 'text-ink-soft'
                }`}
              >
                {surprise && <Zap className="w-3.5 h-3.5" />}
                {surprise ? 'Came up' : 'Class'}
              </span>
            </li>
          );
        }

        const delay = firstRender.current ? `${habitIndex++ * 110 + 520}ms` : '0ms';
        return (
          <li
            key={item.key}
            ref={bind(item.key)}
            className={firstRender.current ? "slot-in" : undefined}
            style={{ ['--delay' as string]: delay }}
          >
            <HabitCard
              block={item.block}
              streak={item.habit?.streak ?? 0}
              isSampleData={isSampleData}
              onUpdateProgress={onUpdateProgress}
              onToggleComplete={onToggleComplete}
              onEdit={onEdit}
            />
          </li>
        );
      })}
    </ol>
  );
};
