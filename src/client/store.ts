import { useCallback, useEffect, useRef, useState } from 'react';
import {
  User,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as fbSignOut,
} from 'firebase/auth';
import { deleteDoc, doc, getDoc, onSnapshot, runTransaction } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase.js';
import { SavedData, clearLocal, emptyData, loadLocal, normalize, rollOver, saveLocal } from './utils/storage.js';
import { todayKey } from './utils/day.js';
import { mergeData } from './utils/merge.js';

export type SyncStatus = 'guest' | 'loading' | 'saving' | 'saved' | 'offline';

// Firestore refuses undefined values, so data is passed through JSON first.
const plain = (data: SavedData) => JSON.parse(JSON.stringify(data));
const hasContent = (d: SavedData) => !!(d.setup || d.day || d.schedule.length);
const userDoc = (uid: string) => doc(db, 'users', uid);

// One person's saved data. Always kept in this browser; when signed in, also in their account,
// synced across devices with the newest change winning.
export function useSlotted() {
  const [data, setData] = useState<SavedData>(() => rollOver(loadLocal()));
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [status, setStatus] = useState<SyncStatus>('guest');
  // A new account while this device already has a schedule: the person chooses what the account starts with.
  const [newAccountChoice, setNewAccountChoice] = useState(false);
  const choosing = useRef(false);
  const dataRef = useRef(data);
  const syncedAt = useRef(0);
  const pushTimer = useRef<number | undefined>(undefined);

  dataRef.current = data;

  const update = useCallback((change: (prev: SavedData) => SavedData) => {
    setData((prev) => {
      const next = change(prev);
      return next === prev ? prev : { ...next, updatedAt: Date.now() };
    });
  }, []);

  // Every change is saved in this browser straight away.
  useEffect(() => {
    saveLocal(data);
  }, [data]);

  // When signed in, changes go to the account a moment later (several quick taps become one write).
  useEffect(() => {
    if (!user || choosing.current || data.updatedAt <= syncedAt.current) return;
    window.clearTimeout(pushTimer.current);
    setStatus('saving');
    pushTimer.current = window.setTimeout(async () => {
      const snapshot = dataRef.current;
      try {
        // Read and write in one step: if another device saved since we last synced, the two copies are
        // combined first, so neither device's changes are lost.
        const saved = await runTransaction(db, async (tx) => {
          const ref = userDoc(user.uid);
          const current = await tx.get(ref);
          let next = snapshot;
          if (current.exists()) {
            const cloud = normalize(current.data().state);
            if (cloud.updatedAt > syncedAt.current && hasContent(cloud)) next = mergeData(snapshot, cloud);
          }
          next = { ...next, updatedAt: Math.max(next.updatedAt, Date.now()) };
          tx.set(ref, { state: plain(next), updatedAt: next.updatedAt });
          return next;
        });
        syncedAt.current = saved.updatedAt;
        // Keep anything changed on this device while saving; otherwise show the combined copy.
        setData((prev) => (prev.updatedAt > snapshot.updatedAt ? { ...mergeData(prev, saved), updatedAt: Date.now() } : rollOver(saved)));
        setStatus('saved');
      } catch (err) {
        console.error('Could not save to your account:', err);
        setStatus('offline');
      }
    }, 800);
    return () => window.clearTimeout(pushTimer.current);
  }, [data, user]);

  // Sign-in state, the first sync, and live updates from other devices.
  useEffect(() => {
    let stopLive: (() => void) | undefined;
    const stopAuth = onAuthStateChanged(auth, async (u) => {
      stopLive?.();
      stopLive = undefined;
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setStatus('guest');
        return;
      }
      setStatus('loading');
      try {
        const snap = await getDoc(userDoc(u.uid));
        const local = dataRef.current;
        const cloud = snap.exists() ? normalize(snap.data().state) : null;
        if (cloud && hasContent(cloud)) {
          // An account with a schedule keeps it; this device switches to the account's data.
          syncedAt.current = cloud.updatedAt;
          setData(rollOver(cloud));
        } else if (hasContent(local)) {
          // A new (or empty) account, and this device has a schedule: ask before saving anything.
          choosing.current = true;
          setNewAccountChoice(true);
        } else {
          syncedAt.current = cloud?.updatedAt || 0;
        }
        setStatus('saved');
        stopLive = onSnapshot(userDoc(u.uid), (live) => {
          if (choosing.current || live.metadata.hasPendingWrites || !live.exists()) return;
          const remote = normalize(live.data().state);
          const local = dataRef.current;
          if (remote.updatedAt <= local.updatedAt) return;
          if (local.updatedAt > syncedAt.current) {
            // This device has changes not saved yet: combine, then save the combined copy.
            setData({ ...mergeData(local, remote), updatedAt: Date.now() });
          } else {
            syncedAt.current = remote.updatedAt;
            setData(rollOver(remote));
          }
        });
      } catch (err) {
        console.error('Could not load your account:', err);
        setStatus('offline');
      }
    });
    return () => {
      stopLive?.();
      stopAuth();
    };
  }, []);

  // A new day can begin while the app is open, or while it sits in a background tab.
  useEffect(() => {
    let day = todayKey();
    const check = () => {
      const now = todayKey();
      if (now !== day) {
        day = now;
        update((prev) => rollOver(prev));
      }
    };
    const id = window.setInterval(check, 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [update]);

  // The answer to the new-account question: keep this device's schedule, or start the account empty.
  const chooseNewAccountStart = useCallback((keep: boolean) => {
    choosing.current = false;
    setNewAccountChoice(false);
    syncedAt.current = 0;
    if (keep) setData((prev) => ({ ...prev, updatedAt: Date.now() }));
    else setData({ ...emptyData(), updatedAt: Date.now() });
  }, []);

  const signIn = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  // Signing out also clears this browser, so the next person on a shared device sees nothing.
  const signOut = useCallback(async () => {
    window.clearTimeout(pushTimer.current);
    choosing.current = false;
    setNewAccountChoice(false);
    await fbSignOut(auth);
    clearLocal();
    syncedAt.current = 0;
    setData(emptyData());
  }, []);

  // Removes the saved data from the account and this browser, then the account itself.
  const deleteEverything = useCallback(async () => {
    window.clearTimeout(pushTimer.current);
    const u = auth.currentUser;
    if (u) {
      await deleteDoc(userDoc(u.uid));
      try {
        await deleteUser(u);
      } catch (err: any) {
        if (err?.code !== 'auth/requires-recent-login') throw err;
        await reauthenticateWithPopup(u, googleProvider);
        await deleteUser(u);
      }
    }
    clearLocal();
    syncedAt.current = 0;
    setData(emptyData());
  }, []);

  return { data, update, user, authReady, status, signIn, signOut, deleteEverything, newAccountChoice, chooseNewAccountStart };
}
