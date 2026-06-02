<p align="center">
  <img src="flet2.png" alt="Flet Preview" height="60">
</p>

<p align="center">
  <b>Preview Flet apps directly inside VS Code.</b><br/>
  No more context switching between editor and browser.
</p>

<p align="center">
  <img src="https://img.shields.io/visual-studio-marketplace/v/meet2147.flet-preview?label=Version&style=for-the-badge">
  <img src="https://img.shields.io/visual-studio-marketplace/i/meet2147.flet-preview?label=Installs&style=for-the-badge">
  <img src="https://img.shields.io/visual-studio-marketplace/r/meet2147.flet-preview?label=Rating&style=for-the-badge">
</p>

---

# Flet Preview

**Flet Preview** runs and previews your [Flet](https://flet.dev) applications inside a VS Code side panel — just like an embedded browser — so you never have to leave your editor.

---

## Features

### One-Click Preview
Open any `.py` file that contains a Flet app and click the **▶ Play** button in the editor title bar (or run **Flet: Start Preview** from the Command Palette).

Internally runs:
```bash
flet run --web --port <auto-selected>
```

The preview panel opens beside your editor and loads the running app automatically.

### Toolbar Controls
Every preview panel has a built-in toolbar:

| Control | Description |
|---------|-------------|
| **↺ Reload** | Restart the Flet process and refresh the preview |
| **↗ Browser** | Open the running app in your default external browser |
| **■ Stop** | Terminate the Flet process |
| **📱 Phone** | Resize the preview to 390 px (mobile) |
| **⬜ Tablet** | Resize the preview to 768 px |
| **🖥 Desktop** | Full-width preview |
| **− / +** | Zoom out / in (25 % steps, 25 %–200 %) |

### Auto-Reload on Save
When `flet-preview.autoReload` is enabled (default), any `.py` file save in the project folder automatically restarts the preview.

### Status Bar Integration
While a preview is running, a status item appears in the bottom-right corner showing the active port. Click it to open the **Flet Preview** output channel and see the process logs.

### Multiple Previews
Open multiple Flet files at once — each gets its own panel on its own auto-selected port.

### Python Interpreter Integration
Automatically picks up the active interpreter from the **Python** extension. Override it in settings if needed.

---

## Requirements

- **Flet** installed in your Python environment: `pip install flet`
- **Python 3.8+**
- VS Code 1.85 or newer

---

## Extension Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `flet-preview.pythonPath` | `""` | Path to the Python executable. Empty = auto-detect. |
| `flet-preview.port` | `0` | Fixed port, or `0` to pick one automatically. |
| `flet-preview.host` | `"localhost"` | Hostname for the Flet web server. |
| `flet-preview.autoReload` | `true` | Restart preview on Python file save. |
| `flet-preview.startupTimeout` | `30` | Seconds to wait for Flet to become ready. |
| `flet-preview.useFletCli` | `true` | Use `flet run` CLI. Set to `false` to use `python -m flet run`. |

---

## Commands

| Command | Description |
|---------|-------------|
| `Flet: Start Preview` | Run and preview the active Python file |
| `Flet: Stop Preview` | Stop the running Flet process |
| `Flet: Reload Preview` | Restart the preview |
| `Flet: Open in External Browser` | Open in the system browser |
| `Flet: Show Output` | Open the Flet process log |

---

## Troubleshooting

**"Failed to start Flet"** — Make sure `flet` is installed (`pip install flet`) and accessible in the configured Python environment. Check the **Flet Preview** output channel for the full error log.

**Preview stays on loading** — Increase `flet-preview.startupTimeout` if your machine is slow or your app takes a long time to initialise.

**iframe shows blank page** — This can happen if VS Code's webview sandbox is blocking the connection. Click **↗ Browser** to view in your external browser as a workaround.
