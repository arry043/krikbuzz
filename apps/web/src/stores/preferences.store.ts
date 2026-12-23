import { create } from "zustand";
import type { UserPreferences } from "@krikbuzz/contracts";

export interface PreferencesStoreState extends UserPreferences {
  setPreferences: (partial: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  language: "en",
  reducedMotion: false,
  dataSaver: false,
  liveAnnouncements: true,
  keyboardShortcuts: true,
  voicePlayback: false,
};

export const usePreferencesStore = create<PreferencesStoreState>((set) => ({
  ...DEFAULT_PREFERENCES,
  setPreferences: (partial) => set((state) => ({ ...state, ...partial })),
  resetPreferences: () => set(DEFAULT_PREFERENCES),
}));
