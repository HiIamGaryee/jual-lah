import { useCallback, useEffect, useRef, useState } from 'react';
import { profitService } from '../services/profit.service';
import type { EvaluateRequestPayload, EvaluateResponse } from '../services/profit.service';
import { subscribeProducts } from '@/features/products/repositories/local-products.repository';

export type EvaluationStatus = 'idle' | 'calculating' | 'calculated' | 'error' | 'outdated';

/**
 * Financial evaluation hook. Calls the local shared financial engine and
 * marks results as outdated when inputs change (never shows stale numbers
 * as current). Debounced submission, no request per keystroke.
 */
export function useProfitEvaluation() {
  const [status, setStatus] = useState<EvaluationStatus>('idle');
  const [data, setData] = useState<EvaluateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outdatedReason, setOutdatedReason] = useState<'input' | 'product' | null>(null);
  const timerRef = useRef<number | null>(null);

  const calculate = useCallback(
    (payload: EvaluateRequestPayload, { debounceMs = 400 } = {}) => {
      setStatus((prev) => (prev === 'calculated' ? 'outdated' : prev));
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setStatus('calculating');
        setError(null);
        profitService
          .evaluate(payload)
          .then((result) => {
            setData(result);
            setStatus('calculated');
          })
          .catch((err) => {
            setError(err instanceof Error ? err.message : 'NETWORK');
            setStatus('error');
          });
      }, debounceMs);
    },
    [],
  );

  useEffect(() => {
    const unsubscribe = subscribeProducts(() => { setOutdatedReason('product'); setStatus((current) => current === 'calculated' ? 'outdated' : current); });
    return () => {
      unsubscribe();
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  /** Sets a result directly (simulator simple mode uses the same response shape). */
  const setManualResult = (result: EvaluateResponse) => {
    setData(result);
    setStatus('calculated');
    setError(null);
    setOutdatedReason(null);
  };

  const markOutdated = () => { setOutdatedReason('input'); setStatus((current) => current === 'calculated' ? 'outdated' : current); };
  const setCalculationError = (message: string) => { setError(message); setStatus('error'); };

  return { status, data, error, outdatedReason, calculate, setManualResult, markOutdated, setCalculationError };
}
