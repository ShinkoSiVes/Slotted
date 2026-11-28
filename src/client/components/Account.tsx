import React, { useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, LoaderCircle, LogIn, LogOut, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { SyncStatus } from '../store.js';

interface AccountProps {
  user: User | null;
  authReady: boolean;
  status: SyncStatus;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onDelete: () => Promise<void>;
  compact?: boolean;
}

const statusText: Record<SyncStatus, string> = {
  guest: 'Saved on this device only',
  loading: 'Loading your plan…',
  saving: 'Saving…',
  saved: 'Saved to your account',
  offline: "Can't reach your account; saved on this device",
};

function signInMessage(err: any): string | null {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  if (code === 'auth/popup-blocked') return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
  if (code === 'auth/network-request-failed') return "Can't reach Google right now. Check your connection.";
  return "Couldn't sign in. Try again.";
}

export const Account: React.FC<AccountProps> = ({ user, authReady, status, onSignIn, onSignOut, onDelete, compact }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof MouseEvent && ref.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setOpen(false);
    } catch (err) {
      console.error(err);
      setError(signInMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!authReady) return null;

  if (!user) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => run(onSignIn)}
          disabled={busy}
          className={`btn-secondary min-h-[44px] px-3.5 text-[14px] ${compact ? 'bg-transparent' : ''}`}
          title="Sign in with Google to keep your plan on every device"
          aria-label="Sign in to an account"
        >
          {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          <span className="sm:hidden">Sign in</span>
          <span className="hidden sm:inline">Sign in to an account</span>
        </button>
        {error && (
          <p role="alert" className="menu-in absolute right-0 top-12 z-40 w-64 rounded-card bg-surface shadow-pop p-3 text-[14px] text-coral-ink">
            {error}
          </p>
        )}
      </div>
    );
  }

  const initial = (user.displayName || user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="icon-btn overflow-hidden p-0"
        aria-label="Your account"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {user.photoURL ? (
          <img src={user.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span className="text-[16px] font-extrabold">{initial}</span>
        )}
      </button>
      {open && (
        <div role="menu" className="menu-in absolute right-0 top-12 z-40 w-72 rounded-card bg-surface shadow-pop p-1.5">
          <div className="px-3 py-2.5">
            <div className="text-[15px] font-bold truncate">{user.displayName || 'Signed in'}</div>
            <div className="text-[13px] text-ink-soft truncate">{user.email}</div>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold mt-1.5 text-ink-soft">
              {status === 'offline' ? <CloudOff className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
              {statusText[status]}
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 min-h-[44px] text-[15px] font-semibold hover:bg-canvas"
            onClick={() => run(onSignOut)}
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 min-h-[44px] text-[15px] font-semibold text-coral-ink hover:bg-canvas"
            onClick={() => {
              if (
                window.confirm(
                  'Delete your Slotted account and everything saved in it? Your schedule, habits, plans and streaks will be removed for good.'
                )
              )
                run(onDelete);
            }}
          >
            <Trash2 className="w-4 h-4" /> Delete my account and data
          </button>
          <a href="/privacy" className="block px-3 py-2 text-[13px] font-semibold text-ink-soft underline underline-offset-2">
            Privacy
          </a>
          {error && <p className="px-3 pb-2 text-[13px] text-coral-ink">{error}</p>}
        </div>
      )}
    </div>
  );
};
