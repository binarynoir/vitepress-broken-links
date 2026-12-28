/// <reference lib="dom" />
// Browser-only: runs in the page, not at build time.
import { enablePopovers } from './popover.js';

export interface BrokenLinkHintOptions {
  /**
   * Show a hint's popover when the mouse hovers it, in addition to click and
   * tap. Set to `false` to turn off hover. Default: `true`.
   */
  hover?: boolean;
  /**
   * Milliseconds the mouse must rest on a hint before its popover appears.
   * Moving off it first cancels it, and a click opens it immediately. Set to
   * `0` to show it instantly. Default: `300`.
   */
  hoverDelay?: number;
  /**
   * Let the keyboard reach hints: each gets a tab stop, and its popover shows
   * while it has focus. Default: `true`.
   */
  keyboard?: boolean;
  /**
   * Inject the default styles: the wavy underline, the `not-allowed` cursor
   * and the popover. Set to `false` to style `.broken-link-hint` and
   * `.broken-link-hint-popover` yourself. Default: `true`.
   */
  injectStyles?: boolean;
}

const SELECTOR = '.broken-link-hint[data-broken-link-hint]';
const STYLE_ID = 'broken-link-hint-style';

// Colors fall back to VitePress theme variables, then to neutral values, and
// can be overridden with the --broken-link-hint-* variables.
const CSS = `
${SELECTOR} {
  cursor: not-allowed;
  text-decoration: underline wavy var(--broken-link-hint-error, var(--vp-c-danger-1, #e5484d));
  text-decoration-skip-ink: none;
  text-underline-offset: 3px;
}
.broken-link-hint-popover {
  position: absolute;
  z-index: 1000;
  box-sizing: border-box;
  max-width: min(24rem, calc(100vw - 1.5rem));
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--broken-link-hint-popover-border, var(--vp-c-divider, #d0d0d0));
  border-left: 3px solid var(--broken-link-hint-error, var(--vp-c-danger-1, #e5484d));
  border-radius: 8px;
  background: var(--broken-link-hint-popover-bg, var(--vp-c-bg-elv, #fff));
  color: var(--broken-link-hint-popover-fg, var(--vp-c-text-1, #222));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  font-size: 0.875rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.broken-link-hint-popover-location {
  margin-bottom: 0.25rem;
  color: var(--vp-c-text-2, #666);
  font-size: 0.75rem;
}
.broken-link-hint-popover code {
  padding: 0.1em 0.3em;
  border-radius: 4px;
  background: var(--vp-c-mute, rgba(127, 127, 127, 0.15));
  font-size: 0.85em;
}
`;

/** Appends `text` to `parent`, with each `…` span in backticks as a <code>. */
function appendWithCode(parent: HTMLElement, text: string): void {
  text.split('`').forEach((part, index) => {
    if (!part) return;
    if (index % 2 === 0) {
      parent.append(part);
      return;
    }
    const code = document.createElement('code');
    code.textContent = part;
    parent.append(code);
  });
}

/** "guide/api.md, line 12", or whichever of the two the hint carries. */
function locationText(hint: Element): string {
  const file = hint.getAttribute('data-broken-link-hint-file');
  const line = hint.getAttribute('data-broken-link-hint-line');
  return [file, line && `line ${line}`].filter(Boolean).join(', ');
}

/**
 * Underlines every broken link with a wavy line and explains it in a
 * popover, so readers know the link is missing and authors can see what to
 * fix. The plugin's `hints` option (on by default) marks them up.
 *
 * - **Mouse:** hover a hint to show it; click to pin it open.
 * - **Touch:** tap a hint to show it.
 * - **Keyboard:** Tab to a hint to show it; Enter or Space toggles it.
 * - Tap it again, tap elsewhere, scroll, or press Escape to dismiss.
 *
 * Call once in the browser, in VitePress from your theme's `enhanceApp`:
 *
 * ```ts
 * // .vitepress/theme/index.ts
 * import DefaultTheme from 'vitepress/theme';
 * import { enableBrokenLinkHints } from '@binarynoir/vitepress-broken-links/client';
 *
 * export default {
 *   extends: DefaultTheme,
 *   enhanceApp() {
 *     enableBrokenLinkHints();
 *   },
 * };
 * ```
 *
 * Returns a function that removes the listeners and any open popover. Safe
 * to call during SSR: it does nothing without a `document`.
 */
export function enableBrokenLinkHints(options: BrokenLinkHintOptions = {}): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};

  const { hover = true, hoverDelay = 300, keyboard = true, injectStyles = true } = options;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    // iOS Safari only dispatches `click` for elements it considers clickable,
    // which a bare <span> isn't, and `cursor: pointer` opts it in. Only touch
    // screens need it, so it is scoped to them and kept with
    // `injectStyles: false`.
    style.textContent =
      `@media (hover: none), (pointer: coarse) {\n  ${SELECTOR} {\n    cursor: pointer !important;\n    -webkit-tap-highlight-color: transparent;\n  }\n}\n` +
      (injectStyles ? CSS : '');
    document.head.appendChild(style);
  }

  return enablePopovers({
    selector: SELECTOR,
    name: 'broken-link-hint-popover',
    hover,
    hoverDelay,
    keyboard,
    fill(hint, popover) {
      const location = locationText(hint);
      if (location) {
        const where = document.createElement('div');
        where.className = 'broken-link-hint-popover-location';
        where.textContent = location;
        popover.append(where);
      }
      const message = document.createElement('div');
      appendWithCode(message, hint.getAttribute('data-broken-link-hint') ?? '');
      popover.append(message);
      return true;
    },
  });
}
