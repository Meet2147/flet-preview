export type PanelState = 'loading' | 'ready' | 'error' | 'stopped';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getWebviewContent(opts: {
  port: number;
  host: string;
  nonce: string;
  state: PanelState;
  fileName: string;
  errorMessage?: string;
}): string {
  const { port, host, nonce, state, fileName, errorMessage } = opts;
  const url = `http://${host}:${port}`;

  const isReady = state === 'ready';
  const isLoading = state === 'loading';
  const isError = state === 'error';
  const isStopped = state === 'stopped';

  return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="
    default-src 'none';
    frame-src http://${host}:${port} http://localhost:* http://127.0.0.1:*;
    script-src 'nonce-${nonce}';
    style-src 'unsafe-inline';
    img-src data: https:;
  ">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Flet Preview</title>
  <style>
    :root {
      --tb-h: 38px;
      --radius: 5px;
    }

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: var(--vscode-font-family, system-ui, sans-serif);
      font-size: var(--vscode-font-size, 13px);
      color: var(--vscode-editor-foreground);
      background: var(--vscode-editor-background);
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* ── Toolbar ── */
    #toolbar {
      display: flex;
      align-items: center;
      height: var(--tb-h);
      min-height: var(--tb-h);
      padding: 0 8px;
      gap: 6px;
      background: var(--vscode-editorGroupHeader-tabsBackground, #1e1e1e);
      border-bottom: 1px solid var(--vscode-panel-border, #333);
      user-select: none;
    }

    .tb-left  { display: flex; align-items: center; gap: 6px; flex: 1; min-width: 0; }
    .tb-mid   { display: flex; align-items: center; gap: 3px; }
    .tb-right { display: flex; align-items: center; gap: 3px; }

    .sep {
      width: 1px;
      height: 18px;
      background: var(--vscode-panel-border, #444);
      flex-shrink: 0;
      margin: 0 3px;
    }

    .dot {
      width: 8px; height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
      background: #555;
      transition: background .2s;
    }
    .dot.green  { background: #4caf50; box-shadow: 0 0 5px #4caf5080; }
    .dot.red    { background: var(--vscode-errorForeground, #f44); }
    .dot.yellow { background: #ffb300; }

    .file-name {
      font-size: 12px;
      opacity: .8;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 180px;
    }
    .port-tag {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 10px;
      background: rgba(255,255,255,.08);
      opacity: .7;
      flex-shrink: 0;
    }

    /* Buttons */
    .btn {
      display: flex; align-items: center; gap: 4px;
      padding: 3px 9px;
      border: none; border-radius: var(--radius);
      background: var(--vscode-button-secondaryBackground, #3c3c3c);
      color: var(--vscode-button-secondaryForeground, #ccc);
      font-size: 11px; font-family: inherit;
      cursor: pointer; white-space: nowrap;
      transition: background .1s, opacity .1s;
    }
    .btn:hover { background: var(--vscode-button-secondaryHoverBackground, #505050); }
    .btn:active { opacity: .7; }
    .btn:disabled { opacity: .35; cursor: default; }
    .btn.primary {
      background: var(--vscode-button-background, #0e639c);
      color: var(--vscode-button-foreground, #fff);
    }
    .btn.primary:hover { background: var(--vscode-button-hoverBackground, #1177bb); }
    .btn.active {
      background: var(--vscode-button-background, #0e639c);
      color: var(--vscode-button-foreground, #fff);
    }
    .btn.danger { color: var(--vscode-errorForeground, #f88); }

    /* Icon-only button */
    .ibtn {
      display: flex; align-items: center; justify-content: center;
      width: 26px; height: 26px;
      border: none; border-radius: var(--radius);
      background: transparent;
      color: var(--vscode-editor-foreground);
      font-size: 15px; cursor: pointer;
      transition: background .1s, opacity .1s;
      opacity: .75;
    }
    .ibtn:hover { background: rgba(255,255,255,.1); opacity: 1; }
    .ibtn:disabled { opacity: .3; cursor: default; }

    .zoom-val {
      font-size: 11px; min-width: 34px;
      text-align: center; opacity: .75;
    }

    /* ── Content area ── */
    #content {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      position: relative;
    }

    /* iframe */
    #frame-wrap {
      width: 100%; height: 100%;
      display: flex; align-items: flex-start; justify-content: center;
      overflow: auto;
    }
    #preview-frame {
      border: none;
      background: #fff;
      flex-shrink: 0;
      transition: width .25s ease, box-shadow .25s ease, border-radius .25s ease;
    }
    #preview-frame.full   { width: 100%; height: 100%; }
    #preview-frame.phone  { width: 390px;  height: 100%; box-shadow: 0 4px 24px rgba(0,0,0,.45); border-radius: 10px; }
    #preview-frame.tablet { width: 768px;  height: 100%; box-shadow: 0 4px 24px rgba(0,0,0,.45); border-radius: 10px; }

    /* Loading */
    #loading {
      display: flex; flex-direction: column;
      align-items: center; gap: 14px;
    }
    .spinner {
      width: 34px; height: 34px;
      border: 3px solid rgba(255,255,255,.1);
      border-top-color: var(--vscode-progressBar-background, #0098ff);
      border-radius: 50%;
      animation: spin .75s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .loading-msg { font-size: 13px; opacity: .65; }

    /* Error */
    #error-card {
      display: flex; flex-direction: column;
      align-items: center; gap: 12px;
      max-width: 420px; padding: 28px 24px;
      text-align: center;
    }
    .big-icon  { font-size: 38px; }
    .card-title { font-size: 15px; font-weight: 600; }
    .card-title.red { color: var(--vscode-errorForeground, #f44); }
    .error-box {
      width: 100%;
      font-size: 11.5px; font-family: var(--vscode-editor-font-family, monospace);
      background: rgba(255,255,255,.05);
      border: 1px solid rgba(255,255,255,.08);
      border-radius: 5px; padding: 8px 12px;
      word-break: break-all; text-align: left; opacity: .8;
    }

    /* Stopped */
    #stopped-card {
      display: flex; flex-direction: column;
      align-items: center; gap: 12px;
      text-align: center;
    }
    .stopped-msg { font-size: 13px; opacity: .55; }
  </style>
</head>
<body>

<!-- ══════════════════ TOOLBAR ══════════════════ -->
<div id="toolbar">
  <!-- Left -->
  <div class="tb-left">
    <div class="dot ${isReady ? 'green' : isLoading ? 'yellow' : isError ? 'red' : ''}"></div>
    <span class="file-name" title="${esc(fileName)}">${esc(fileName)}</span>
    ${isReady ? `<span class="port-tag">:${port}</span>` : ''}
  </div>

  <!-- Center: device switcher (only shown when ready) -->
  ${isReady ? /* html */ `
  <div class="tb-mid" id="devices">
    <button class="btn" data-dev="phone"  title="Phone – 390 px">📱 Phone</button>
    <button class="btn" data-dev="tablet" title="Tablet – 768 px">⬜ Tablet</button>
    <button class="btn active" data-dev="full" title="Desktop – full width">🖥 Desktop</button>
  </div>
  ` : ''}

  <!-- Right: zoom + actions -->
  <div class="tb-right">
    ${isReady ? /* html */ `
    <button class="ibtn" id="zout" title="Zoom out">−</button>
    <span class="zoom-val" id="zval">100%</span>
    <button class="ibtn" id="zin"  title="Zoom in">+</button>
    <div class="sep"></div>
    ` : ''}

    <button class="btn" id="btn-reload" ${isLoading ? 'disabled' : ''} title="Restart preview">↺ Reload</button>

    ${isReady ? `<button class="btn" id="btn-ext" title="Open in default browser">↗ Browser</button>` : ''}

    <button class="btn danger" id="btn-stop"
      ${isStopped || isLoading ? 'disabled' : ''}
      title="Stop Flet process">■ Stop</button>
  </div>
</div>

<!-- ══════════════════ CONTENT ══════════════════ -->
<div id="content">

  ${isLoading ? /* html */ `
  <div id="loading">
    <div class="spinner"></div>
    <div class="loading-msg">Starting Flet app…</div>
  </div>
  ` : ''}

  ${isReady ? /* html */ `
  <div id="frame-wrap">
    <iframe id="preview-frame" class="full"
      src="${esc(url)}"
      allow="cross-origin-isolated; autoplay; camera; microphone"
    ></iframe>
  </div>
  ` : ''}

  ${isError ? /* html */ `
  <div id="error-card">
    <div class="big-icon">⚠️</div>
    <div class="card-title red">Failed to start Flet</div>
    <div class="error-box">${esc(errorMessage ?? 'Unknown error')}</div>
    <button class="btn primary" id="btn-retry">↺ Try Again</button>
  </div>
  ` : ''}

  ${isStopped ? /* html */ `
  <div id="stopped-card">
    <div class="big-icon" style="opacity:.45">⏹</div>
    <div class="card-title">Preview stopped</div>
    <div class="stopped-msg">Click Reload to start again</div>
    <button class="btn primary" id="btn-restart">▶ Restart Preview</button>
  </div>
  ` : ''}

</div>

<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();

  // ── Wire simple action buttons ──────────────────────────────────────────
  function wire(id, type) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => vscode.postMessage({ type }));
  }
  wire('btn-stop',    'stop');
  wire('btn-reload',  'reload');
  wire('btn-ext',     'openExternal');
  wire('btn-retry',   'reload');
  wire('btn-restart', 'reload');

  // ── Device switcher ─────────────────────────────────────────────────────
  const frame  = document.getElementById('preview-frame');
  const devBtns = document.querySelectorAll('[data-dev]');
  devBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      devBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (frame) {
        frame.className = btn.dataset.dev;
      }
    });
  });

  // ── Zoom controls ────────────────────────────────────────────────────────
  const ZOOM_STEP = 25, ZOOM_MIN = 25, ZOOM_MAX = 200;
  let zoom = 100;

  const zval = document.getElementById('zval');
  const zin  = document.getElementById('zin');
  const zout = document.getElementById('zout');

  function applyZoom() {
    if (frame) frame.style.zoom = zoom / 100;
    if (zval)  zval.textContent = zoom + '%';
    if (zin)   zin.disabled  = zoom >= ZOOM_MAX;
    if (zout)  zout.disabled = zoom <= ZOOM_MIN;
  }

  zin?.addEventListener('click',  () => { zoom = Math.min(ZOOM_MAX, zoom + ZOOM_STEP); applyZoom(); });
  zout?.addEventListener('click', () => { zoom = Math.max(ZOOM_MIN, zoom - ZOOM_STEP); applyZoom(); });
</script>
</body>
</html>`;
}
