"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { getClientDb } from "@/lib/firebase/client";
import { COLLECTIONS, SETTINGS_DOCS } from "@/lib/firebase/collections";
import {
  LILLY_COMPANY,
  LILLY_LOGO_SRC,
} from "@/lib/brand/lilly-receipt-company";
import type { CompanySettingsDoc } from "@/types/firestore";

type CompanyContextValue = {
  companyName: string;
  logoUrl: string | null;
  currency: string;
  loading: boolean;
  settings: CompanySettingsDoc | null;
  refreshKey: number;
  /** Pass URL after upload, or null after remove */
  setOptimisticLogo: (url: string | null) => void;
};

const CompanyContext = createContext<CompanyContextValue | undefined>(
  undefined,
);

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<CompanySettingsDoc | null>(null);
  const [loading, setLoading] = useState(true);
  /** undefined = follow Firestore; string|null = local override */
  const [optimisticLogo, setOptimisticLogo] = useState<
    string | null | undefined
  >(undefined);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(getClientDb(), COLLECTIONS.settings, SETTINGS_DOCS.company),
      (snap) => {
        const next = snap.exists()
          ? (snap.data() as CompanySettingsDoc)
          : null;
        setSettings(next);
        setOptimisticLogo(undefined);
        setRefreshKey((k) => k + 1);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  const value = useMemo<CompanyContextValue>(
    () => ({
      companyName:
        (settings?.companyName === "Lily Furniture" ||
        settings?.companyName === "Lilly Furniture"
          ? LILLY_COMPANY.name
          : settings?.companyName) || LILLY_COMPANY.name,
      // Official Lilly Furniture World brand mark (public/brand/lilly-logo.png).
      logoUrl: LILLY_LOGO_SRC,
      currency: settings?.currency || "UGX",
      loading,
      settings,
      refreshKey,
      setOptimisticLogo: (url: string | null) => {
        setOptimisticLogo(url);
        setRefreshKey((k) => k + 1);
      },
    }),
    [settings, loading, refreshKey],
  );

  return (
    <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>
  );
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) {
    throw new Error("useCompany must be used within CompanyProvider");
  }
  return ctx;
}
