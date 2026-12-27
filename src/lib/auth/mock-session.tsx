"use client";

/**
 * ⚠️ MOCK SESSION — UI SIMULATION ONLY ⚠️
 *
 * This lets designers/developers preview role-based dashboards and navigation
 * before real authentication exists. It stores a role in the browser and
 * provides NO security whatsoever. Anyone can change it. Real authentication
 * and authorization are implemented server-side in Phase 4 (docs/RBAC_DESIGN.md).
 */
import * as React from "react";
import type { ManagementPeriod, RoleKey } from "@/types";
import { mockPeriods } from "@/data/mock/portal";

export interface MockPersona {
  name: string;
  position: string;
  email: string;
}

export const mockPersonas: Record<RoleKey, MockPersona> = {
  super_admin: { name: "System Administrator", position: "Super Admin", email: "admin@robotika-tus.example" },
  ketua: { name: "Ketua (Mock)", position: "Ketua · 2027", email: "ketua@robotika-tus.example" },
  wakil_ketua: { name: "Wakil Ketua (Mock)", position: "Wakil Ketua · 2027", email: "wakil@robotika-tus.example" },
  sekretaris: { name: "Sekretaris (Mock)", position: "Sekretaris · 2027", email: "sekretaris@robotika-tus.example" },
  bendahara: { name: "Bendahara (Mock)", position: "Bendahara · 2027", email: "bendahara@robotika-tus.example" },
  koordinator_divisi: {
    name: "Koordinator Software (Mock)",
    position: "Koordinator Software · 2027",
    email: "koord.software@robotika-tus.example",
  },
  pengurus: { name: "Pengurus (Mock)", position: "Pengurus Mechanical · 2027", email: "pengurus@robotika-tus.example" },
  anggota: { name: "Anggota (Mock)", position: "Anggota Electrical · 2027", email: "anggota@robotika-tus.example" },
  applicant: { name: "Applicant (Mock)", position: "Applicant · Batch 2027", email: "applicant@robotika-tus.example" },
};

interface MockSessionState {
  role: RoleKey;
  periodId: string;
}

const STORAGE_KEY = "rms.mock-session.v1";
const defaultState: MockSessionState = { role: "ketua", periodId: "p-2027" };

// --- tiny external store so SSR renders the default and the client syncs after hydration
const listeners = new Set<() => void>();
let cached: MockSessionState = defaultState;
let cachedRaw: string | null = null;

function readStorage(): MockSessionState {
  if (typeof window === "undefined") return defaultState;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<MockSessionState>) : {};
    cached = { ...defaultState, ...parsed };
  } catch {
    cached = defaultState;
  }
  return cached;
}

function write(next: MockSessionState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

interface MockSessionContextValue extends MockSessionState {
  persona: MockPersona;
  period: ManagementPeriod;
  periods: ManagementPeriod[];
  setRole: (role: RoleKey) => void;
  setPeriodId: (id: string) => void;
}

const MockSessionContext = React.createContext<MockSessionContextValue | null>(null);

export function MockSessionProvider({ children }: { children: React.ReactNode }) {
  const state = React.useSyncExternalStore(subscribe, readStorage, () => defaultState);

  const value = React.useMemo<MockSessionContextValue>(
    () => ({
      ...state,
      persona: mockPersonas[state.role],
      periods: mockPeriods,
      period: mockPeriods.find((p) => p.id === state.periodId) ?? mockPeriods[0],
      setRole: (role) => write({ ...readStorage(), role }),
      setPeriodId: (periodId) => write({ ...readStorage(), periodId }),
    }),
    [state],
  );

  return <MockSessionContext.Provider value={value}>{children}</MockSessionContext.Provider>;
}

export function useMockSession() {
  const ctx = React.useContext(MockSessionContext);
  if (!ctx) throw new Error("useMockSession must be used inside <MockSessionProvider>");
  return ctx;
}

/** Role switcher is strictly a development-only opt-in aid; NEVER enabled in production builds. */
export const mockRoleSwitcherEnabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ENABLE_MOCK_ROLE_SWITCHER === "true";
