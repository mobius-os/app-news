// One stylesheet, rendered once at the app root as <style>{CSS}</style>.
// Class prefix `nw-`. State-style helpers that used to return inline
// objects (tab, generateBtn, modelRow, cardHeader) are now modifier
// classes; only render-time dynamic values stay inline. The nested
// report iframe builds its OWN themed HTML via buildHtmlSrcDoc/
// readReportTheme — that srcdoc CSS is untouched by this stylesheet.
export const CSS = `
/* mobius-ui:Root v1 — keep in sync; library candidate. Diverge below the marker only. */
.nw-root {
  position: relative;        /* anchor for scrims / sheets / readers (they're absolute, not fixed) */
  display: flex; flex-direction: column;
  height: 100%; width: 100%; max-width: 100%;
  overflow: hidden;          /* the whole app pins to the viewport — no body-level horizontal scroll */
  background: var(--bg); color: var(--text); font-family: var(--font);
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
}
.nw-page {
  flex: 1; min-width: 0; min-height: 0; width: 100%; max-width: 760px;
  margin-inline: auto; display: flex; flex-direction: column; overflow: hidden;
}
.nw-scroll {
  flex: 1; min-height: 0;    /* the flexbox-overflow fix — REQUIRED so children scroll */
  overflow-y: auto; overflow-x: hidden;
  word-break: break-word; overflow-wrap: anywhere;  /* belt-and-braces for descendants that didn't opt in */
  overscroll-behavior: contain;
}
/* /mobius-ui:Root */
/* App-specific: News uses a wider horizontal pad than the canonical 16px. */
.nw-scroll { padding: 14px 20px 32px; }

/* mobius-ui:Scrollskin v2 — keep in sync; hidden by default, content stays scrollable. */
.nw-scroll,
.nw-reader-body,
.mobius-model-sheet__body {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.nw-scroll::-webkit-scrollbar,
.nw-reader-body::-webkit-scrollbar,
.mobius-model-sheet__body::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}
/* /mobius-ui:Scrollskin */

/* mobius-ui:Focus v1 -- shared keyboard focus ring (WCAG 2.4.7); never bare outline:none */
:where(button,a,input,textarea,select,summary,[role="button"],[tabindex]:not([tabindex="-1"])):focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
/* /mobius-ui:Focus */

/* App header — title + tab cluster (diverges from the canonical brand Header). */
.nw-header-shell {
  flex: 0 0 auto; width: 100%; background: var(--bg);
}
.nw-header {
  /* Top-pinned header: clear the notch / status bar on a full-bleed phone. */
  padding: max(12px, env(safe-area-inset-top)) 20px 0;
  position: relative; display: flex; align-items: center;
  justify-content: space-between; flex-shrink: 0; gap: 12px;
  width: 100%; max-width: 760px; margin-inline: auto;
}
.nw-header::after {
  content: ''; position: absolute; left: 20px; right: 20px; bottom: 0;
  border-bottom: 1px solid var(--border);
}
/* Brand row: glossy app icon + the one app-name text label in the catalog.
   The icon and "News" wordmark share a vertically-centered flex row. */
.nw-brand {
  display: flex; align-items: center; gap: 9px; min-width: 0; flex-shrink: 0;
}
.nw-brand-icon {
  width: 34px; height: 34px; border-radius: 8px;
  object-fit: cover; flex-shrink: 0; display: block; user-select: none;
}
.nw-brand-fallback {
  width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0;
  align-items: center; justify-content: center;
  color: var(--accent); font-size: 28px; font-weight: 700; line-height: 1;
  background: var(--accent-dim); user-select: none;
}
.nw-title {
  margin: 0;
  font-size: 19px; font-weight: 700; line-height: 1;
  color: var(--text); letter-spacing: 0; user-select: none;
}

/* Plain text tabs filling the header's height; the selected one is underlined
   in the text colour on the header's hairline. Weight never changes, so
   switching moves nothing. */
.nw-tabs { display: flex; align-self: stretch; gap: 6px; margin-right: -8px; }
.nw-tab {
  position: relative; min-height: 48px; padding: 0 8px; border: none;
  background: transparent; color: var(--muted); font-family: var(--font);
  font-size: 14px; font-weight: 600; cursor: pointer;
  transition: color 0.15s; touch-action: manipulation; user-select: none;
}
.nw-tab::after {
  content: ''; position: absolute; left: 8px; right: 8px; bottom: 0; z-index: 1;
  height: 2px; border-radius: 2px 2px 0 0;
}
.nw-tab.is-active { color: var(--text); }
.nw-tab.is-active::after { background: var(--text); }
.nw-tab:focus-visible { outline-offset: -4px; border-radius: 8px; }
@media (hover: hover) {
  .nw-tab:hover { color: var(--text); }
}

/* Reports — the list leads; generation is a separate action. */
.nw-top-row {
  display: flex; align-items: center; justify-content: space-between;
  column-gap: 12px; row-gap: 6px; flex-wrap: wrap;
  margin-bottom: 4px; padding: 2px 0 12px;
}
.nw-feed-heading {
  margin: 0; color: var(--text); font-size: 19px; font-weight: 680;
  letter-spacing: -0.02em;
}
.nw-feed-status { flex: 0 0 100%; }
.nw-status-hint { font-size: 12px; color: var(--muted); }

/* Inline offline banner. Sits at the top of the Reports tab when
   navigator.onLine is false. Quiet neutral strip — loud enough
   to be noticed, quiet enough not to dominate the report itself. We
   deliberately keep the rest of the UI rendered (cached reports remain
   visible) rather than swapping to a full-screen disconnect splash. */
.nw-offline-banner {
  margin: 0 0 12px; padding: 8px 12px; border-radius: 8px;
  background: var(--surface);
  border: 1px solid var(--border); color: var(--text);
  font-size: 12.5px; line-height: 1.45;
}

/* Reading column for the report feed. We centre a comfortable width so
   long summaries don't stretch edge-to-edge on web; on mobile it just
   fills the viewport. */
.nw-report-container {
  max-width: 640px; margin: 0 auto;
  word-break: break-word; overflow-wrap: anywhere;
}
.nw-report-container.is-reader { padding: 20px; }

/* Legacy reports use the same quiet reading surfaces as HTML digests. */
.nw-glance {
  font-size: 16px; line-height: 1.65; color: var(--text);
  margin: 8px 0 22px; padding: 14px 16px;
  background: var(--surface); border-radius: 10px;
  border: 1px solid var(--border);
}
.nw-section-title {
  font-size: 16px; font-weight: 680; color: var(--text);
  margin: 22px 0 8px;
}
.nw-article { padding: 12px 0; border-top: 1px solid var(--border); }
.nw-headline { font-size: 14px; font-weight: 600; line-height: 1.4; margin: 0 0 4px; }
.nw-article-summary { font-size: 13px; line-height: 1.55; color: var(--muted); margin: 0; }

/* Report reader — full-bleed overlay anchored to the app root. A flex column
   (the bar, then the reader split); position:absolute + inset:0 gives the body
   a definite height so the chat panel's %-height resolves. */
.nw-reader {
  position: absolute; inset: 0; z-index: 5;
  display: flex; flex-direction: column;
  background: var(--bg); color: var(--text);
}
/* The reader split. A flex column: the scrolling read on top, then (when chat
   is open) a draggable divider + the chat panel. min-height:0 lets the read
   shrink so the chat panel's %-height has room. Mirrors app-latex's .body. */
.nw-reader-split {
  flex: 1; min-width: 0; min-height: 0;
  width: min(100%, 760px); margin-inline: auto;
  display: flex; flex-direction: column;
  overflow: hidden;
}
.nw-reader-bar {
  position: relative;
  display: flex; align-items: center; gap: 12px;
  padding: max(11px, env(safe-area-inset-top)) 14px 11px;
  background: var(--bg); flex-shrink: 0;
  width: min(100%, 760px); margin-inline: auto;
}
.nw-reader-bar::after {
  content: "";
  position: absolute; inset-inline: 14px; bottom: 0;
  height: 1px; background: var(--border);
}
.nw-reader-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px; padding: 7px 10px; border-radius: 8px;
  border: 1px solid transparent; background: transparent;
  color: var(--text); font-size: 13px; font-weight: 650;
  cursor: pointer; font-family: var(--font);
  touch-action: manipulation; user-select: none;
}
@media (prefers-reduced-motion: no-preference) {
  .nw-reader-back:active { opacity: 0.75; }
}
.nw-reader-title {
  flex: 1; min-width: 0; font-size: 13px; font-weight: 650; color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  user-select: none;
}
.nw-reader-body {
  position: relative; flex: 1; min-width: 0; min-height: 0; width: 100%; overflow-y: auto; overflow-x: hidden;
  overscroll-behavior: contain;
  /* Width stability still matters for the iframe height bridge; Scrollskin
     hides the scrollbar itself, but this prevents text re-wrap feedback. */
  scrollbar-gutter: stable;
}
.nw-reader-frame {
  width: 100%; max-width: 100%; border: 0; background: var(--bg); display: block;
  /* Height is set dynamically by the postMessage height-bridge.
     min-height keeps the reader from looking empty before the first
     message arrives (~70vh equivalent); max content height is capped
     server-side at 16000px so the outer column never grows unboundedly. */
  min-height: 70vh;
}
.nw-reader-frame.is-measuring {
  position: absolute; inset: 0 auto auto 0;
  visibility: hidden;
}

/* Report image viewer — app-owned bottom sheet. It stays inside News rather
   than covering shell chrome, while window.mobius.nav gives mobile Back the
   expected close-first behavior. */
.nw-image-scrim {
  position: absolute; inset: 0; z-index: 40;
  display: flex; align-items: flex-end; justify-content: center;
  padding: 16px 16px max(16px, env(safe-area-inset-bottom));
  background: rgba(0, 0, 0, .62);
}
.nw-image-sheet {
  width: 100%; max-width: 620px; max-height: min(86vh, 760px);
  display: flex; flex-direction: column; min-height: 0;
  overflow: hidden; background: var(--surface); color: var(--text);
  border: 1px solid var(--border); border-radius: 18px 18px 10px 10px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, .42);
}
.nw-image-sheet__head {
  display: flex; align-items: center; gap: 12px; flex: 0 0 auto;
  padding: 10px 10px 10px 16px; border-bottom: 1px solid var(--border);
}
.nw-image-sheet__title { flex: 1; min-width: 0; font-size: 14px; font-weight: 750; }
.nw-image-sheet__close {
  min-width: 68px; min-height: 44px; padding: 8px 12px;
  border: 1px solid var(--border); border-radius: 10px;
  background: var(--bg); color: var(--text); font: 650 13px/1 var(--font);
  cursor: pointer;
}
.nw-image-sheet__media {
  flex: 1; min-height: 0; overflow: auto; display: grid; place-items: center;
  padding: 12px; background: color-mix(in srgb, var(--bg) 86%, black);
}
.nw-image-sheet__media img {
  display: block; max-width: 100%; max-height: 62vh; width: auto; height: auto;
  object-fit: contain; border-radius: 10px;
}
.nw-image-sheet__caption {
  flex: 0 0 auto; margin: 0; padding: 12px 16px 14px;
  color: var(--muted); font-size: 12.5px; line-height: 1.5;
}
.nw-confirm-scrim {
  position: fixed; z-index: 50; inset: 0;
  display: grid; place-items: end center; padding: 16px;
  background: color-mix(in srgb, #081018 58%, transparent);
}
.nw-confirm-dialog {
  width: min(100%, 430px); padding: 20px;
  border: 1px solid var(--border);
  border-radius: 18px; background: var(--surface);
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.38);
}
.nw-confirm-eyebrow {
  margin: 0 0 6px; color: var(--text); font-size: 11px;
  font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase;
}
.nw-confirm-dialog h2 { margin: 0; font-size: 20px; letter-spacing: -0.025em; }
.nw-confirm-dialog p:not(.nw-confirm-eyebrow) {
  margin: 8px 0 0; color: var(--muted); font-size: 14px; line-height: 1.45;
}
.nw-confirm-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
@media (min-width: 700px) {
  .nw-image-scrim { align-items: center; padding: 28px; }
  .nw-image-sheet { border-radius: 18px; }
  .nw-confirm-scrim { place-items: center; padding: 28px; }
}

/* On-demand speech sits between the reader chrome and the scrollable article.
   It remains a compact row on phones and never competes with the chat control. */
.nw-listen-player {
  position: relative; flex: 0 0 auto; display: flex; align-items: center; flex-wrap: wrap;
  min-height: 60px; gap: 4px 8px; padding: 6px 14px;
  background: var(--bg); box-sizing: border-box;
  width: min(100%, 760px); margin-inline: auto;
}
.nw-listen-player::after {
  content: ""; position: absolute; inset-inline: 14px; bottom: 0;
  height: 1px; background: var(--border);
}
.nw-listen-main {
  min-width: 0; min-height: 44px; flex: 1; align-self: stretch; display: flex; align-items: center; gap: 10px;
  padding: 4px 0; border: 0; background: transparent; color: var(--text);
  font-family: var(--font); text-align: left; cursor: pointer;
}
.nw-listen-main:disabled { cursor: wait; }
.nw-listen-icon {
  flex: 0 0 34px; width: 34px; height: 34px; display: grid; place-items: center;
  border-radius: 50%; background: var(--btn-fill, var(--surface-2)); color: var(--text);
  font-size: 12px; font-weight: 800; letter-spacing: -1px;
}
.nw-listen-icon svg { width: 16px; height: 16px; }
.nw-listen-copy { display: block; min-width: 0; flex: 1; }
.nw-listen-main strong { display: block; font-size: 13px; line-height: 1.3; }
.nw-listen-main small { display: block; margin-top: 2px; color: var(--muted); font-size: 12px; line-height: 1.4; }
.nw-listen-track {
  position: relative; display: block; width: 100%; height: 3px; margin-top: 6px;
  overflow: hidden; border-radius: 999px; background: var(--border);
}
.nw-listen-track span {
  display: block; width: 100%; height: 100%; border-radius: 999px;
  background: var(--accent); transform-origin: left center;
  transition: transform .18s linear;
}
.nw-listen-track.is-building span {
  width: 38% !important;
  transform: none;
  background: var(--accent);
  animation: nw-listen-load 1.25s ease-in-out infinite;
}
@keyframes nw-listen-load {
  from { transform: translateX(-110%); }
  to { transform: translateX(285%); }
}
.nw-listen-stop {
  flex: 0 0 auto; min-width: 44px; min-height: 44px; display: inline-flex;
  align-items: center; justify-content: center; gap: 5px; border: 0;
  background: transparent; color: var(--muted); font: 600 12px var(--font); cursor: pointer;
}
.nw-listen-stop svg { width: 14px; height: 14px; }
.nw-listen-restart { padding-inline: 4px; white-space: nowrap; }
.nw-listen-speed {
  flex: 0 0 auto; min-width: 58px; min-height: 44px; padding: 0 10px;
  border: 1px solid var(--border); border-radius: 999px;
  background: var(--surface); color: var(--text);
  font: 700 12px/1 var(--font); font-variant-numeric: tabular-nums;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.nw-listen-speed:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (hover: hover) and (pointer: fine) {
  .nw-listen-speed:hover { background: var(--surface-2); }
}
.nw-listen-error {
  flex-basis: 100%; padding: 2px 0 5px 44px;
  color: var(--danger-text, var(--danger)); font-size: 12px; line-height: 1.4;
}
@media (prefers-reduced-motion: reduce) {
  .nw-listen-track.is-building span { animation: none; transform: none; }
}

/* Report feed list: text first, one shared divider between adjacent rows. */
.nw-feed-list { max-width: 760px; margin: 0 auto; border-top: 1px solid var(--border); }
.nw-feed-item {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px;
  width: 100%; min-height: 54px; text-align: left; padding: 14px 3px 14px 0;
  border: 0; border-bottom: 1px solid var(--border);
  background: transparent; color: var(--text);
  cursor: pointer; font-family: var(--font); touch-action: manipulation;
}
.nw-feed-item:focus-visible { outline-offset: -2px; }
@media (hover: hover) {
  .nw-feed-item:hover { background: var(--hover-wash, var(--surface)); }
}
.nw-feed-item[aria-busy="true"] { background: var(--sel-fill, var(--surface-2)); }
@media (prefers-reduced-motion: no-preference) {
  .nw-feed-item { transition: background 0.15s, opacity 0.1s; }
  .nw-feed-item:active { opacity: 0.78; }
}
.nw-feed-copy { display: grid; min-width: 0; gap: 4px; }
.nw-feed-headline { font-size: 17px; font-weight: 660; line-height: 1.3; letter-spacing: -0.012em; }
.nw-feed-date { font-size: 14px; font-weight: 650; line-height: 1.4; }
.nw-feed-headline + .nw-feed-date { font-size: 12px; font-weight: 500; color: var(--muted); }
.nw-feed-summary {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
  font-size: 13px; line-height: 1.5; color: var(--muted);
}
.nw-feed-chevron { color: var(--muted); }

/* Reader toolbar keeps Back and Chat on the same neutral footing. */
.nw-chat-toggle {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 44px; min-height: 44px; border-radius: 8px;
  border: 1px solid transparent; background: transparent;
  color: var(--text); cursor: pointer; flex-shrink: 0;
  font-family: var(--font); touch-action: manipulation; user-select: none;
}
.nw-chat-toggle[aria-pressed="true"] {
  background: var(--sel-fill, var(--surface-2));
  border-color: var(--border);
}
@media (hover: hover) {
  .nw-reader-back:hover, .nw-chat-toggle:hover { background: var(--hover-wash, var(--surface)); }
}
@media (prefers-reduced-motion: no-preference) {
  .nw-chat-toggle:active { opacity: 0.8; transform: scale(0.97); }
}

/* Spinner — News had none; ported for the chat sheet's "Opening…" state. */
@keyframes nw-spin { to { transform: rotate(360deg); } }
.nw-spinner {
  width: 26px; height: 26px; border-radius: 50%;
  border: 2.5px solid var(--accent-dim); border-top-color: var(--accent);
  animation: nw-spin 0.8s linear infinite;
}
.nw-spinner-sm { width: 16px; height: 16px; border-width: 2px; }
@media (prefers-reduced-motion: reduce) { .nw-spinner { animation: none; } }

.nw-reader-loading {
  min-height: 70vh; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 12px;
  color: var(--muted); font-size: 13px;
}

/* Stable chat stage: the real iframe lays itself out behind an opaque opening
   cover, then the shared runtime fades it in only after its authorized first
   paint. The cover is removed by ChatPanel's onReady handler, so no blank
   authorization frame or composer pop-in can leak through. */
.nw-chat-stage {
  position: relative; flex: 1 1 auto; min-height: 0; width: 100%;
  overflow: hidden; background: var(--bg);
}
.nw-chat-embed {
  position: absolute; inset: 0;
  overflow: hidden; background: var(--bg);
}
.nw-chat-embed iframe { display: block; width: 100%; height: 100%; border: 0; }
.nw-chat-resolving {
  position: absolute; inset: 0; z-index: 1;
  padding: 20px 16px 28px; display: flex; align-items: center; justify-content: center; gap: 10px;
  background: var(--bg);
  color: var(--muted); font-size: 12.5px;
}
.nw-no-chat-note {
  margin: 14px 16px 22px; padding: 14px 16px; border-radius: 13px;
  background: var(--surface); border: 1px dashed var(--border);
  color: var(--muted); font-size: 12.5px; line-height: 1.55;
  display: flex; align-items: flex-start; gap: 10px;
}
.nw-no-chat-glyph { font-size: 15px; line-height: 1.2; }
/* One-line prompt at the top of the chat, nudging the owner to leave feedback
   on the day's digest (that's what this app-scoped chat is FOR). */
.nw-chat-hint {
  flex: 0 0 auto; padding: 9px 14px;
  font-size: 12px; line-height: 1.45; color: var(--muted);
  background: var(--surface); border-bottom: 1px solid var(--border);
}

/* mobius-ui:ChatSplit v1 — the bottom half of the 50/50 chat split. Mirrors
   app-latex / app-webstudio / app-reflection so the chat reads the same across
   apps; keep in sync. The embedded shell chat runs in an iframe
   (window.mobius.chat). The panel takes the --chat-ratio share of the
   reader-body height, floored at --chat-pane-min (composer pill + divider) so
   the embed's input pill is never clipped, and capped at the same floor from
   the other end so the read never fully eats the chat. The drag/keyboard ratio
   math honors these bounds; the CSS floor also covers the persisted/default
   ratio on a short viewport before any drag. It's a flex column; .nw-chat-embed
   fills it (flex:1 + min-height:0) and the iframe fills the embed, pinning the
   composer to the panel's bottom. */
.nw-chat-panel {
  flex: 0 0 auto;
  height: calc(var(--chat-ratio, 0.5) * 100%);
  min-height: min(var(--chat-pane-min, 74px), 100%);
  max-height: calc(100% - var(--chat-pane-min, 74px));
  display: flex; flex-direction: column;
  background: var(--surface);
  overflow: hidden; overscroll-behavior: contain;
  /* Bottom-pinned: lift the embedded composer above the iPhone home-indicator
     / Android gesture bar on a full-screen PWA. */
  padding-bottom: env(safe-area-inset-bottom);
}
/* The draggable divider between read and chat: a slim 10px visual bar; the
   ::before overlay extends the pointer hit area to ~26px without adding visual
   weight; z-index keeps that overlay above the adjacent panes. */
.nw-chat-divider {
  flex: 0 0 10px;
  height: 10px;
  box-sizing: border-box;
  position: relative;
  z-index: 5;
  display: flex; align-items: center; justify-content: center;
  cursor: ns-resize;
  background: var(--surface);
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  touch-action: none; user-select: none;
}
.nw-chat-divider::before {
  content: ''; position: absolute; left: 0; right: 0; top: -8px; bottom: -8px;
}
.nw-chat-divider:hover,
.nw-chat-divider:focus-visible {
  background: var(--hover-wash, color-mix(in srgb, var(--text) 6%, transparent));
}
.nw-chat-divider:focus-visible { outline-offset: -2px; }
.nw-chat-divider-bar {
  width: 44px; height: 4px; border-radius: 999px;
  background: color-mix(in srgb, var(--muted) 65%, transparent);
  pointer-events: none;
}
/* /mobius-ui:ChatSplit */

/* Centered status states. */
.nw-empty {
  max-width: 360px; margin: 44px auto; padding: 0 20px;
  text-align: center; color: var(--muted);
  font-size: 13px; line-height: 1.6;
}
.nw-empty__mark {
  width: 34px; height: 34px; margin: 0 auto 12px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  background: var(--surface-2, var(--surface));
  color: var(--text); font-size: 15px; font-weight: 800;
}
.nw-empty__title {
  margin: 0 0 6px; color: var(--text);
  font-size: 16px; line-height: 1.25; font-weight: 750;
}
.nw-empty__subtitle {
  margin: 0 0 14px; color: var(--muted);
  font-size: 13px; line-height: 1.5;
}
.nw-loading { text-align: center; padding: 50px 20px; color: var(--muted); font-size: 13px; }

/* Settings */
.nw-settings-wrap {
  width: min(100%, 700px); margin: 0 auto;
}
.nw-settings-section {
  min-width: 0; margin: 0; padding: 20px 0;
}
.nw-settings-section + .nw-settings-section { border-top: 1px solid var(--border); }
.nw-settings-section:first-child { padding-top: 8px; }
.nw-settings-section > .nw-label { font-size: 15px; }
.nw-schedule-mode {
  display: inline-flex; flex-wrap: wrap; gap: 2px;
  border: 1px solid var(--border); border-radius: 10px;
  background: var(--surface); padding: 2px;
  margin: 4px 0 10px; min-inline-size: 0;
}
.nw-schedule-mode label {
  position: relative; display: inline-flex; align-items: center;
  min-height: 44px; padding: 0 13px; border-radius: 7px;
  color: var(--muted); cursor: pointer; font-size: 13px;
}
/* The selected fill can equal the box's own surface, so an edge marks it. */
.nw-schedule-mode label:has(input:checked) {
  background: var(--sel-fill, var(--surface-2)); color: var(--text); font-weight: 650;
  box-shadow: inset 0 0 0 1px var(--focus-edge, color-mix(in srgb, var(--text) 40%, var(--border)));
}
.nw-schedule-mode label:has(input:focus-visible) { outline: 2px solid var(--accent); outline-offset: -2px; }
.nw-schedule-mode input { position: absolute; inline-size: 1px; block-size: 1px; opacity: 0; }
.nw-schedule-mode:disabled label { color: var(--muted); cursor: default; }
.nw-schedule-time {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px;
}
.nw-schedule-time .nw-note { margin: 0; }
.nw-label { font-size: 13px; font-weight: 600; margin: 0 0 4px; display: block; }
.nw-note { font-size: 12px; color: var(--muted); margin: 0 0 10px; line-height: 1.5; }
.nw-topics-textarea {
  width: 100%; min-height: 140px;
  font-family: var(--font);   /* plain prose textarea — this is freeform English now */
  font-size: 16px;            /* 16px stops iOS Safari zoom-on-focus — don't go lower on a focusable field */
  line-height: 1.55; padding: 12px;
  background: var(--surface); color: var(--text);
  border: 1px solid var(--border); border-radius: 8px;
  resize: vertical; box-sizing: border-box;
  white-space: pre-wrap; word-break: break-word;
  overflow-wrap: anywhere; max-width: 100%;
}
.nw-btn-row { display: flex; align-items: center; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
.nw-btn-row.has-top { margin-top: 8px; }
/* Text actions use the Q&A Submit / Not now roles. Icon, playback,
   and choice controls keep their own geometry and semantics. */
.nw-btn {
  position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  width: fit-content; min-width: var(--card-action-min-width, 104px);
  min-height: var(--card-action-height, 36px);
  padding: 0 var(--card-action-pad, 16px);
  border: 1px solid var(--btn-edge, color-mix(in srgb, var(--text) 12%, transparent));
  border-radius: var(--card-action-radius, 9px);
  background: var(--btn-fill, var(--surface-2)); color: var(--text);
  font: 600 var(--card-action-font, 14px)/1.2 var(--font); white-space: nowrap;
  cursor: pointer; touch-action: manipulation; user-select: none;
  transition: background .15s, opacity .15s;
}
.nw-btn--quiet {
  min-width: 0; padding-inline: 12px; border-color: transparent;
  background: transparent; color: var(--muted); font-weight: 500;
}
.nw-btn:disabled { color: var(--muted); opacity: .6; cursor: default; }
@media (hover: hover) {
  .nw-btn:not(:disabled):hover { background: var(--btn-fill-hover, color-mix(in srgb, var(--text) 12%, var(--surface-2))); }
  .nw-btn.nw-btn--quiet:not(:disabled):hover {
    background: var(--hover-wash, color-mix(in srgb, var(--text) 6%, transparent));
    color: var(--text);
  }
}
.nw-btn:not(:disabled):active { opacity: .8; }
/* A 36px button keeps a 44px touch target without growing. */
@media (any-pointer: coarse) {
  .nw-btn::after, .nw-rq__submit::after { content: ''; position: absolute; inset: -5px 0; }
}
@media (prefers-reduced-motion: reduce) {
  .nw-btn { transition: none; }
}
.nw-link-btn {
  min-height: 44px; padding: 0 8px; border-radius: 8px;
  background: none; border: none;
  color: var(--text); font-size: 12px; cursor: pointer; text-decoration: underline; text-underline-offset: 2px;
  touch-action: manipulation; user-select: none;
}
@media (prefers-reduced-motion: no-preference) {
  .nw-link-btn:active { opacity: 0.75; }
}
.nw-toast { font-size: 12px; color: var(--green, #4caf50); }
.nw-error-toast { font-size: 12px; color: var(--danger, #ef4444); }
/* App-level banner for a write that was queued offline ("Saved offline —
   will sync") but the server later REFUSED on drain. The inline toast is
   long gone by then, so the correction has to be a persistent, dismissible
   banner — otherwise the partner walks away believing a refused change saved. */
.nw-deadletter {
  display: flex; align-items: center; gap: 8px;
  margin: 8px 12px 0; padding: 8px 12px; border-radius: 10px;
  font-size: 12px; line-height: 1.4;
  color: var(--danger, #ef4444);
  background: color-mix(in srgb, var(--danger, #ef4444) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--danger, #ef4444) 36%, transparent);
}
.nw-deadletter__msg { flex: 1; }
.nw-deadletter__close {
  min-height: 44px; min-width: 44px; padding: 0;
  border: none; border-radius: 10px; background: transparent; cursor: pointer;
  color: var(--danger, #ef4444); font-size: 16px; line-height: 1;
}
/* Agent / Model section — compact picker. The backend already filters
   hidden model prefs, matching the chat picker list. */
.nw-model-select {
  width: auto; max-width: 100%; height: var(--card-action-height, 36px); padding: 0 8px;
  border: 1px solid var(--border); border-radius: var(--card-action-radius, 9px);
  background: var(--surface); color: var(--text);
  font-size: 16px; font-family: var(--font); font-weight: 500;
}
/* The browser's own arrow sits against the edge whatever the padding, so draw one. */
.nw-model-select { appearance: none; padding-right: 28px; background-image: linear-gradient(45deg, transparent 43%, var(--muted) 43% 57%, transparent 57%), linear-gradient(135deg, transparent 43%, var(--muted) 43% 57%, transparent 57%); background-position: right 15px center, right 10px center; background-size: 6px 6px; background-repeat: no-repeat; }
.nw-time24 { display: inline-flex; align-items: center; gap: 7px; font-variant-numeric: tabular-nums; }
.nw-time24 .nw-model-select { width: 72px; }
.nw-model-meta { margin-top: 8px; font-size: 12px; color: var(--muted); line-height: 1.5; }
/* Raw model id is metadata — render it in the mono token, not Inter. */
.nw-model-meta-id { font-family: var(--mono); }
.nw-fallback-warning {
  margin: 9px 0 0; color: var(--danger-text, var(--danger)); font-size: 12px; line-height: 1.5;
}
.nw-effort {
  margin-top: 8px;
  display: flex; align-items: center; gap: 10px;
  min-height: 24px;
}
.nw-effort-track {
  position: relative;
  display: flex; align-items: center; gap: 10px;
  min-height: 24px; padding: 0 2px;
}
.nw-effort-track::before {
  content: '';
  position: absolute; left: 7px; right: 7px; top: 50%;
  height: 2px; transform: translateY(-50%);
  background: var(--border);
}
.nw-effort-stop {
  position: relative; z-index: 1;
  width: 14px; height: 14px; padding: 0;
  border-radius: 999px; border: 1px solid var(--border);
  background: var(--surface); cursor: pointer;
  touch-action: manipulation; user-select: none;
}
.nw-effort-stop.is-filled {
  background: var(--accent);
  border-color: var(--accent);
}
.nw-effort-stop.is-active {
  transform: scale(1.3);
  box-shadow: 0 0 0 3px var(--accent-dim);
}
.nw-effort-stop:disabled {
  cursor: default; opacity: 0.55; pointer-events: none;
}
@media (hover: hover) {
  .nw-effort-stop:not(:disabled):not(.is-active):hover { border-color: color-mix(in srgb, var(--text) 25%, var(--border)); }
}
@media (prefers-reduced-motion: no-preference) {
  .nw-effort-stop { transition: background 0.15s, border-color 0.15s, box-shadow 0.15s, transform 0.15s; }
  .nw-effort-stop:not(:disabled):active { opacity: 0.82; }
}
.nw-effort-label {
  font-size: 12px; line-height: 1;
  color: var(--muted); white-space: nowrap;
}
.nw-effort.is-disabled .nw-effort-label { opacity: 0.55; }
.mobius-agent-priority-list { display:flex; flex-direction:column; gap:6px; position:relative; }
.mobius-agent-priority-row {
  position:relative; display:grid; grid-template-columns:44px minmax(0,1fr);
  align-items:center; min-height:54px; padding:0; border:0; border-radius:9px;
  background:transparent; user-select:none; -webkit-user-select:none;
  -webkit-touch-callout:none; will-change:transform;
  transition:transform .18s cubic-bezier(.22,1,.36,1), background .15s ease,
    border-color .15s ease, box-shadow .15s ease, opacity .15s ease;
}
.mobius-agent-priority-list.is-committing .mobius-agent-priority-row { transition:none; }
.mobius-agent-priority-row.is-dragging { opacity:.96; }
.mobius-agent-priority-row.is-dragging .mobius-model-trigger,
.mobius-agent-priority-row.is-drop-target .mobius-model-trigger {
  border-color:color-mix(in srgb,var(--accent) 62%,var(--border));
  background:color-mix(in srgb,var(--accent) 7%,var(--surface));
  box-shadow:0 4px 8px rgb(0 0 0 / 18%);
}
.mobius-agent-priority-handle {
  align-self:stretch; min-width:44px; min-height:44px; display:grid; place-items:center;
  border:0; border-radius:7px; padding:0; color:var(--muted); background:transparent;
  font:inherit; cursor:grab; touch-action:none; -webkit-tap-highlight-color:transparent;
}
.mobius-agent-priority-handle:active,
.mobius-agent-priority-row.is-dragging .mobius-agent-priority-handle {
  cursor:grabbing; color:var(--accent);
  background:color-mix(in srgb,var(--accent) 10%,transparent);
}
.mobius-agent-priority-handle:focus-visible { outline:2px solid var(--accent); outline-offset:1px; }
.mobius-agent-priority-handle svg { display:block; }
.mobius-agent-priority-handle:disabled { cursor:not-allowed; opacity:.45; }
.mobius-agent-priority-body { min-width:0; }
.mobius-agent-priority-help { margin:0 0 2px; color:var(--muted); font-size:12px; line-height:1.4; }
.mobius-agent-priority-status {
  position:absolute; width:1px; height:1px; padding:0; margin:-1px;
  overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0;
}
@media (hover:hover) and (pointer:fine) {
  .mobius-agent-priority-handle:not(:disabled):hover { color:var(--text); background:var(--surface-2); }
}
@media (prefers-reduced-motion:reduce) { .mobius-agent-priority-row { transition:none; } }
/* Production Settings model trigger + responsive picker vocabulary. */
.mobius-model-trigger {
  display: flex; align-items: center; gap: 10px; width: 100%; text-align: left;
  background: color-mix(in srgb, var(--bg) 60%, var(--surface));
  border: 1px solid var(--border); border-radius: 9px; padding: 8px 10px;
  font: inherit; color: var(--text); cursor: pointer; touch-action: manipulation;
}
.mobius-model-trigger__icon,
.mobius-model-sheet__row-icon {
  display: grid; place-items: center; flex-shrink: 0;
  background: var(--surface-2, color-mix(in srgb, var(--surface) 82%, var(--bg)));
  border: 1px solid var(--border-light, var(--border)); color: var(--text);
}
.mobius-model-trigger__icon { width: 26px; height: 26px; border-radius: 7px; }
.mobius-model-trigger__icon svg { width: 15px; height: 15px; }
.mobius-model-default {
  margin: 4px 0 0; padding: 4px 2px; border: 0; background: none; color: var(--muted);
  font: inherit; font-size: 12px; text-decoration: underline; text-underline-offset: 2px; cursor: pointer;
}
.mobius-model-default:hover { color: var(--text); }
.mobius-model-default:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
.mobius-model-trigger__main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.mobius-model-trigger__name,
.mobius-model-trigger__id { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mobius-model-trigger__name { font-size: 13.5px; font-weight: 500; line-height: 1.3; }
.mobius-model-trigger__id { font-size: 11px; color: var(--muted); font-family: var(--mono); line-height: 1.3; }
.mobius-model-trigger__effort {
  flex-shrink: 0; font-size: 11px; font-weight: 500; line-height: 1;
  padding: 3px 7px; border-radius: 999px; color: var(--muted); white-space: nowrap;
  background: var(--surface-2, var(--surface));
  border: 1px solid transparent;
}
.mobius-model-trigger__effort-visual {
  position: relative; flex-shrink: 0; display: inline-flex; align-items: center;
  justify-content: space-between; gap: 5px; min-width: 68px; padding: 7px 3px;
}
.mobius-model-trigger__effort-visual::before {
  content: ''; position: absolute; left: 6px; right: 6px; top: 50%; height: 1px;
  background: var(--border); transform: translateY(-50%);
}
.mobius-model-trigger__effort-dot {
  position: relative; z-index: 1; width: 6px; height: 6px; border-radius: 50%;
  border: 1px solid var(--border); background: var(--surface);
}
.mobius-model-trigger__effort-dot.is-filled { border-color: var(--accent); background: var(--accent); }
.mobius-model-trigger__effort-dot.is-active { transform: scale(1.35); box-shadow: 0 0 0 2px var(--accent-dim); }
.mobius-model-sheet__backdrop {
  position: absolute; inset: 0; z-index: 1000; display: flex;
  align-items: flex-end; justify-content: center; box-sizing: border-box;
  background: rgba(0,0,0,.5); overscroll-behavior: contain;
  padding: max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right))
    max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
}
.mobius-model-sheet {
  width: 100%; max-width: 440px; max-height: calc(100dvh - 16px);
  display: flex; flex-direction: column; min-height: 0; overflow: hidden;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 16px 16px 0 0; box-shadow: 0 -4px 8px rgba(0,0,0,.24);
  animation: mobius-model-sheet-in .18s ease;
}
@keyframes mobius-model-sheet-in { from { transform: translateY(14px); opacity: .5; } }
.mobius-model-sheet__head { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 8px; }
.mobius-model-sheet__title { font-size: 13px; font-weight: 500; color: var(--muted); }
.mobius-model-sheet__close {
  min-width: 44px; min-height: 44px; margin: -8px -8px -8px 0; padding: 4px 6px;
  border: none; background: none; color: var(--text); font: inherit;
  font-size: 14px; font-weight: 500; cursor: pointer;
}
.mobius-model-sheet__body { min-height: 0; overflow-y: auto; overscroll-behavior-y: contain; padding: 0 8px 16px; }
.mobius-model-sheet__group-head {
  display: flex; align-items: center; gap: 8px; padding: 12px 10px 6px;
  color: var(--muted); font-size: 11px; font-weight: 600;
}
.mobius-model-sheet__group-icon { width: 18px; height: 18px; display: grid; place-items: center; color: var(--text); }
.mobius-model-sheet__group-icon svg { width: 15px; height: 15px; }
.mobius-model-sheet__group-hint { font-weight: 400; }
.mobius-model-sheet__row {
  display: flex; align-items: center; gap: 12px; width: 100%; padding: 9px 10px;
  border: none; border-radius: 9px; background: none; color: var(--text);
  font: inherit; text-align: left; cursor: pointer;
}
.mobius-model-sheet__row.is-selected { background: var(--sel-fill, var(--surface-2)); }
.mobius-model-sheet__row:disabled { opacity: .45; cursor: not-allowed; }
.mobius-model-sheet__row-icon { width: 30px; height: 30px; border-radius: 8px; }
.mobius-model-sheet__row-icon svg { width: 16px; height: 16px; }
.mobius-model-sheet__row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.mobius-model-sheet__row-title,
.mobius-model-sheet__row-id { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mobius-model-sheet__row-title { font-size: 14px; font-weight: 500; }
.mobius-model-sheet__row-id { font-size: 12px; color: var(--muted); font-family: var(--mono); }
.mobius-model-sheet__check {
  width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0;
  position: relative; background: var(--accent); border: 1.5px solid var(--accent);
}
.mobius-model-sheet__check::after {
  content: ''; position: absolute; left: 5px; top: 2px; width: 5px; height: 9px;
  border: 1.5px solid var(--accent-fg); border-top: 0; border-left: 0; transform: rotate(45deg);
}
.mobius-model-sheet__effort { margin: 2px 10px 8px 52px; }
.mobius-model-sheet__empty { padding: 16px 10px; color: var(--muted); font-size: 13px; }
@media (hover: hover) and (pointer: fine) {
  .mobius-model-trigger:hover { border-color: color-mix(in srgb, var(--text) 25%, var(--border)); }
  .mobius-model-sheet__row:hover:not(:disabled):not(.is-selected) { background: var(--hover-wash, color-mix(in srgb, var(--text) 6%, transparent)); }
}
@media (min-width: 620px) {
  .mobius-model-sheet__backdrop { align-items: center; padding: 24px; }
  .mobius-model-sheet { border-radius: 16px; }
}
/* In-report question cards. The agent embeds these declaratively in the
   report HTML (a JSON carrier inside an inert <script>); the shell renders
   them natively here so the partner taps an answer that's saved for the
   NEXT run — never a live agent the way a background AskUserQuestion would
   park a server-orphaned future. Shape mirrors the shell's QuestionCard. */
.nw-rq {
  margin: 18px 16px 22px;
  padding: 16px 16px 18px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--surface);
}
.nw-rq__title { font-size: 15px; font-weight: 750; color: var(--text); margin: 0 0 4px; }
.nw-rq__note { font-size: 12px; color: var(--muted); margin: 0 0 14px; line-height: 1.5; }
.nw-rq__q + .nw-rq__q {
  margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border);
}
.nw-rq__header {
  font-size: 11px; font-weight: 600;
  letter-spacing: 0; color: var(--text); margin-bottom: 4px;
}
.nw-rq__text { font-size: 14px; margin-bottom: 6px; color: var(--text); }
.nw-rq__hint { font-size: 11px; color: var(--muted); margin-bottom: 8px; }
.nw-rq__opts { display: flex; flex-wrap: wrap; gap: 6px; }
.nw-rq__opt {
  display: inline-flex; align-items: center; gap: 7px;
  padding: 8px 13px; min-height: 44px;
  border-radius: 8px; border: 1px solid var(--border);
  background: var(--surface); color: var(--text);
  font-size: 13px; cursor: pointer; box-sizing: border-box;
  font-family: var(--font); touch-action: manipulation; user-select: none;
}
@media (hover: hover) {
  .nw-rq__opt:not(.nw-rq__opt--on):hover { border-color: color-mix(in srgb, var(--text) 25%, var(--border)); }
}
@media (prefers-reduced-motion: no-preference) {
  .nw-rq__opt:active { opacity: 0.8; transform: scale(0.98); }
}
.nw-rq__opt--on { background: var(--sel-fill, var(--surface-2)); color: var(--text); border-color: color-mix(in srgb, var(--text) 40%, var(--border)); font-weight: 700; }
.nw-rq__opt--dim { opacity: 0.4; border-color: transparent; }
.nw-rq__opt:disabled { cursor: default; }
.nw-rq__submit {
  position: relative; display: block; width: fit-content; margin: 14px 0 0 auto;
  min-width: var(--card-action-min-width, 104px); min-height: var(--card-action-height, 36px);
  padding: 0 var(--card-action-pad, 16px); border-radius: var(--card-action-radius, 9px);
  border: 1px solid var(--btn-edge, color-mix(in srgb, var(--text) 12%, transparent));
  background: var(--btn-fill, var(--surface-2)); color: var(--text);
  font: 600 var(--card-action-font, 14px)/1.2 var(--font); white-space: nowrap; cursor: pointer;
  touch-action: manipulation;
}
@media (hover: hover) {
  .nw-rq__submit:not(:disabled):hover { background: var(--btn-fill-hover, color-mix(in srgb, var(--surface-2) 88%, var(--text))); }
}
.nw-rq__submit:disabled { opacity: 0.4; cursor: default; }
.nw-rq__error {
  margin-top: 10px; font-size: 12.5px; line-height: 1.5;
  color: var(--danger, #ef4444);
}
.nw-rq--answered .nw-rq__done {
  margin-top: 14px; font-size: 12.5px; color: var(--muted); line-height: 1.5;
}

/* Guided first-run setup. A quiet editorial page rather than a modal: the
   content scrolls naturally on a phone while the progress and actions remain
   part of one coherent document. */
.nw-setup-loading {
  min-height: 100%; display: grid; place-items: center; padding: 28px;
  color: var(--muted); font-size: 13px; box-sizing: border-box;
}
.nw-setup-shell {
  flex: 1; min-height: 0; overflow: auto; scrollbar-width: none;
  padding: max(24px, env(safe-area-inset-top)) max(20px, calc((100vw - 760px) / 2)) max(28px, env(safe-area-inset-bottom));
  background: var(--bg);
}
.nw-setup-shell::-webkit-scrollbar { display: none; }
.nw-setup-topline {
  display: flex; align-items: center; justify-content: space-between;
  margin: 0 auto 13px; max-width: 720px;
}
.nw-setup-brand {
  color: var(--text); font-size: 12px; font-weight: 800;
  letter-spacing: .16em;
}
.nw-setup-count { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.nw-setup-progress {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px;
  max-width: 720px; margin: 0 auto 26px;
}
.nw-setup-progress span {
  height: 3px; border-radius: 999px; background: var(--border);
  transition: background .18s ease;
}
.nw-setup-progress span.is-active { background: var(--accent); }
.nw-setup-card {
  max-width: 720px; margin: 0 auto; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: 20px;
  background: color-mix(in srgb, var(--surface) 94%, transparent);
  padding: clamp(24px, 5vw, 46px); box-shadow: 0 20px 60px rgba(0,0,0,.12);
}
.nw-setup-card h1 {
  margin: 0; max-width: 620px; color: var(--text);
  font-size: clamp(29px, 5vw, 44px); line-height: 1.06; letter-spacing: -.035em;
}
.nw-setup-step { margin-top: 28px; }
.nw-setup-lede {
  margin: 0 0 22px; color: var(--muted); font-size: 15px; line-height: 1.6;
}
.nw-setup-textarea,
.nw-text-input {
  display: block; width: 100%; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: 12px;
  background: var(--bg); color: var(--text); font-family: var(--font);
  font-size: 16px; line-height: 1.55;
}
.nw-setup-textarea { min-height: 190px; padding: 15px 16px; resize: vertical; }
.nw-text-input { min-height: 46px; padding: 10px 12px; }
.nw-setup-textarea::placeholder,
.nw-text-input::placeholder,
.nw-topics-textarea::placeholder { color: color-mix(in srgb, var(--muted) 72%, transparent); opacity: 1; }
.nw-field-label {
  display: block; margin: 0 0 6px; color: var(--text); font-size: 13px; font-weight: 700;
}
.nw-field-note {
  margin: 0 0 10px; color: var(--muted); font-size: 12.5px; line-height: 1.48;
}
.nw-visually-hidden {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
.nw-setup-actions {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; margin-top: 28px; padding-top: 22px; border-top: 1px solid var(--border);
}
.nw-setup-next { min-width: 132px; }
.nw-setup-error {
  margin-top: 18px; padding: 11px 13px; border-radius: 10px;
  background: color-mix(in srgb, var(--danger, #ef4444) 10%, transparent);
  color: var(--danger, #ef4444); font-size: 13px; line-height: 1.45;
}

/* Source and listening controls shared by setup and Settings. */
.nw-preference-fields { display: grid; gap: 22px; }
.nw-choice-fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
.nw-choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.nw-choice-card {
  min-height: 104px; display: flex; align-items: flex-start; gap: 10px;
  padding: 14px; border: 1px solid var(--border); border-radius: 13px;
  background: var(--bg); color: var(--text); text-align: left; cursor: pointer;
  font-family: var(--font); touch-action: manipulation;
}
.nw-choice-card.is-selected {
  border-color: color-mix(in srgb, var(--text) 40%, var(--border));
  background: var(--sel-fill, var(--surface-2));
}
.nw-choice-check {
  flex: 0 0 20px; width: 20px; height: 20px; display: grid; place-items: center;
  border: 1px solid var(--border); border-radius: 6px; color: var(--accent-fg);
  font-size: 12px; font-weight: 800;
}
.nw-choice-card.is-selected .nw-choice-check { background: var(--accent); border-color: var(--accent); }
.nw-choice-card strong { display: block; margin: 1px 0 5px; font-size: 13.5px; }
.nw-choice-card small { display: block; color: var(--muted); font-size: 12px; line-height: 1.45; }
.nw-source-inputs { display: grid; grid-template-columns: 1fr; gap: 18px; }
.nw-settings-sources .nw-preference-fields { gap: 10px; }
.nw-settings-sources .nw-choice-grid { display: flex; flex-wrap: wrap; gap: 6px; }
.nw-settings-sources .nw-choice-card {
  min-height: 44px; align-items: center; gap: 6px; padding: 0 10px;
  border-radius: 8px; background: var(--bg);
}
.nw-settings-sources .nw-choice-card.is-selected {
  background: var(--sel-fill, var(--surface)); border-color: var(--border); box-shadow: none;
}
.nw-settings-sources .nw-choice-card .nw-choice-check { border: 0; background: none; color: var(--text); }
.nw-settings-sources .nw-choice-card strong { margin: 0; font-size: 13px; }
.nw-settings-sources .nw-choice-card small { display: none; }
.nw-settings-sources .nw-source-inputs { gap: 10px; }
@media (min-width: 520px) {
  .nw-settings-sources .nw-source-inputs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.nw-choice-card strong,
.nw-choice-card small,
.nw-source-inputs .nw-text-input {
  user-select: text; -webkit-user-select: text;
}
.nw-listen-card {
  overflow: hidden; border: 1px solid var(--border); border-radius: 15px; background: var(--bg);
}
.nw-voice-dependency {
  display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 15px;
  align-items: start; padding: 18px; border: 1px solid var(--border);
  border-radius: 15px; background: var(--bg);
  box-shadow: 0 9px 24px color-mix(in srgb, var(--text) 6%, transparent);
}
.nw-voice-dependency__icon {
  display: block; border-radius: 14px; box-shadow: 0 5px 14px rgba(0,0,0,.16);
}
.nw-voice-dependency__body { min-width: 0; }
.nw-voice-dependency__body > strong {
  display: block; color: var(--text); font-size: 14px; line-height: 1.35;
}
.nw-voice-dependency__body > p {
  margin: 5px 0 0; max-width: 58ch; color: var(--muted); font-size: 12px; line-height: 1.55;
}
.nw-voice-dependency__actions {
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 13px;
}
.nw-voice-dependency__body > .nw-voice-dependency__status {
  color: var(--danger, #ef4444); font-size: 12px;
}
.nw-switch-row {
  width: 100%; min-height: 78px; display: flex; align-items: center;
  justify-content: space-between; gap: 16px; padding: 15px 16px;
  border: 0; background: transparent; color: var(--text); text-align: left;
  font-family: var(--font); cursor: pointer;
}
.nw-switch-row strong { display: block; margin-bottom: 4px; font-size: 14px; }
.nw-switch-row small { display: block; color: var(--muted); font-size: 12px; line-height: 1.4; }
.nw-switch {
  flex: 0 0 44px; width: 44px; height: 25px; padding: 3px; box-sizing: border-box;
  border-radius: 999px; background: var(--border); transition: background .16s ease;
}
.nw-switch span {
  display: block; width: 19px; height: 19px; border-radius: 50%;
  background: var(--surface); box-shadow: 0 1px 3px rgba(0,0,0,.28);
  transition: transform .16s ease;
}
.nw-switch-row.is-on .nw-switch { background: var(--accent); }
.nw-switch-row.is-on .nw-switch span { transform: translateX(19px); }
.nw-tts-actions {
  padding: 0 8px 4px; border-top: 1px solid var(--border);
}
.nw-listening-feedback:empty { display: none; }
.nw-tts-setup-status {
  margin-top: 14px; padding: 12px 13px; border: 1px solid var(--border);
  border-radius: 11px; background: color-mix(in srgb, var(--surface) 88%, transparent);
}
.nw-tts-setup-copy {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px;
  color: var(--text); font-size: 12px; line-height: 1.4;
}
.nw-tts-setup-copy span {
  flex: 0 0 4ch; width: 4ch; text-align: right;
  color: var(--muted); font-variant-numeric: tabular-nums;
}
.nw-tts-setup-status.is-error { border-color: color-mix(in srgb, var(--danger, #ef4444) 42%, var(--border)); }
.nw-tts-setup-status.is-error .nw-tts-setup-copy strong { color: var(--danger-text, var(--danger, #ef4444)); }
@media (hover: hover) {
  .nw-choice-card:not(.is-selected):hover { border-color: color-mix(in srgb, var(--text) 25%, var(--border)); }
  .nw-switch-row:hover { background: var(--hover-wash, color-mix(in srgb, var(--text) 6%, transparent)); }
}
@media (max-width: 540px) {
  .nw-setup-shell { padding-left: 14px; padding-right: 14px; }
  .nw-setup-card { padding: 23px 18px; border-radius: 16px; }
  .nw-choice-grid { grid-template-columns: 1fr; }
  .nw-choice-card { min-height: 88px; }
  .nw-voice-dependency { grid-template-columns: 48px minmax(0, 1fr); padding: 15px; gap: 12px; }
  .nw-voice-dependency__icon { width: 48px; height: 48px; border-radius: 12px; }
}

/* mobius-ui:ReducedMotion v1 -- honor the OS reduce-motion setting */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
/* /mobius-ui:ReducedMotion */

/* mobius-ui:CenteredRail v1 */
@media (min-width: 900px) {
  .nw-root {

  }
  .nw-header-shell { width: min(100%, 760px); margin-inline: auto; }
}
/* /mobius-ui:CenteredRail */
`
