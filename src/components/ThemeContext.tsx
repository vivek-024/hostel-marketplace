"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type UiThemeId =
  | "warm-paper"
  | "sakura-blossom"
  | "matcha-campus"
  | "midnight-neon"
  | "sunset-shonen";

export type AnimeMotionId = "off" | "sakura" | "sparkles" | "speedlines";

export interface ThemeOption {
  id: UiThemeId;
  label: string;
  description: string;
  bgSwatch: string;
  accentSwatch: string;
  isDark: boolean;
}

export const UI_THEMES: ThemeOption[] = [
  {
    id: "warm-paper",
    label: "Campus Paper",
    description: "Warm alabaster & terracotta (Default)",
    bgSwatch: "#faf8f4",
    accentSwatch: "#c84b31",
    isDark: false,
  },
  {
    id: "sakura-blossom",
    label: "Sakura Quad",
    description: "Soft cherry blossom pink & plum ink",
    bgSwatch: "#fff3f6",
    accentSwatch: "#d6336c",
    isDark: false,
  },
  {
    id: "matcha-campus",
    label: "Matcha Garden",
    description: "Calm sage green & forest ink",
    bgSwatch: "#f1f7f2",
    accentSwatch: "#2b7a4b",
    isDark: false,
  },
  {
    id: "sunset-shonen",
    label: "Golden Shonen",
    description: "Warm amber & vibrant tangerine",
    bgSwatch: "#fff7ea",
    accentSwatch: "#d9531e",
    isDark: false,
  },
  {
    id: "midnight-neon",
    label: "Tokyo Midnight",
    description: "Deep anime night & neon coral",
    bgSwatch: "#0f1221",
    accentSwatch: "#ff5c7c",
    isDark: true,
  },
];

export const ANIME_EFFECTS: Array<{
  id: AnimeMotionId;
  label: string;
  description: string;
}> = [
  { id: "sakura", label: "Sakura Petals", description: "Drifting cherry blossom petals" },
  { id: "sparkles", label: "Star Sparkles", description: "Floating anime glints & stars" },
  { id: "speedlines", label: "Manga Aura", description: "Soft energy orbs & spring cards" },
  { id: "off", label: "Off (Static)", description: "No ambient animations" },
];

interface ThemeContextValue {
  theme: UiThemeId;
  anime: AnimeMotionId;
  paused: boolean;
  setTheme: (theme: UiThemeId) => void;
  setAnime: (anime: AnimeMotionId) => void;
  setPaused: (paused: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const STORAGE_THEME_KEY = "hm_ui_theme";
const STORAGE_ANIME_KEY = "hm_ui_anime";

function applyAttributes(theme: UiThemeId, anime: AnimeMotionId, paused: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-anime", anime);
  root.setAttribute("data-anime-paused", paused ? "true" : "false");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<UiThemeId>("warm-paper");
  const [anime, setAnimeState] = useState<AnimeMotionId>("sakura");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_THEME_KEY) as UiThemeId | null;
      const savedAnime = localStorage.getItem(STORAGE_ANIME_KEY) as AnimeMotionId | null;
      const nextTheme = UI_THEMES.some((t) => t.id === savedTheme)
        ? savedTheme!
        : "warm-paper";
      const nextAnime = ANIME_EFFECTS.some((a) => a.id === savedAnime)
        ? savedAnime!
        : "sakura";
      applyAttributes(nextTheme, nextAnime, false);
      // Defer state sync into microtask callback to keep React 19 lint clean
      Promise.resolve().then(() => {
        setThemeState(nextTheme);
        setAnimeState(nextAnime);
      });
    } catch {
      applyAttributes("warm-paper", "sakura", false);
    }
  }, []);

  function setTheme(next: UiThemeId) {
    setThemeState(next);
    applyAttributes(next, anime, paused);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, next);
    } catch {
      // ignore storage failure
    }
  }

  function setAnime(next: AnimeMotionId) {
    setAnimeState(next);
    setPaused(false);
    applyAttributes(theme, next, false);
    try {
      localStorage.setItem(STORAGE_ANIME_KEY, next);
    } catch {
      // ignore storage failure
    }
  }

  function handleSetPaused(nextPaused: boolean) {
    setPaused(nextPaused);
    applyAttributes(theme, anime, nextPaused);
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        anime,
        paused,
        setTheme,
        setAnime,
        setPaused: handleSetPaused,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeSettings(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemeSettings must be used inside ThemeProvider");
  }
  return ctx;
}
