import React from 'react';
import { Check, Lock, Play } from 'lucide-react';
import { Wordmark } from './Logo.js';
import { Footer } from './Footer.js';
import { todayLabel } from '../utils/time.js';

interface WelcomeProps {
  onSetup: () => void;
  onSample: () => void;
}

// A real fragment of the Today screen, played once: the classes land, a free gap shows,
// and the habit slides into it.
const Preview: React.FC = () => (
  <div data-ui className="bg-surface rounded-[20px] p-4 lg:p-5 w-full" aria-label="Preview of a planned day">
    <div className="flex items-center justify-between mb-3">
      <span className="text-[15px] font-bold">Today preview</span>
      <span className="text-[14px] text-ink-faint">{todayLabel()}</span>
    </div>
    <div className="flex flex-col gap-2.5">
      <div className="hidden lg:flex items-center gap-3 rounded-card bg-canvas px-3.5 py-3 block-in" style={{ ['--delay' as string]: '200ms' }}>
        <span className="w-8 h-8 rounded-lg bg-done-soft text-done flex items-center justify-center shrink-0">
          <Check className="w-4 h-4" strokeWidth={3} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] text-ink-soft">8:15 – 8:35 AM</div>
          <div className="text-[15px] font-semibold text-ink-soft line-through">Morning mobility</div>
        </div>
        <span className="text-[14px] font-semibold text-done">7-day streak</span>
      </div>

      <div className="rounded-card bg-block px-3.5 py-3 flex items-center justify-between block-in" style={{ ['--delay' as string]: '300ms' }}>
        <div>
          <div className="text-[14px] text-ink-soft">9:30 – 10:45 AM</div>
          <div className="text-[15px] font-semibold">BIO 204 · Cell Biology</div>
        </div>
        <span className="text-[14px] text-ink-soft">Class</span>
      </div>

      <div className="relative">
        <div
          className="absolute inset-0 rounded-card bg-canvas flex items-center justify-center text-[14px] font-semibold text-ink-soft gap-in"
          style={{ ['--delay' as string]: '650ms' }}
          aria-hidden="true"
        >
          20 min free
        </div>
        <div
          className="relative rounded-card bg-surface ring-2 ring-coral px-3.5 py-3 flex items-center gap-3 slot-in"
          style={{ ['--delay' as string]: '1150ms' }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-coral shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-[14px] text-coral-ink font-semibold">11:00 – 11:20 AM</div>
            <div className="text-[15px] font-semibold">3 chess puzzles</div>
          </div>
          <span className="text-[14px] font-bold text-coral-ink bg-coral-soft rounded-lg px-2 py-1">Slotted</span>
        </div>
      </div>

      <div className="rounded-card bg-block px-3.5 py-3 flex items-center justify-between block-in" style={{ ['--delay' as string]: '420ms' }}>
        <div>
          <div className="text-[14px] text-ink-soft">12:00 – 1:15 PM</div>
          <div className="text-[15px] font-semibold">MATH 240 · Linear Algebra</div>
        </div>
        <span className="text-[14px] text-ink-soft">Class</span>
      </div>

      <div
        className="hidden lg:flex relative rounded-card bg-surface ring-2 ring-coral/40 px-3.5 py-3 items-center gap-3 slot-in"
        style={{ ['--delay' as string]: '1400ms' }}
      >
        <span className="w-1 self-stretch rounded-full bg-coral shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-[14px] text-coral-ink font-semibold">4:00 – 6:00 PM</div>
          <div className="text-[15px] font-semibold">2 hours coding</div>
        </div>
        <span className="inline-flex items-center gap-1 text-[14px] font-bold bg-coral text-ink rounded-lg px-2.5 py-1.5">
          <Play className="w-3.5 h-3.5 fill-ink" /> 25:00
        </span>
      </div>
    </div>
  </div>
);

export const Welcome: React.FC<WelcomeProps> = ({ onSetup, onSample }) => (
  <div className="min-h-[100dvh] flex flex-col max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10">
    <header className="flex items-center justify-between py-5">
      <Wordmark animate />
      <span className="hidden lg:inline-flex items-center gap-1.5 text-[14px] text-ink-soft">
        <Lock className="w-4 h-4" /> Your schedule stays on your device.
      </span>
    </header>

    <main className="flex-1 grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,440px)] gap-8 lg:gap-12 items-center py-4 lg:py-10">
      <div className="flex flex-col">
        <h1 className="lines text-[34px] sm:text-[44px] lg:text-[54px] xl:text-[62px] leading-[1.02] font-extrabold tracking-[-0.035em]">
          <span className="line lg:whitespace-nowrap"><span data-line style={{ ['--i' as string]: 0 }}>Fit your habits into</span></span>
          <span className="line lg:whitespace-nowrap"><span data-line style={{ ['--i' as string]: 1 }}>the gaps of your day.</span></span>
        </h1>
        <p className="rise text-[17px] lg:text-[19px] text-ink-soft leading-relaxed mt-4 max-w-[36ch]" style={{ ['--i' as string]: 3 }}>
          Add your classes once and get a realistic plan that adapts when plans change.
        </p>

        <div className="lg:hidden mt-6 rise" style={{ ['--i' as string]: 4 }}>
          <Preview />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mt-7 rise" style={{ ['--i' as string]: 5 }}>
          <button type="button" onClick={onSetup} className="btn-primary sm:px-7">
            Set up my schedule
          </button>
          <button type="button" onClick={onSample} className="btn-secondary sm:px-7">
            Try a sample day
          </button>
        </div>
        <p className="lg:hidden flex items-center justify-center gap-1.5 text-[14px] text-ink-soft mt-4">
          <Lock className="w-4 h-4" /> Your schedule stays on your device.
        </p>
      </div>

      <div className="hidden lg:block rise" style={{ ['--i' as string]: 2 }}>
        <Preview />
      </div>
    </main>

    <Footer className="py-6 mx-auto lg:mx-0 text-center lg:text-left" />
  </div>
);
