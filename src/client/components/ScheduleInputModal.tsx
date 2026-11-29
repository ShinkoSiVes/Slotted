import { apiFetch } from '../utils/api.js';
import React, { useRef, useState } from 'react';
import { Check, FileText, ImageUp, LoaderCircle, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { FixedBlock } from '../../shared/types.js';
import { Sheet } from './Sheet.js';
import { fmtRange } from '../utils/time.js';

interface ScheduleInputModalProps {
  initialBlocks: FixedBlock[];
  onContinue: (blocks: FixedBlock[]) => void;
  onClose: () => void;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// Classes without a weekday happen every day.
const isDaily = (day?: string) => !day || /^(today|every day)/i.test(day);
const dayLabel = (day?: string) => (isDaily(day) ? 'Daily' : day!.slice(0, 3));

export const ScheduleInputModal: React.FC<ScheduleInputModalProps> = ({ initialBlocks, onContinue, onClose }) => {
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [textSchedule, setTextSchedule] = useState<string>('');
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [message, setMessage] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<FixedBlock[]>(initialBlocks);
  const [editing, setEditing] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // What was last sent to be read, so the same file or text is never read twice.
  const [lastRead, setLastRead] = useState<string>('');
  const keyOf = (f: File | null, text: string) => (f ? `file:${f.name}:${f.size}:${f.lastModified}` : `text:${text.trim()}`);

  // Reads a schedule with Gemini and adds the classes it finds to the list (skipping ones already there).
  // Returns the updated list, or null when nothing could be read.
  const handleExtract = async (input?: { file?: File | null; text?: string }): Promise<FixedBlock[] | null> => {
    const useFile = input && 'file' in input ? input.file ?? null : file;
    const useText = input?.text ?? textSchedule;
    if (!useFile && !useText.trim()) {
      setMessage('Upload a screenshot or PDF, or type your classes first.');
      return null;
    }
    setIsExtracting(true);
    setMessage(null);
    try {
      let res: Response;
      if (useFile) {
        const formData = new FormData();
        formData.append('scheduleImage', useFile);
        res = await apiFetch('/api/schedule/extract', { method: 'POST', body: formData });
      } else {
        res = await apiFetch('/api/schedule/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: useText }),
        });
      }
      const data = await res.json().catch(() => ({}));
      setLastRead(keyOf(useFile, useText));
      if (data.fixedBlocks && data.fixedBlocks.length > 0) {
        const same = (x: FixedBlock, y: FixedBlock) =>
          (x.day || '').toLowerCase() === (y.day || '').toLowerCase() && x.start === y.start && x.title.toLowerCase() === y.title.toLowerCase();
        const added = (data.fixedBlocks as FixedBlock[]).filter((n) => !blocks.some((o) => same(o, n)));
        const next = [...blocks, ...added];
        setBlocks(next);
        setMessage(added.length ? `Found ${added.length} ${added.length === 1 ? 'class' : 'classes'}. Check them below.` : 'Those classes are already in your list.');
        return next;
      }
      setMessage(data.error || "Couldn't read that schedule. Add your classes below instead.");
      return null;
    } catch (err) {
      console.error('Extract error:', err);
      setMessage("Can't reach the server right now. Add your classes below instead.");
      return null;
    } finally {
      setIsExtracting(false);
    }
  };

  // Picking a file starts reading it straight away.
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;
    if (selected.size > 4 * 1024 * 1024) {
      setMessage('That file is over 4 MB. Try a smaller screenshot or PDF.');
      return;
    }
    setFile(selected);
    setMessage(null);
    const reader = new FileReader();
    reader.onload = () => setFilePreview(reader.result as string);
    reader.readAsDataURL(selected);
    void handleExtract({ file: selected });
  };

  // Continue reads anything not yet read first, so an uploaded schedule is never left behind.
  const handleContinue = async () => {
    const pending = (file || textSchedule.trim()) && keyOf(file, textSchedule) !== lastRead;
    if (pending) {
      const found = await handleExtract();
      if (!found && blocks.length === 0) return;
      onContinue(found || blocks);
      return;
    }
    onContinue(blocks);
  };

  const updateBlock = (index: number, field: keyof FixedBlock, value: string) => {
    const copy = [...blocks];
    copy[index] = { ...copy[index], [field]: value };
    setBlocks(copy);
  };

  const addBlock = () => {
    const id = `fb-${Date.now()}`;
    setBlocks([...blocks, { id, day: 'Every day', start: '15:00', end: '16:00', title: 'New class' }]);
    setEditing(id);
  };

  return (
    <Sheet
      title="Add your schedule"
      subtitle="Upload a screenshot or PDF, or type your classes."
      onBack={onClose}
      progress={{ current: 1, total: 5 }}
      footer={
        <button type="button" onClick={handleContinue} disabled={isExtracting} className="btn-primary w-full">
          {isExtracting ? 'Reading your schedule…' : 'Continue'}
        </button>
      }
    >
      <section className="bg-surface rounded-[20px] p-4 rise">
        <input ref={fileInputRef} type="file" accept="image/*,application/pdf,.pdf" onChange={handleFileChange} className="sr-only" id="schedule-file" />
        <label
          htmlFor="schedule-file"
          className="flex flex-col items-center justify-center gap-1.5 rounded-card bg-canvas border-2 border-dashed border-block-strong px-4 py-6 text-center cursor-pointer transition-colors hover:border-ink-faint"
        >
          {filePreview ? (
            <>
              {file?.type === 'application/pdf' ? (
                <span className="flex items-center gap-2 text-[15px] font-bold max-w-full">
                  <FileText className="w-6 h-6 shrink-0" />
                  <span className="truncate">{file.name}</span>
                </span>
              ) : (
                <img src={filePreview} alt="Your schedule screenshot" className="max-h-40 rounded-lg object-contain" />
              )}
              <span className="text-[14px] font-semibold text-ink-soft mt-1">Change file</span>
            </>
          ) : (
            <>
              <ImageUp className="w-6 h-6" />
              <span className="text-[15px] font-bold">Upload a photo, screenshot or PDF of your schedule</span>
              <span className="text-[13px] text-ink-faint">PDF, PNG, JPG, WebP or HEIC, up to 4 MB</span>
            </>
          )}
        </label>

        <label htmlFor="schedule-text" className="block text-[14px] font-semibold text-ink-soft mt-4 mb-1.5">
          Or type or paste your classes
        </label>
        <textarea
          id="schedule-text"
          rows={2}
          value={textSchedule}
          onChange={(e) => setTextSchedule(e.target.value)}
          placeholder="MWF 9:30–10:45 Bio 204, TTh 2–3:15 CS 310"
          className="field py-3 resize-none"
        />

        <button
          type="button"
          onClick={() => void handleExtract()}
          disabled={isExtracting || (!file && !textSchedule.trim())}
          className="btn-quiet w-full mt-3"
        >
          {isExtracting ? (
            <>
              <LoaderCircle className="w-4 h-4 animate-spin" /> Reading your schedule…
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" /> Read it with Gemini
            </>
          )}
        </button>

        {message && (
          <p role="status" className="mt-3 text-[14px] text-coral-ink bg-coral-soft rounded-xl px-3 py-2.5 rise">
            {message}
          </p>
        )}
      </section>

      <section className="mt-5 rise" style={{ ['--i' as string]: 1 }}>
        <div className="flex items-center justify-between mb-2 px-1">
          <h3 className="text-[17px] font-bold">Classes found</h3>
          <span className="text-[14px] text-ink-soft">
            {blocks.length} {blocks.length === 1 ? 'class' : 'classes'}
          </span>
        </div>

        {blocks.length === 0 ? (
          <p className="bg-surface rounded-card px-4 py-5 text-[15px] text-ink-soft">
            No classes yet. Read your schedule above, or add them one by one.
          </p>
        ) : (
          <ul className="bg-surface rounded-[20px] overflow-hidden">
            {blocks.map((b, i) => {
              const isEditing = editing === b.id;
              return (
                <li key={b.id || i} className={`px-4 py-3 ${i % 2 ? 'bg-canvas/50' : ''}`}>
                  {isEditing ? (
                    <div className="flex flex-col gap-2">
                      <input
                        aria-label="Class name"
                        value={b.title}
                        onChange={(e) => updateBlock(i, 'title', e.target.value)}
                        className="field font-semibold"
                      />
                      <select
                        aria-label="Day"
                        value={isDaily(b.day) ? 'Every day' : b.day}
                        onChange={(e) => updateBlock(i, 'day', e.target.value)}
                        className="field font-semibold"
                      >
                        <option value="Every day">Every day</option>
                        {WEEKDAYS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2">
                        <input aria-label="Start time" type="time" value={b.start} onChange={(e) => updateBlock(i, 'start', e.target.value)} className="field" />
                        <span className="text-ink-soft">to</span>
                        <input aria-label="End time" type="time" value={b.end} onChange={(e) => updateBlock(i, 'end', e.target.value)} className="field" />
                        <button type="button" className="icon-btn bg-coral shrink-0" onClick={() => setEditing(null)} aria-label="Done editing">
                          <Check className="w-5 h-5" strokeWidth={3} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <span className="w-11 text-[13px] font-semibold text-ink-soft shrink-0" title={b.day}>
                        {dayLabel(b.day)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-semibold truncate">{b.title}</div>
                        <div className="text-[13px] text-ink-soft">{fmtRange(b.start, b.end)}</div>
                      </div>
                      <button type="button" className="icon-btn w-10 h-10 bg-transparent" onClick={() => setEditing(b.id)} aria-label={`Edit ${b.title}`}>
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn w-10 h-10 bg-transparent text-coral-ink"
                        onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}
                        aria-label={`Remove ${b.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <button type="button" onClick={addBlock} className="btn-secondary w-full mt-3">
          <Plus className="w-4 h-4" /> Add a class
        </button>
      </section>
    </Sheet>
  );
};
