"use client";

import { useThemeSettings } from "./ThemeContext";

const PARTICLES = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${((i * 7 + 5) % 94) + 2}%`,
  delay: `${(i * 0.85).toFixed(2)}s`,
  duration: `${8 + (i % 5) * 2.2}s`,
  scale: 0.75 + (i % 4) * 0.18,
}));

export function AnimeBackdrop() {
  const { anime, paused } = useThemeSettings();

  if (anime === "off") return null;

  return (
    <div
      className={`anime-backdrop anime-mode-${anime}${paused ? " is-paused" : ""}`}
      aria-hidden="true"
    >
      {anime === "sakura"
        ? PARTICLES.map((p) => (
            <span
              key={p.id}
              className="anime-petal"
              style={{
                left: p.left,
                animationDelay: p.delay,
                animationDuration: p.duration,
                transform: `scale(${p.scale})`,
              }}
            />
          ))
        : null}

      {anime === "sparkles"
        ? PARTICLES.map((p) => (
            <span
              key={p.id}
              className="anime-sparkle"
              style={{
                left: p.left,
                top: `${((p.id * 17 + 9) % 85) + 5}%`,
                animationDelay: p.delay,
                animationDuration: `${3.6 + (p.id % 4) * 1.1}s`,
                transform: `scale(${p.scale})`,
              }}
            >
              ✦
            </span>
          ))
        : null}

      {anime === "speedlines"
        ? PARTICLES.slice(0, 8).map((p) => (
            <span
              key={p.id}
              className="anime-aura-orb"
              style={{
                left: p.left,
                top: `${((p.id * 21 + 10) % 80) + 8}%`,
                animationDelay: p.delay,
                animationDuration: `${6 + (p.id % 3) * 2}s`,
              }}
            />
          ))
        : null}
    </div>
  );
}
