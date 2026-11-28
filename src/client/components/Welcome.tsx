import React from 'react';
import { CalendarDays, ListChecks, Lock, Sparkles } from 'lucide-react';
import { Wordmark } from './Logo.js';
import { Footer } from './Footer.js';

interface WelcomeProps {
  account: React.ReactNode;
  onSetup: () => void;
  onSample: () => void;
}

// How Slotted works, in three steps. No example data here: that appears only after "Try a sample day".
const STEPS = [
  { Icon: CalendarDays, title: 'Add your classes', text: 'Snap your class schedule or type it in. Fix anything it reads wrong.' },
  { Icon: ListChecks, title: 'List your habits', text: 'Five quick questions: your habits, your hours, your energy, how firm to be.' },
  { Icon: Sparkles, title: 'Get today planned', text: 'Each habit is slotted into a free gap, and moves when something comes up.' },
];

const HowItWorks: React.FC = () => (
  <ol className="bg-surface rounded-[20px] p-4 lg:p-5 w-full flex flex-col gap-2.5" aria-label="How it works">
    {STEPS.map(({ Icon, title, text }, i) => (
      <li
        key={title}
        className={`flex items-start gap-3.5 rounded-card px-4 py-3.5 ${i === 2 ? 'bg-coral-soft' : 'bg-canvas'} ${i === 2 ? 'slot-in' : 'block-in'}`}
        style={{ ['--delay' as string]: `${300 + i * 160}ms` }}
      >
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${i === 2 ? 'bg-coral text-ink' : 'bg-surface text-ink'}`}>
          <Icon className="w-5 h-5" />
        </span>
        <span>
          <span className="block text-[16px] font-bold">{title}</span>
          <span className="block text-[14px] text-ink-soft leading-snug mt-0.5">{text}</span>
        </span>
      </li>
    ))}
  </ol>
);

export const Welcome: React.FC<WelcomeProps> = ({ account, onSetup, onSample }) => (
  <div className="min-h-[100dvh] flex flex-col max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10">
    <header className="relative z-20 flex items-center justify-between py-5">
      <Wordmark animate />
      {account}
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
          <HowItWorks />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mt-7 rise" style={{ ['--i' as string]: 5 }}>
          <button type="button" onClick={onSetup} className="btn-primary sm:px-7">
            Set up my schedule
          </button>
          <button type="button" onClick={onSample} className="btn-secondary sm:px-7">
            Try a sample day
          </button>
        </div>
        <p className="flex items-center justify-center sm:justify-start gap-1.5 text-[14px] text-ink-soft mt-4">
          <Lock className="w-4 h-4" /> Works without an account. Sign in to an account to keep your plan on every device.
        </p>
      </div>

      <div className="hidden lg:block rise" style={{ ['--i' as string]: 2 }}>
        <HowItWorks />
      </div>
    </main>

    <Footer className="py-6 mx-auto lg:mx-0 text-center lg:text-left" />
  </div>
);
