import { useCallback, useState } from 'react';

/**
 * Pagination state that snaps back to page 1 whenever any part of `resetKey` changes
 * (branch scope, filters, search text). The reset is derived during render, so no effect is needed.
 */
export function useResetPage(resetKey: string): [number, (page: number) => void] {
  const [state, setState] = useState<{ key: string; page: number }>({ key: resetKey, page: 1 });
  const page = state.key === resetKey ? state.page : 1;
  const setPage = useCallback(
    (next: number) => {
      setState({ key: resetKey, page: next });
    },
    [resetKey],
  );
  return [page, setPage];
}
