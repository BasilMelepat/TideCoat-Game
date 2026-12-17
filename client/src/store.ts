import { LEVELS } from "../../shared/levels";
import { computeScore, type Run } from "../../shared/rules";
import { api, ApiError, type Progress, type Session } from "./api";

interface SaveData extends Progress {
  session: Session | null;
  owner: string | null;
  pending: Run[];
}

const KEY = "tidecoat-save-v1";
const EMPTY: SaveData = { session: null, owner: null, unlocked: 0, best: {}, pending: [] };

export const loadSave = (): SaveData => {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<SaveData>) };
  } catch {
    return EMPTY;
  }
};

const writeSave = (patch: Partial<SaveData>): SaveData => {
  const next = { ...loadSave(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (error) {
    console.warn("Save not persisted", error);
  }
  return next;
};

let syncing: Promise<SaveData> | null = null;

export const setSession = (session: Session): SaveData => {
  const { owner } = loadSave();
  const nickname = session.nickname.toLowerCase();
  syncing = null;
  // Guest progress carries into the first account; another account's progress never does.
  const reset = owner && owner !== nickname ? EMPTY : {};
  return writeSave({ ...reset, session, owner: nickname });
};

export const logout = (): SaveData => {
  syncing = null;
  return writeSave(EMPTY);
};

const isCurrent = (token: string): boolean => loadSave().session?.token === token;

export const recordRun = (run: Run): SaveData => {
  const { unlocked, best, pending } = loadSave();
  return writeSave({
    unlocked: Math.max(unlocked, Math.min(run.level + 1, LEVELS.length - 1)),
    best: { ...best, [run.level]: Math.max(best[run.level] ?? 0, computeScore(run)) },
    pending: [...pending, run],
  });
};

const flushPending = async (token: string): Promise<void> => {
  for (let run = loadSave().pending[0]; run && isCurrent(token); run = loadSave().pending[0]) {
    try {
      await api.submitRun(token, run);
    } catch (error) {
      // A rejected run will never succeed on retry, so drop it; anything else stays queued.
      if (!(error instanceof ApiError && [400, 422].includes(error.status))) throw error;
    }
    if (isCurrent(token)) writeSave({ pending: loadSave().pending.slice(1) });
  }
};

const pullAndMerge = async (token: string): Promise<SaveData> => {
  await flushPending(token);
  const remote = await api.progress(token);
  // The player may have logged out or switched accounts while the request was in flight.
  if (!isCurrent(token)) return loadSave();
  const { unlocked, best } = loadSave();
  const merged = { ...best };
  for (const [level, score] of Object.entries(remote.best)) merged[level] = Math.max(merged[level] ?? 0, score);
  return writeSave({ unlocked: Math.max(unlocked, remote.unlocked), best: merged });
};

export const sync = (): Promise<SaveData> => {
  const token = loadSave().session?.token;
  if (!token) return Promise.resolve(loadSave());
  syncing ??= pullAndMerge(token)
    .catch((error: unknown) => {
      // Expired or invalid session: keep local progress and ask the player to log in again.
      if (error instanceof ApiError && error.status === 401) {
        return isCurrent(token) ? writeSave({ session: null }) : loadSave();
      }
      throw error;
    })
    .finally(() => {
      syncing = null;
    });
  return syncing;
};
