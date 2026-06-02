import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';

export class FletProcessManager implements vscode.Disposable {
  private proc: cp.ChildProcess | null = null;
  private exitCallback: ((code: number | null) => void) | null = null;

  constructor(private readonly output: vscode.OutputChannel) {}

  async start(filePath: string, port: number, command: string[]): Promise<void> {
    if (this.proc) {
      await this.stop();
    }

    const args = [...command, 'run', '--web', '--port', String(port), path.basename(filePath)];
    const cwd = path.dirname(filePath);

    this.output.appendLine(`\n[Flet Preview] Starting: ${args.join(' ')}`);
    this.output.appendLine(`[Flet Preview] CWD: ${cwd}\n`);

    this.proc = cp.spawn(args[0], args.slice(1), {
      cwd,
      env: { ...process.env }
    });

    this.proc.stdout?.on('data', (d: Buffer) => this.output.append(d.toString()));
    this.proc.stderr?.on('data', (d: Buffer) => this.output.append(d.toString()));

    this.proc.on('error', (err) => {
      this.output.appendLine(`[Flet Preview] Spawn error: ${err.message}`);
    });

    this.proc.on('close', (code) => {
      this.output.appendLine(`\n[Flet Preview] Process exited (code ${code})`);
      this.proc = null;
      this.exitCallback?.(code);
    });
  }

  onExit(cb: (code: number | null) => void): void {
    this.exitCallback = cb;
  }

  async stop(): Promise<void> {
    if (!this.proc) return;
    const p = this.proc;
    this.proc = null;
    return new Promise<void>((resolve) => {
      const done = () => resolve();
      p.on('close', done);
      p.kill('SIGTERM');
      setTimeout(() => { if (!p.killed) p.kill('SIGKILL'); resolve(); }, 3000);
    });
  }

  get isRunning(): boolean {
    return this.proc !== null && !this.proc.killed;
  }

  dispose(): void {
    this.stop();
  }
}
