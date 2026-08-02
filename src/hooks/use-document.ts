"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot, type DocumentData } from "firebase/firestore";
import { getClientDb } from "@/lib/firebase/client";

export function useDocument<T extends DocumentData>(
  collectionName: string,
  id: string | undefined,
) {
  const [data, setData] = useState<(T & { id: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = onSnapshot(
      doc(getClientDb(), collectionName, id),
      (snap) => {
        setData(
          snap.exists()
            ? ({ id: snap.id, ...(snap.data() as T) } as T & { id: string })
            : null,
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
  }, [collectionName, id]);

  return { data, loading, error };
}
