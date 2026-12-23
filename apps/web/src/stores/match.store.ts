import { create } from "zustand";
import type { MatchSummary } from "@krikbuzz/contracts";

/**
 * Holds authoritative real-time match snapshot once live delivery begins (PHASE-03+).
 * Always starts null in PHASE-01; never fabricates scores.
 */
export interface MatchStoreState {
  activeMatchId: string | null;
  snapshot: MatchSummary | null;
  setActiveMatchId: (matchId: string | null) => void;
  setSnapshot: (snapshot: MatchSummary | null) => void;
  clear: () => void;
}

export const useMatchStore = create<MatchStoreState>((set) => ({
  activeMatchId: null,
  snapshot: null,
  setActiveMatchId: (activeMatchId) => set({ activeMatchId }),
  setSnapshot: (snapshot) => set({ snapshot }),
  clear: () => set({ activeMatchId: null, snapshot: null }),
}));
