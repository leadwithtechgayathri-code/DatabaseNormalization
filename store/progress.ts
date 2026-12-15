"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

export type Theme = "light" | "dark";

import { STORAGE_KEY } from "./keys";
export { STORAGE_KEY };

/** localStorage wrapper that never throws (private mode, disabled storage, quota). */
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      /* storage unavailable: progress lives only in memory */
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

interface ProgressState {
  completedLessons: string[];
  quizScores: Record<string, number>;
  challengeResults: Record<string, boolean>;
  lastLesson: string | null;
  theme: Theme | null; // null = follow the system
  reduceMotion: boolean | null; // null = follow the system
  setTheme: (t: Theme) => void;
  setReduceMotion: (v: boolean) => void;
  completeLesson: (id: string) => void;
  setQuizScore: (id: string, score: number) => void;
  setChallengeResult: (id: string, passed: boolean) => void;
  reset: () => void;
}

const initial = {
  completedLessons: [] as string[],
  quizScores: {} as Record<string, number>,
  challengeResults: {} as Record<string, boolean>,
  lastLesson: null as string | null,
};

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      ...initial,
      theme: null,
      reduceMotion: null,
      setTheme: (theme) => set({ theme }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      completeLesson: (id) =>
        set((s) => ({
          completedLessons: s.completedLessons.includes(id)
            ? s.completedLessons
            : [...s.completedLessons, id],
          lastLesson: id,
        })),
      setQuizScore: (id, score) => set((s) => ({ quizScores: { ...s.quizScores, [id]: score } })),
      setChallengeResult: (id, passed) =>
        set((s) => ({ challengeResults: { ...s.challengeResults, [id]: passed } })),
      reset: () => set({ ...initial }),
    }),
    { name: STORAGE_KEY, storage: createJSONStorage(() => safeStorage) },
  ),
);
