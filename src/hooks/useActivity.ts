import { useEffect, useState } from 'react';
import { fetchActivity, type ActivityEntry } from '../lib/api';

const memo = new Map<string, { entry: ActivityEntry; at: number }>();
const TTL = 5 * 60_000;

/** Last-commit info per path. Results are memoised for 5 minutes across views. */
export function useActivity(paths: string[], refreshKey = 0): Record<string, ActivityEntry> {
  const key = paths.join('|');
  const [state, setState] = useState<Record<string, ActivityEntry>>(() => fromMemo(paths));

  useEffect(() => {
    if (paths.length === 0) return;
    const fresh = fromMemo(paths);
    setState(fresh);
    const missing = refreshKey ? paths : paths.filter((p) => !(p in fresh));
    if (missing.length === 0) return;
    let cancelled = false;
    void fetchActivity(missing, refreshKey > 0).then((entries) => {
      const now = Date.now();
      for (const e of entries) memo.set(e.path, { entry: e, at: now });
      if (!cancelled) setState(fromMemo(paths));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, refreshKey]);

  return state;
}

function fromMemo(paths: string[]): Record<string, ActivityEntry> {
  const out: Record<string, ActivityEntry> = {};
  const now = Date.now();
  for (const p of paths) {
    const m = memo.get(p);
    if (m && now - m.at < TTL) out[p] = m.entry;
  }
  return out;
}
