import React, { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';

interface SheetProps {
  title: string;
  subtitle?: React.ReactNode;
  onBack: () => void;
  backLabel?: string;
  footer?: React.ReactNode;
  // Bar under the header for multi-step flows: which segment is current, out of how many.
  progress?: { current: number; total: number };
  direction?: 'forward' | 'back';
  children: React.ReactNode;
}

// A full screen on phones, a centred dialog on larger screens.
export const Sheet: React.FC<SheetProps> = ({
  title,
  subtitle,
  onBack,
  backLabel = 'Back',
  footer,
  progress,
  direction = 'forward',
  children,
}) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const backRef = useRef(onBack);
  backRef.current = onBack;

  // Runs once when the sheet opens. (It must not re-run on every keystroke, or focus would jump
  // back to the title while someone is typing.)
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    headingRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') backRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 md:flex md:items-center md:justify-center md:p-6">
      <div className="hidden md:block absolute inset-0 bg-ink/40 backdrop-in" onClick={onBack} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className={`relative flex flex-col h-full w-full bg-canvas md:h-auto md:max-h-[88vh] md:max-w-[520px] md:rounded-[20px] md:overflow-hidden md:shadow-pop ${
          direction === 'back' ? 'screen-back' : 'screen-in'
        }`}
      >
        <header className="px-4 pt-4 pb-3 md:px-6 md:pt-6">
          <div className="flex items-start gap-3">
            <button type="button" onClick={onBack} className="icon-btn shrink-0" aria-label={backLabel}>
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 pt-0.5">
              <h2
                id="sheet-title"
                ref={headingRef}
                tabIndex={-1}
                className="text-[24px] leading-[1.15] font-extrabold tracking-[-0.02em] outline-none"
              >
                {title}
              </h2>
              {subtitle && <p className="text-[15px] text-ink-soft mt-1 leading-snug">{subtitle}</p>}
            </div>
          </div>
          {progress && (
            <div
              className="flex gap-1.5 mt-4"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={progress.total}
              aria-valuenow={progress.current}
              aria-label={`Part ${progress.current} of ${progress.total}`}
            >
              {Array.from({ length: progress.total }, (_, i) => (
                <span key={i} className="h-1.5 flex-1 rounded-full bg-block overflow-hidden">
                  <span
                    className="fill-bar block h-full bg-coral"
                    style={{ transform: `scaleX(${i < progress.current ? 1 : 0})` }}
                  />
                </span>
              ))}
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-4 pb-6 md:px-6">{children}</div>

        {footer && (
          <div className="px-4 py-3 bg-surface shadow-float md:px-6 md:py-4 pb-[max(12px,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
