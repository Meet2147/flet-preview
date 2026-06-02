import * as vscode from 'vscode';
import * as path from 'path';
import * as crypto from 'crypto';
import { FletProcessManager } from './processManager';
import { findFreePort, waitForPort } from './portFinder';
import { getWebviewContent, PanelState } from './webviewContent';

export class FletPreviewPanel implements vscode.Disposable {
  static readonly panels: Map<string, FletPreviewPanel> = new Map();
  private static readonly VIEW_TYPE = 'flet-preview';

  private readonly panel: vscode.WebviewPanel;
  private readonly procMgr: FletProcessManager;
  private readonly statusItem: vscode.StatusBarItem;
  private fileWatcher: vscode.FileSystemWatcher | undefined;
  private disposables: vscode.Disposable[] = [];
  private port = 0;
  private host = 'localhost';

  // ── Factory ──────────────────────────────────────────────────────────────

  static async open(
    extensionUri: vscode.Uri,
    filePath: string,
    output: vscode.OutputChannel,
    statusItem: vscode.StatusBarItem
  ): Promise<FletPreviewPanel> {
    const existing = FletPreviewPanel.panels.get(filePath);
    if (existing) {
      existing.panel.reveal(vscode.ViewColumn.Beside);
      await existing.restart();
      return existing;
    }

    const panel = vscode.window.createWebviewPanel(
      FletPreviewPanel.VIEW_TYPE,
      `Flet: ${path.basename(filePath)}`,
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [extensionUri]
      }
    );

    const instance = new FletPreviewPanel(panel, filePath, output, statusItem);
    FletPreviewPanel.panels.set(filePath, instance);
    await instance.start();
    return instance;
  }

  // ── Constructor ───────────────────────────────────────────────────────────

  private constructor(
    panel: vscode.WebviewPanel,
    private readonly filePath: string,
    output: vscode.OutputChannel,
    statusItem: vscode.StatusBarItem
  ) {
    this.panel = panel;
    this.statusItem = statusItem;
    this.procMgr = new FletProcessManager(output);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    this.panel.webview.onDidReceiveMessage(async (msg) => {
      switch (msg.type) {
        case 'stop':          await this.stop(); break;
        case 'reload':        await this.restart(); break;
        case 'openExternal':  this.openExternal(); break;
      }
    }, null, this.disposables);
  }

  // ── Preview lifecycle ─────────────────────────────────────────────────────

  private async start(): Promise<void> {
    const cfg = vscode.workspace.getConfiguration('flet-preview');
    this.host    = cfg.get<string>('host', 'localhost');
    const cfgPort = cfg.get<number>('port', 0);
    const timeoutMs = cfg.get<number>('startupTimeout', 30) * 1000;

    this.port = cfgPort || await findFreePort(8550);

    this.render('loading');
    this.updateStatusBar(true);
    await setCtx(true);

    const command = await this.resolveCommand();
    try {
      await this.procMgr.start(this.filePath, this.port, command);

      this.procMgr.onExit((code) => {
        if (code !== 0 && code !== null) {
          this.render('stopped');
        }
        this.updateStatusBar(false);
        setCtx(false);
      });

      this.setupAutoReload();
      await waitForPort(this.port, this.host, timeoutMs);
      this.render('ready');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.render('error', msg);
      this.updateStatusBar(false);
      await setCtx(false);
    }
  }

  async restart(): Promise<void> {
    await this.procMgr.stop();
    this.fileWatcher?.dispose();
    await this.start();
  }

  async stop(): Promise<void> {
    await this.procMgr.stop();
    this.render('stopped');
    this.updateStatusBar(false);
    await setCtx(false);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private render(state: PanelState, errorMessage?: string): void {
    this.panel.webview.html = getWebviewContent({
      port: this.port,
      host: this.host,
      nonce: crypto.randomBytes(16).toString('hex'),
      state,
      fileName: path.basename(this.filePath),
      errorMessage
    });
  }

  openExternal(): void {
    if (this.port) {
      vscode.env.openExternal(vscode.Uri.parse(`http://${this.host}:${this.port}`));
    }
  }

  private setupAutoReload(): void {
    const cfg = vscode.workspace.getConfiguration('flet-preview');
    if (!cfg.get<boolean>('autoReload', true)) return;

    const pattern = new vscode.RelativePattern(path.dirname(this.filePath), '**/*.py');
    this.fileWatcher = vscode.workspace.createFileSystemWatcher(pattern);
    this.fileWatcher.onDidChange(async () => {
      if (this.procMgr.isRunning) await this.restart();
    }, null, this.disposables);
  }

  private async resolveCommand(): Promise<string[]> {
    const cfg = vscode.workspace.getConfiguration('flet-preview');
    const useCli = cfg.get<boolean>('useFletCli', true);
    const cfgPython = cfg.get<string>('pythonPath', '').trim();

    if (!useCli) {
      return [cfgPython || (await this.pythonFromExt()) || 'python3', '-m', 'flet'];
    }
    return ['flet'];
  }

  private async pythonFromExt(): Promise<string | undefined> {
    try {
      const ext = vscode.extensions.getExtension('ms-python.python');
      if (!ext) return undefined;
      await ext.activate();
      const api = ext.exports as { settings?: { getExecutionDetails?: () => { execCommand?: string[] } } };
      return api.settings?.getExecutionDetails?.()?.execCommand?.[0];
    } catch {
      return undefined;
    }
  }

  private updateStatusBar(running: boolean): void {
    if (running) {
      this.statusItem.text = `$(play) Flet :${this.port}`;
      this.statusItem.tooltip = `Flet preview running — ${path.basename(this.filePath)}`;
      this.statusItem.command = 'flet-preview.showOutput';
      this.statusItem.show();
    } else {
      this.statusItem.hide();
    }
  }

  get isRunning(): boolean { return this.procMgr.isRunning; }

  dispose(): void {
    FletPreviewPanel.panels.delete(this.filePath);
    this.procMgr.dispose();
    this.fileWatcher?.dispose();
    this.disposables.forEach(d => d.dispose());
    this.disposables = [];
    this.updateStatusBar(false);
    setCtx(false);
  }
}

function setCtx(running: boolean) {
  return vscode.commands.executeCommand('setContext', 'flet-preview.isRunning', running);
}
