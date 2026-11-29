import { apiFetch } from '../utils/api.js';
import React, { useState } from 'react';
import { ArrowRight, LoaderCircle, Minimize2, SkipForward, Trash2, Zap } from 'lucide-react';
import { Sheet } from './Sheet.js';
import { fmtRange, fmtTime } from '../utils/time.js';
import { FixedBlock, Habit, PlannedBlock, ReplanConflict, DetectedEvent } from '../../shared/types.js';

interface SomethingCameUpModalProps {
  currentTime: string;
  isSampleTime?: boolean;
  wakeTime: string;
  sleepTime: string;
  fixedBlocks: FixedBlock[];
  habits: Habit[];
  currentPlan: PlannedBlock[];
  onApplyReplan: (
    newBlocks: PlannedBlock[],
    newEvent: FixedBlock,
    summary: string
  ) => void;
  onClose: () => void;
}

// A proposed block counts as moved only if its time differs from the current plan
const isMoved = (plan: { habitId: string; start: string; end: string }[], b: { habitId: string; start: string; end: string }) => {
  const orig = plan.find((p) => p.habitId === b.habitId);
  return !orig || orig.start !== b.start || orig.end !== b.end;
};

export const SomethingCameUpModal: React.FC<SomethingCameUpModalProps> = ({
  currentTime,
  isSampleTime,
  wakeTime,
  sleepTime,
  fixedBlocks,
  habits,
  currentPlan,
  onApplyReplan,
  onClose,
}) => {
  const [eventText, setEventText] = useState<string>('');
  const [isReplanning, setIsReplanning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Result state
  const [stage, setStage] = useState<'input' | 'preview'>('input');
  const [detectedEvent, setDetectedEvent] = useState<DetectedEvent | null>(null);
  const [proposedBlocks, setProposedBlocks] = useState<
    Array<{ habitId: string; start: string; end: string; reason: string }>
  >([]);
  const [conflicts, setConflicts] = useState<ReplanConflict[]>([]);
  const [summary, setSummary] = useState<string>('');
  const [conflictDecisions, setConflictDecisions] = useState<
    Record<string, 'squeeze' | 'skip' | 'remove'>
  >({});

  const samplePrompts = [
    'Barkada hangout 7–10pm',
    'Surprise quiz tomorrow, review 6–9pm',
    'Stuck in traffic, an hour late (4–5pm)',
  ];

  const handleReplan = async (promptToUse?: string) => {
    const text = promptToUse || eventText;
    if (!text.trim()) {
      setErrorMsg('Describe what came up.');
      return;
    }

    setIsReplanning(true);
    setErrorMsg(null);

    try {
      const res = await apiFetch('/api/replan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventText: text,
          currentTime,
          wakeTime,
          sleepTime,
          fixedBlocks,
          habits,
          currentPlan,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Replan failed. Try again.');
      }

      setDetectedEvent(data.detectedEvent);
      // A habit raised as a conflict is decided by the user, so never also list it as moved
      const conflictIds = new Set<string>((data.conflicts || []).map((c: ReplanConflict) => c.habitId));
      setProposedBlocks((data.blocks || []).filter((b: { habitId: string }) => !conflictIds.has(b.habitId)));
      setConflicts(data.conflicts || []);
      setSummary(data.summary || 'Day replanned.');

      // Default conflict decisions to 'squeeze' if eligible, else 'skip'
      const initialDecisions: Record<string, 'squeeze' | 'skip' | 'remove'> = {};
      (data.conflicts || []).forEach((c: ReplanConflict) => {
        initialDecisions[c.habitId] = c.canSqueeze ? 'squeeze' : 'skip';
      });
      setConflictDecisions(initialDecisions);

      setStage('preview');
    } catch (err: any) {
      console.error('Replan error:', err);
      setErrorMsg(err.message || 'Connection problem.');
    } finally {
      setIsReplanning(false);
    }
  };

  const handleConfirmAndApply = () => {
    if (!detectedEvent) return;

    // Convert detected event into a FixedBlock
    const newFixedEvent: FixedBlock = {
      id: `surprise-${Date.now()}`,
      day: 'Today',
      start: detectedEvent.start,
      end: detectedEvent.end,
      title: detectedEvent.title,
    };

    // Build the final list of planned blocks
    const finalBlocks: PlannedBlock[] = [];

    // Keep existing habits that occurred before currentTime
    const [curH, curM] = currentTime.split(':').map(Number);
    const curTotal = curH * 60 + curM;

    for (const b of currentPlan) {
      const [bH, bM] = b.start.split(':').map(Number);
      if (bH * 60 + bM < curTotal) {
        finalBlocks.push(b);
      }
    }

    // Add proposed blocks that fit
    for (const pb of proposedBlocks) {
      const orig = currentPlan.find((p) => p.habitId === pb.habitId);
      const habitDef = habits.find((h) => h.id === pb.habitId);

      if (orig && habitDef) {
        finalBlocks.push({
          ...orig,
          start: pb.start,
          end: pb.end,
          reason: pb.reason,
        });
      }
    }

    // Habits Gemini didn't mention are unchanged: keep them exactly as planned
    const decidedIds = new Set<string>([
      ...proposedBlocks.map((b) => b.habitId),
      ...conflicts.map((c) => c.habitId),
    ]);
    for (const b of currentPlan) {
      if (!decidedIds.has(b.habitId) && !finalBlocks.some((f) => f.habitId === b.habitId)) {
        finalBlocks.push(b);
      }
    }

    // Busy intervals (in minutes) so a squeezed session never overlaps anything
    const toMins = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const toHHMM = (m: number) => {
      const hh = Math.floor(m / 60);
      const mm = m % 60;
      return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
    };
    // A bedtime at or after midnight still ends today at 11:55 PM.
    const sleepMins = toMins(sleepTime) <= toMins(wakeTime) ? 23 * 60 + 55 : toMins(sleepTime);
    const busy: Array<[number, number]> = [
      ...fixedBlocks.map((f): [number, number] => [toMins(f.start), toMins(f.end)]),
      [toMins(detectedEvent.start), toMins(detectedEvent.end)],
      ...finalBlocks.map((b): [number, number] => [toMins(b.start), toMins(b.end)]),
    ];
    const findFreeSlot = (duration: number, from: number): number | null => {
      for (let s = Math.ceil(from / 5) * 5; s + duration <= sleepMins; s += 5) {
        if (!busy.some(([bs, be]) => s < be && bs < s + duration)) return s;
      }
      return null;
    };

    // Apply conflict resolutions
    for (const c of conflicts) {
      const decision = conflictDecisions[c.habitId];
      const orig = currentPlan.find((p) => p.habitId === c.habitId);
      const habitDef = habits.find((h) => h.id === c.habitId);

      if (decision === 'squeeze' && orig && habitDef) {
        // Squeeze into a shorter session in the first free slot: after the event, else any free time left today
        const squeezedMinutes = c.minMinutes || 15;
        const startMins =
          findFreeSlot(squeezedMinutes, toMins(detectedEvent.end) + 10) ??
          findFreeSlot(squeezedMinutes, curTotal);

        if (startMins !== null) {
          busy.push([startMins, startMins + squeezedMinutes]);
          finalBlocks.push({
            ...orig,
            start: toHHMM(startMins),
            end: toHHMM(startMins + squeezedMinutes),
            isSqueezed: true,
            target: habitDef.type === 'count' ? 1 : squeezedMinutes,
            unit: habitDef.unit,
            reason: `Squeezed to ${squeezedMinutes} min to fit tonight.`,
          });
        }
      }
      // 'skip' or 'remove' means omitted from today's timeline
    }

    onApplyReplan(finalBlocks, newFixedEvent, summary);
    onClose();
  };


  const moved = proposedBlocks.filter((b) => isMoved(currentPlan, b));
  const nothingMoves = !!detectedEvent && conflicts.length === 0 && moved.length === 0;

  const decisionButton = (
    habitId: string,
    value: 'squeeze' | 'skip' | 'remove',
    label: string,
    Icon: typeof Zap
  ) => (
    <button
      type="button"
      aria-pressed={conflictDecisions[habitId] === value}
      onClick={() => setConflictDecisions({ ...conflictDecisions, [habitId]: value })}
      className="choice flex-1 px-2 text-[13px]"
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {label}
    </button>
  );

  return (
    <Sheet
      title="Something came up?"
      subtitle={
        <>
          Tell Slotted what changed and review the new plan. Replanning from {fmtTime(currentTime)}
          {isSampleTime ? ", the sample day's pretend time." : '.'}
        </>
      }
      onBack={stage === 'preview' ? () => setStage('input') : onClose}
      direction={stage === 'preview' ? 'forward' : 'forward'}
      footer={
        stage === 'input' ? (
          <button
            type="button"
            onClick={() => handleReplan()}
            disabled={isReplanning || !eventText.trim()}
            className="btn-primary w-full"
          >
            {isReplanning ? (
              <>
                <LoaderCircle className="w-4 h-4 animate-spin" /> Replanning your day…
              </>
            ) : (
              'Replan my day'
            )}
          </button>
        ) : (
          <div className="flex gap-2.5">
            <button type="button" onClick={() => setStage('input')} className="btn-secondary bg-canvas">
              Change it
            </button>
            <button type="button" onClick={handleConfirmAndApply} className="btn-primary flex-1">
              Confirm replan
            </button>
          </div>
        )
      }
    >
      {stage === 'input' ? (
        <div key="input" className="screen-back">
          <section className="bg-surface rounded-[20px] p-4">
            <label htmlFor="came-up" className="block text-[15px] font-bold mb-2">
              What came up?
            </label>
            <textarea
              id="came-up"
              rows={3}
              value={eventText}
              onChange={(e) => setEventText(e.target.value)}
              placeholder="barkada hangout 7–10pm"
              className="field py-3 resize-none"
            />
            {errorMsg && (
              <p role="alert" className="mt-3 text-[14px] text-coral-ink bg-coral-soft rounded-xl px-3 py-2.5">
                {errorMsg}
              </p>
            )}
          </section>

          <h3 className="text-[15px] font-bold mt-5 mb-2 px-1">Or try one of these</h3>
          <div className="flex flex-col gap-2">
            {samplePrompts.map((p, i) => (
              <button
                key={p}
                type="button"
                disabled={isReplanning}
                onClick={() => {
                  setEventText(p);
                  handleReplan(p);
                }}
                className="choice bg-surface justify-between min-h-[52px] px-4 text-[15px] text-ink rise"
                style={{ ['--i' as string]: i }}
              >
                {p}
                <ArrowRight className="w-4 h-4 text-ink-soft" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div key="preview" className="screen-in flex flex-col gap-4">
          {detectedEvent && (
            <section className="bg-coral-soft rounded-[20px] px-4 py-3.5">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-coral-ink">
                <Zap className="w-3.5 h-3.5" /> {fmtRange(detectedEvent.start, detectedEvent.end)}
              </div>
              <div className="text-[17px] font-bold mt-0.5">{detectedEvent.title}</div>
              {detectedEvent.notes && <p className="text-[14px] text-ink-soft mt-1">{detectedEvent.notes}</p>}
            </section>
          )}

          {nothingMoves ? (
            <p className="bg-surface rounded-[20px] px-4 py-4 text-[15px] font-semibold">
              Your plan already works around this. Nothing needs to move.
            </p>
          ) : (
            summary && <p className="text-[15px] text-ink-soft px-1">{summary}</p>
          )}

          {moved.length > 0 && (
            <section>
              <h3 className="text-[16px] font-bold mb-2 px-1">Moved to a new time</h3>
              <ul className="flex flex-col gap-2">
                {moved.map((b, i) => {
                  const habit = habits.find((h) => h.id === b.habitId);
                  const orig = currentPlan.find((p) => p.habitId === b.habitId);
                  return (
                    <li key={b.habitId} className="bg-surface rounded-card px-4 py-3 rise" style={{ ['--i' as string]: i }}>
                      <div className="text-[16px] font-bold">{habit?.title || 'Habit'}</div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[14px] mt-0.5">
                        {orig && <span className="text-ink-faint line-through">{fmtRange(orig.start, orig.end)}</span>}
                        <ArrowRight className="w-3.5 h-3.5 text-ink-soft" />
                        <span className="font-bold text-coral-ink">{fmtRange(b.start, b.end)}</span>
                      </div>
                      <p className="text-[14px] text-ink-soft mt-1">{b.reason}</p>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {conflicts.length > 0 && (
            <section>
              <div className="flex items-baseline justify-between mb-2 px-1">
                <h3 className="text-[16px] font-bold">Review conflicting habits</h3>
                <span className="text-[14px] text-ink-soft">{conflicts.length} affected</span>
              </div>
              <ul className="flex flex-col gap-2.5">
                {conflicts.map((c, i) => {
                  const orig = currentPlan.find((p) => p.habitId === c.habitId);
                  return (
                    <li key={c.habitId} className="bg-surface rounded-[20px] p-4 rise" style={{ ['--i' as string]: i + moved.length }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-coral-ink">
                          {orig ? `Was ${fmtRange(orig.start, orig.end)}` : 'No room left'}
                        </span>
                        <span className="text-[12px] font-bold text-coral-ink bg-coral-soft rounded-md px-1.5 py-0.5">Conflict</span>
                      </div>
                      <div className="text-[16px] font-bold mt-0.5">{c.habitTitle}</div>
                      <p className="text-[14px] text-ink-soft mt-0.5">{c.reason}</p>
                      <div className="flex gap-1.5 mt-3" role="group" aria-label={`What to do with ${c.habitTitle}`}>
                        {c.canSqueeze && decisionButton(c.habitId, 'squeeze', `Squeeze to ${c.minMinutes} min`, Minimize2)}
                        {decisionButton(c.habitId, 'skip', 'Skip today', SkipForward)}
                        {decisionButton(c.habitId, 'remove', 'Remove', Trash2)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </Sheet>
  );
};
