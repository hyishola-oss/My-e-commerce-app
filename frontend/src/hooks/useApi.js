import { useCallback, useEffect, useRef, useState } from 'react';

// Runs an async function and tracks { data, error, loading }.
// - Keeps the previous data on screen while a new request runs (no flicker between pages).
// - Ignores answers that arrive late from an OLDER request (typing fast in a filter, for example).
export function useApi(fn, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      if (id === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === latest.current && error.code !== 'CANCELLED') setState((s) => ({ ...s, error, loading: false }));
    }
  }, deps);

  useEffect(() => {
    if (enabled) run();
    else setState((s) => ({ ...s, loading: false }));
  }, [run, enabled]);

  return { ...state, reload: run };
}
