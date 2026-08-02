"use client";

import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  limit as fbLimit,
  type QueryConstraint,
} from "firebase/firestore";
import { getClientDb } from "@/lib/firebase/client";

export type DocWithId<T> = T & { id: string };

export function useCollection<T extends object>(
  collectionName: string,
  options?: {
    orderByField?: string;
    orderDirection?: "asc" | "desc";
    limit?: number;
    enabled?: boolean;
  },
) {
  const [docs, setDocs] = useState<DocWithId<T>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const enabled = options?.enabled !== false;
  const orderByField = options?.orderByField ?? "createdAt";
  const orderDirection = options?.orderDirection ?? "desc";
  const max = options?.limit ?? 200;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const constraints: QueryConstraint[] = [
      orderBy(orderByField, orderDirection),
      fbLimit(max),
    ];

    const q = query(collection(getClientDb(), collectionName), ...constraints);

    const unsub = onSnapshot(
      q,
      (snap) => {
        setDocs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })),
        );
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [collectionName, enabled, orderByField, orderDirection, max]);

  return { docs, loading, error };
}
