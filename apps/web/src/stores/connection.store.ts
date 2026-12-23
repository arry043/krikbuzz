import { create } from "zustand";
import type { LiveFeedStatus } from "@krikbuzz/ui";

export interface ConnectionStoreState {
  status: LiveFeedStatus;
  lastUpdatedAt: string | null;
  lastAppliedSeq: number;
  setStatus: (status: LiveFeedStatus, updatedAt?: string) => void;
  setLastAppliedSeq: (seq: number) => void;
  reset: () => void;
}

export const useConnectionStore = create<ConnectionStoreState>((set) => ({
  status: "idle",
  lastUpdatedAt: null,
  lastAppliedSeq: 0,
  setStatus: (status, updatedAt) =>
    set((state) => ({
      status,
      lastUpdatedAt: updatedAt ?? state.lastUpdatedAt,
    })),
  setLastAppliedSeq: (seq) =>
    set((state) => ({
      lastAppliedSeq: Math.max(state.lastAppliedSeq, seq),
    })),
  reset: () => set({ status: "idle", lastUpdatedAt: null, lastAppliedSeq: 0 }),
}));
