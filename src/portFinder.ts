import * as net from 'net';

export function findFreePort(startPort = 8550): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      findFreePort(startPort + 1).then(resolve).catch(reject);
    });
    server.listen(startPort, '127.0.0.1', () => {
      const port = (server.address() as net.AddressInfo).port;
      server.close(() => resolve(port));
    });
  });
}

export function waitForPort(port: number, host: string, timeoutMs = 30000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const socket = new net.Socket();
      socket.setTimeout(1000);
      const fail = () => {
        socket.destroy();
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out after ${timeoutMs / 1000}s waiting for ${host}:${port}`));
        } else {
          setTimeout(check, 500);
        }
      };
      socket.on('connect', () => { socket.destroy(); resolve(); });
      socket.on('timeout', fail);
      socket.on('error', fail);
      socket.connect(port, host);
    };
    check();
  });
}
