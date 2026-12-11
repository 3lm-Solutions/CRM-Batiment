import { useState } from 'react';

const memes = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

/**
 * Runs `action` (state updates of the same component) during render, on the first render and
 * each time one of `deps` changes. Same result as `useEffect(action, deps)` without the extra
 * render and without showing old values for one frame: the « adjust state when a prop changes »
 * pattern of the React docs (https://react.dev/learn/you-might-not-need-an-effect).
 * Only for state updates: anything else (a request, a mutation reset) stays in an effect.
 */
export function useSurChangement(deps: readonly unknown[], action: () => void): void {
  const [precedentes, setPrecedentes] = useState<readonly unknown[] | null>(null);
  if (precedentes === null || !memes(precedentes, deps)) {
    setPrecedentes(deps);
    action();
  }
}
