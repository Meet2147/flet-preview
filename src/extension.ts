import * as vscode from 'vscode';
import { FletPreviewPanel } from './fletPreviewPanel';

let output: vscode.OutputChannel;
let statusItem: vscode.StatusBarItem;

export function activate(context: vscode.ExtensionContext): void {
  output = vscode.window.createOutputChannel('Flet Preview');
  statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);

  context.subscriptions.push(output, statusItem);

  const register = (id: string, fn: () => void | Promise<void>) =>
    context.subscriptions.push(vscode.commands.registerCommand(id, fn));

  register('flet-preview.startPreview', async () => {
    const filePath = activeFilePath();
    if (!filePath) {
      vscode.window.showWarningMessage('Flet Preview: open a Python file first.');
      return;
    }
    try {
      await FletPreviewPanel.open(context.extensionUri, filePath, output, statusItem);
    } catch (err) {
      vscode.window.showErrorMessage(`Flet Preview: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  register('flet-preview.stopPreview', async () => {
    const panel = activePanel();
    if (panel) await panel.stop();
  });

  register('flet-preview.reloadPreview', async () => {
    const panel = activePanel();
    if (panel) await panel.restart();
  });

  register('flet-preview.openInBrowser', () => {
    activePanel()?.openExternal();
  });

  register('flet-preview.showOutput', () => output.show(true));
}

export function deactivate(): void {
  FletPreviewPanel.panels.forEach(p => p.dispose());
}

function activeFilePath(): string | undefined {
  return vscode.window.activeTextEditor?.document.uri.fsPath;
}

function activePanel(): FletPreviewPanel | undefined {
  const filePath = activeFilePath();
  if (!filePath) return undefined;
  return FletPreviewPanel.panels.get(filePath);
}
