import type { AnswerFont, HorizontalAlign, OverlaySettings, ThemePreference } from "../../../types";
import { matchWindowPreset, WINDOW_PRESETS } from "./settingsValidation";

export interface GeneralTabProps {
  inTauri: boolean;
  form: OverlaySettings;
  errors: Record<string, string>;
  patchForm: (partial: Partial<OverlaySettings>) => void;
  onOpacityInput: (value: number) => void;
}

export function GeneralTab({
  inTauri,
  form,
  errors,
  patchForm,
  onOpacityInput,
}: GeneralTabProps) {
  const activePreset = matchWindowPreset(form);

  return (
    <>
      <div className="settings-section">
        <p className="label">Appearance (live preview)</p>
        <div className="settings-grid-2">
          <label className="field-stack">
            Theme
            <select
              value={form.themePreference}
              onChange={(e) =>
                patchForm({
                  themePreference: e.target.value as ThemePreference,
                })
              }
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className="field-stack">
            Opacity
            <div className="range-inline">
              <input
                type="range"
                min={0.25}
                max={1}
                step={0.05}
                value={form.opacity}
                onChange={(e) => onOpacityInput(Number(e.target.value))}
              />
              <span className="range-value">
                {Math.round(form.opacity * 100)}%
              </span>
            </div>
            {errors.opacity && (
              <span className="field-error" role="alert">
                {errors.opacity}
              </span>
            )}
          </label>
          <label className="field-stack">
            Font size (px)
            <input
              type="number"
              min={12}
              max={42}
              aria-invalid={Boolean(errors.fontSizePx)}
              value={form.fontSizePx}
              onChange={(e) =>
                patchForm({ fontSizePx: Number(e.target.value) })
              }
            />
            {errors.fontSizePx && (
              <span className="field-error" role="alert">
                {errors.fontSizePx}
              </span>
            )}
          </label>
          <label className="field-stack">
            Line height
            <input
              type="number"
              min={1}
              max={2.5}
              step={0.05}
              aria-invalid={Boolean(errors.lineHeight)}
              value={form.lineHeight}
              onChange={(e) =>
                patchForm({ lineHeight: Number(e.target.value) })
              }
            />
            {errors.lineHeight && (
              <span className="field-error" role="alert">
                {errors.lineHeight}
              </span>
            )}
          </label>
          <label className="field-stack">
            Answer font
            <select
              value={form.answerFont}
              onChange={(e) =>
                patchForm({
                  answerFont: e.target.value as AnswerFont,
                })
              }
            >
              <option value="proportional">Proportional (default)</option>
              <option value="monospace">Monospace</option>
            </select>
          </label>
        </div>
      </div>

      <div className="settings-section">
        <p className="label">Window</p>
        <div className="preset-row" role="group" aria-label="Window size presets">
          {WINDOW_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? "preset-btn active" : "preset-btn"}
              aria-pressed={activePreset === preset.id}
              onClick={() =>
                patchForm({
                  windowWidth: preset.windowWidth,
                  windowHeight: preset.windowHeight,
                  topOffset: preset.topOffset,
                  displayMode: preset.displayMode,
                })
              }
            >
              <strong>{preset.label}</strong>
              <span className="preset-dims">
                {preset.windowWidth}×{preset.windowHeight}
              </span>
            </button>
          ))}
        </div>

        <div className="settings-check-grid">
          <label className="settings-check">
            <input
              type="checkbox"
              checked={form.alwaysOnTop}
              onChange={(e) =>
                patchForm({ alwaysOnTop: e.target.checked })
              }
            />
            Always on top
          </label>
          <label className="settings-check">
            <input
              type="checkbox"
              checked={form.showShortcutBar}
              onChange={(e) =>
                patchForm({ showShortcutBar: e.target.checked })
              }
            />
            Show shortcut strip
          </label>
          <label className="settings-check">
            <input
              type="checkbox"
              checked={form.ghostMode}
              disabled={!inTauri}
              onChange={(e) =>
                patchForm({ ghostMode: e.target.checked })
              }
            />
            Ghost mode (hide from screen share)
          </label>
        </div>
        <p className="hint">
          Ghost mode excludes the window from screen shares and recordings
          (Windows WDA_EXCLUDEFROMCAPTURE). Click-through pauses while panels
          are open.
        </p>

        <details className="kb-details-box">
          <summary>Advanced window settings</summary>
          <div className="settings-grid-3">
            <label className="field-stack">
              Width (px)
              <input
                type="number"
                min={320}
                max={2000}
                aria-invalid={Boolean(errors.windowWidth)}
                value={form.windowWidth}
                onChange={(e) =>
                  patchForm({ windowWidth: Number(e.target.value) })
                }
              />
              {errors.windowWidth && (
                <span className="field-error" role="alert">
                  {errors.windowWidth}
                </span>
              )}
            </label>
            <label className="field-stack">
              Height (px)
              <input
                type="number"
                min={140}
                max={1200}
                aria-invalid={Boolean(errors.windowHeight)}
                value={form.windowHeight}
                onChange={(e) =>
                  patchForm({ windowHeight: Number(e.target.value) })
                }
              />
              {errors.windowHeight && (
                <span className="field-error" role="alert">
                  {errors.windowHeight}
                </span>
              )}
            </label>
            <label className="field-stack">
              Top offset (px)
              <input
                type="number"
                min={0}
                max={800}
                aria-invalid={Boolean(errors.topOffset)}
                value={form.topOffset}
                onChange={(e) =>
                  patchForm({ topOffset: Number(e.target.value) })
                }
              />
              {errors.topOffset && (
                <span className="field-error" role="alert">
                  {errors.topOffset}
                </span>
              )}
            </label>
          </div>
          <div className="settings-grid-2">
            <label className="field-stack">
              Align
              <select
                value={form.horizontalAlign}
                onChange={(e) =>
                  patchForm({
                    horizontalAlign: e.target.value as HorizontalAlign,
                  })
                }
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </label>
            <label className="field-stack">
              Display mode
              <select
                value={form.displayMode}
                onChange={(e) =>
                  patchForm({
                    displayMode: e.target.value as OverlaySettings["displayMode"],
                  })
                }
              >
                <option value="compact">Compact</option>
                <option value="expanded">Expanded</option>
              </select>
            </label>
          </div>
          <div className="settings-check-grid">
            <label className="settings-check">
              <input
                type="checkbox"
                checked={form.skipTaskbar}
                onChange={(e) =>
                  patchForm({ skipTaskbar: e.target.checked })
                }
              />
              Hide from taskbar
            </label>
            <label className="settings-check">
              <input
                type="checkbox"
                checked={form.frameless}
                onChange={(e) =>
                  patchForm({ frameless: e.target.checked })
                }
              />
              Frameless window
            </label>
            <label className="settings-check">
              <input
                type="checkbox"
                checked={form.clickThrough}
                onChange={(e) =>
                  patchForm({ clickThrough: e.target.checked })
                }
              />
              Click-through
            </label>
          </div>
        </details>
      </div>

      <div className="settings-section">
        <p className="label">History & Privacy</p>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={form.persistHistory}
            onChange={(e) =>
              patchForm({ persistHistory: e.target.checked })
            }
          />
          Save answer history locally
        </label>
        <p className="hint">
          Off by default — your last 20 questions and answers stay in memory for the current session only. Enabling this saves them in localStorage on this device (API keys and tokens are never saved). Turning it off immediately removes saved history.
        </p>
      </div>
    </>
  );
}
