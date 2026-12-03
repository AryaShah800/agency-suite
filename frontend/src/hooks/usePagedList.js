import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';

/** Largest page the API serves (PageResponse.MAX_SIZE); used for pickers that need "all" options. */
export const MAX_PAGE_SIZE = 100;

/** One page of a PageResponse endpoint: { items, page, size, totalElements, hasNext }. */
export async function fetchPage(path, { page = 0, size = 20, params = {} } = {}) {
  const res = await api.get(path, { params: { ...params, page, size } });
  return res.data;
}

/** Options for a <select>: the first MAX_PAGE_SIZE rows, plus whether more exist. */
export async function fetchOptions(path, params = {}) {
  const data = await fetchPage(path, { size: MAX_PAGE_SIZE, params });
  return data.items;
}

/**
 * Loads a paged list and appends further pages on demand ("Load more").
 * `items` can be updated locally (optimistic edits, live updates) with `setItems`.
 */
export function usePagedList(path, { size = 20, params, enabled = true } = {}) {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const paramsKey = JSON.stringify(params ?? {});
  const request = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) return;
    const id = ++request.current;
    setLoading(true);
    setError(false);
    try {
      const data = await fetchPage(path, { page: 0, size, params: JSON.parse(paramsKey) });
      if (id !== request.current) return;
      setItems(data.items);
      setPage(0);
      setTotal(data.totalElements);
      setHasNext(data.hasNext);
    } catch {
      if (id === request.current) setError(true);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [path, size, paramsKey, enabled]);

  const loadMore = useCallback(async () => {
    if (!hasNext || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await fetchPage(path, { page: page + 1, size, params: JSON.parse(paramsKey) });
      // A row created since the first page can shift into the next one; drop duplicates by id.
      setItems((current) => {
        const seen = new Set(current.map((row) => row.id));
        return [...current, ...data.items.filter((row) => !seen.has(row.id))];
      });
      setPage(data.page);
      setTotal(data.totalElements);
      setHasNext(data.hasNext);
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [hasNext, loadingMore, path, page, size, paramsKey]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { items, setItems, total, setTotal, hasNext, loading, loadingMore, error, reload, loadMore };
}
