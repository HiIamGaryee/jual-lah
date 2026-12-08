import { useEffect, useState } from 'react';
import { fetchPromotionLibrary } from '../services/promotion-knowledge.service';
import type { PromotionListResponse } from '../services/promotion-knowledge.service';

export type LibraryStatus = 'loading' | 'ready' | 'error';

/**
 * Loads the canonical promotion dataset (cached in the service layer so
 * navigation between library/details never refetches).
 */
export function usePromotionLibrary(): {
  data: PromotionListResponse | null;
  status: LibraryStatus;
  error: string | null;
  retry: () => void;
} {
  const [data, setData] = useState<PromotionListResponse | null>(null);
  const [status, setStatus] = useState<LibraryStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError(null);
    fetchPromotionLibrary()
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setStatus('ready');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'NETWORK');
          setStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return { data, status, error, retry: () => setAttempt((a) => a + 1) };
}
