import { useCallback, useEffect, useRef, useState } from 'react';
import { productsService } from '../services/products.service';
import { localProductsRepository, subscribeProducts } from '../repositories/local-products.repository';
import type {
  Product, ProductQueryParams, ProductSummary, ProductListResult,
} from '../types/product.types';

export type ProductsStatus = 'loading' | 'ready' | 'error';

const DEFAULT_QUERY: ProductQueryParams = {
  search: '',
  category: undefined,
  status: 'active',
  sort: 'newest',
  page: 1,
  limit: 20,
};

/**
 * Local product data hook with list and summary refresh after mutations.
 */
export function useProducts(initialQuery?: Partial<ProductQueryParams>) {
  const [query, setQuery] = useState<ProductQueryParams>({ ...DEFAULT_QUERY, ...initialQuery });
  const [data, setData] = useState<ProductListResult | null>(null);
  const [status, setStatus] = useState<ProductsStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const fetchList = useCallback(
    async (nextQuery: ProductQueryParams) => {
      const requestId = ++requestIdRef.current;
      setStatus('loading');
      setError(null);
      try {
        const result = await productsService.getProducts(nextQuery);
        if (requestId === requestIdRef.current) {
          setData(result);
          setStatus('ready');
        }
      } catch (err) {
        if (requestId === requestIdRef.current) {
          setError(err instanceof Error ? err.message : 'NETWORK');
          setStatus('error');
        }
      }
    },
    [],
  );

  useEffect(() => {
    void fetchList(query);
    return subscribeProducts(() => { void fetchList(query); });
  }, [query, fetchList]);

  const setSearch = useCallback((search: string) => {
    setQuery((q) => ({ ...q, search, page: 1 }));
  }, []);

  const setCategory = useCallback((category: ProductQueryParams['category']) => {
    setQuery((q) => ({ ...q, category, page: 1 }));
  }, []);

  const setStatusFilter = useCallback((statusFilter: ProductQueryParams['status']) => {
    setQuery((q) => ({ ...q, status: statusFilter, page: 1 }));
  }, []);

  const setSort = useCallback((sort: ProductQueryParams['sort']) => {
    setQuery((q) => ({ ...q, sort, page: 1 }));
  }, []);

  const setPage = useCallback((page: number) => {
    setQuery((q) => ({ ...q, page }));
  }, []);

  const refresh = useCallback(() => {
    void fetchList(query);
  }, [fetchList, query]);

  /** Applies a mutation result locally and refreshes the list. */
  const afterMutation = useCallback(
    (mutated: Product) => {
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) => (item.id === mutated.id ? mutated : item)),
            }
          : prev,
      );
      refresh();
    },
    [refresh],
  );

  return {
    query, data, status, error,
    items: data?.items ?? [],
    pagination: data?.pagination,
    setSearch, setCategory, setStatusFilter, setSort, setPage, refresh, afterMutation,
  };
}

export type SummaryStatus = 'loading' | 'ready' | 'error';

/** Real product summary (loading distinct from zero; errors never fake zeros). */
export function useProductSummary() {
  const [summary, setSummary] = useState<ProductSummary | null>(null);
  const [status, setStatus] = useState<SummaryStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const result = await productsService.getProductSummary();
      setSummary(result);
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'NETWORK');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void fetchSummary();
    return subscribeProducts(() => { void fetchSummary(); });
  }, [fetchSummary]);

  return { summary, status, error, refresh: fetchSummary };
}

function readProducts(): { products: Product[]; error: boolean } {
  try { return { products: localProductsRepository.readAll(), error: false }; } catch { return { products: [], error: true }; }
}

/** All local products (archived included) for freshness checks; refreshes on product changes. */
export function useAllProducts(): { products: Product[]; error: boolean } {
  const [state, setState] = useState(readProducts);
  useEffect(() => subscribeProducts(() => setState(readProducts())), []);
  return state;
}
