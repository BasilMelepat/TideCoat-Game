import { LEVELS } from "../../shared/levels";
import { computeScore, type Run } from "../../shared/rules";
import { api, ApiError, type Progress, type Session } from "./api";

interface SaveData extends Progress {
  session: Session | null;
  pending: Run[];
}

const KEY = "tidecoat-save-v1";
const EMPTY: SaveData = { session: null, unlocked: 0, best: {}, pending: [] };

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

export const setSession = (session: Session): SaveData => writeSave({ session });

export const recordRun = (run: Run): SaveData => {
  const { unlocked, best, pending } = loadSave();
  return writeSave({
    unlocked: Math.max(unlocked, Math.min(run.level + 1, LEVELS.length - 1)),
    best: { ...best, [run.level]: Math.max(best[run.level] ?? 0, computeScore(run)) },
    pending: [...pending, run],
  });
};

const flushPending = async (): Promise<void> => {
  const { session } = loadSave();
  if (!session) return;
  for (let run = loadSave().pending[0]; run; run = loadSave().pending[0]) {
    try {
      await api.submitRun(session.token, run);
    } catch (error) {
      // A rejected run will never succeed on retry, so drop it; anything else stays queued.
      if (!(error instanceof ApiError && [400, 422].includes(error.status))) throw error;
    }
    writeSave({ pending: loadSave().pending.slice(1) });
  }
};

let syncing: Promise<SaveData> | null = null;

const pullAndMerge = async (): Promise<SaveData> => {
  await flushPending();
  const { session, unlocked, best } = loadSave();
  if (!session) return loadSave();
  const remote = await api.progress(session.token);
  const merged = { ...best };
  for (const [level, score] of Object.entries(remote.best)) merged[level] = Math.max(merged[level] ?? 0, score);
  return writeSave({ unlocked: Math.max(unlocked, remote.unlocked), best: merged });
};

export const sync = (): Promise<SaveData> => {
  syncing ??= pullAndMerge()
    .catch((error: unknown) => {
      // Stale token (e.g. rotated secret): drop it so the player can register again.
      if (error instanceof ApiError && error.status === 401) return writeSave({ session: null });
      throw error;
    })
    .finally(() => {
      syncing = null;
    });
  return syncing;
};
