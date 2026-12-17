"use client";

import { useRef } from "react";
import { Palette, Pause, Play, Sparkles, X } from "lucide-react";
import { ANIME_EFFECTS, UI_THEMES, useThemeSettings } from "./ThemeContext";

export function ThemeModalButton({ compact = false }: { compact?: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { theme, anime, paused, setTheme, setAnime, setPaused } =
    useThemeSettings();

  return (
    <>
      <button
        type="button"
        className={compact ? "btn btn-secondary" : "btn btn-secondary btn-sm"}
        onClick={() => dialogRef.current?.showModal()}
        aria-label="Customize background theme and anime animations"
      >
        <Palette size={16} aria-hidden="true" />
        <span>Theme &amp; Anime</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="theme-dialog-title"
        style={{ maxInlineSize: "min(540px, calc(100vw - 2rem))" }}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            marginBlockEnd: "1rem",
          }}
        >
          <h1 id="theme-dialog-title" style={{ fontSize: "1.3rem", margin: 0 }}>
            Theme &amp; Anime Studio
          </h1>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close theme customizer"
            onClick={() => dialogRef.current?.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <fieldset
          style={{
            border: "none",
            padding: 0,
            margin: "0 0 1.25rem",
          }}
        >
          <legend
            style={{
              fontWeight: 700,
              fontSize: "0.95rem",
              marginBlockEnd: "0.6rem",
            }}
          >
            Background &amp; Color Palette
          </legend>
          <div className="theme-grid">
            {UI_THEMES.map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`theme-swatch-btn${active ? " is-selected" : ""}`}
                  aria-pressed={active}
                  onClick={() => setTheme(opt.id)}
                >
                  <span
                    className="theme-swatch-dot"
                    style={{
                      background: `linear-gradient(135deg, ${opt.bgSwatch} 50%, ${opt.accentSwatch} 50%)`,
                    }}
                    aria-hidden="true"
                  />
                  <span style={{ textAlign: "left" }}>
                    <strong style={{ display: "block", fontSize: "0.9rem" }}>
                      {opt.label}
                    </strong>
                    <span
                      style={{
                        display: "block",
                        fontSize: "0.76rem",
                        color: "var(--ink-muted)",
                      }}
                    >
                      {opt.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset
          style={{
            border: "none",
            padding: 0,
            margin: "0 0 1rem",
          }}
        >
          <legend
            style={{
              fontWeight: 700,
              fontSize: "0.95rem",
              marginBlockEnd: "0.6rem",
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
            }}
          >
            <Sparkles size={15} aria-hidden="true" />
            Anime Animations
          </legend>
          <div className="theme-grid">
            {ANIME_EFFECTS.map((fx) => {
              const active = anime === fx.id;
              return (
                <button
                  key={fx.id}
                  type="button"
                  className={`theme-swatch-btn${active ? " is-selected" : ""}`}
                  aria-pressed={active}
                  onClick={() => setAnime(fx.id)}
                >
                  <span style={{ textAlign: "left" }}>
                    <strong style={{ display: "block", fontSize: "0.9rem" }}>
                      {fx.label}
                    </strong>
                    <span
                      style={{
                        display: "block",
                        fontSize: "0.76rem",
                        color: "var(--ink-muted)",
                      }}
                    >
                      {fx.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.6rem",
            borderTop: "1px solid var(--border)",
            paddingBlockStart: "0.9rem",
          }}
        >
          {anime !== "off" ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPaused(!paused)}
            >
              {paused ? (
                <>
                  <Play size={15} aria-hidden="true" />
                  Resume Animation
                </>
              ) : (
                <>
                  <Pause size={15} aria-hidden="true" />
                  Pause Animation
                </>
              )}
            </button>
          ) : (
            <span style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
              Static mode active
            </span>
          )}

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => dialogRef.current?.close()}
          >
            Done
          </button>
        </div>
      </dialog>
    </>
  );
}
