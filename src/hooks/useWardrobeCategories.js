import { useCallback, useEffect, useState } from "react";
import { getWardrobeCategories } from "../api/wardrobe";

/**
 * Normalises the /wardrobe/categories response into
 * { categories: [{ key, label, count }], total }.
 * Handles: [..] | { categories: [..] } | { categories: {shirt: 3} } | { shirt: 3 }
 */
export const normalizeCategories = (res) => {
  const raw = res?.data?.data ?? res?.data ?? res ?? [];
  const list = raw?.categories ?? raw?.items ?? raw;

  let categories = [];
  if (Array.isArray(list)) {
    categories = list.map((c) => ({
      key: c.key ?? c.id ?? c.category ?? c.name,
      label: c.label ?? c.name ?? c.category ?? c.key,
      count: Number(c.count ?? c.itemCount ?? c.total ?? 0),
    }));
  } else if (list && typeof list === "object") {
    categories = Object.entries(list)
      .filter(([, v]) => typeof v === "number")
      .map(([k, v]) => ({ key: k, label: k, count: v }));
  }

  const total =
    raw?.totalItems ??
    raw?.totalCount ??
    raw?.total ??
    raw?.pagination?.total ??
    raw?.meta?.total ??
    categories.reduce((sum, c) => sum + c.count, 0);

  return { categories, total: Number(total) };
};

export default function useWardrobeCategories() {
  const [state, setState] = useState({ categories: [], total: 0 });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setState(normalizeCategories(await getWardrobeCategories()));
    } catch (e) {
      console.log("Failed to load categories:", e?.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, loading, refresh };
}