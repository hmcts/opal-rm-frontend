// @vitest-environment node
import { HttpRequest } from '@angular/common/http';
import { createServer, Server } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSsrSocketRequest } from './ssr-socket-request';

describe('local SSR socket transport', () => {
  let directory: string;
  let socketPath: string;
  let server: Server;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'rm-socket-'));
    socketPath = join(directory, 'http.sock');
    server = createServer((req, res) => {
      if (req.url === '/abort') {
        res.writeHead(200);
        res.write('{');
        setImmediate(() => res.destroy());
        return;
      }
      if (req.url === '/empty') {
        res.writeHead(204);
        res.end();
        return;
      }
      if (req.url === '/redirect') {
        res.writeHead(302, { Location: '/destination' });
        res.end('{}');
        return;
      }
      if (req.url === '/failure') {
        res.writeHead(503);
        res.end('{}');
        return;
      }
      if (req.url === '/text') {
        res.end('text');
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ path: req.url }));
    });
    await new Promise<void>((resolve) => server.listen(socketPath, resolve));
  });
  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  it('preserves query parameters and parses JSON', async () => {
    const response = await firstValueFrom(
      createSsrSocketRequest(socketPath)(new HttpRequest('GET', 'http://localhost/data?limit=2')),
    );
    expect(response).toMatchObject({ status: 200, body: { path: '/data?limit=2' } });
  });
  it('supports text and empty responses', async () => {
    await expect(
      firstValueFrom(
        createSsrSocketRequest(socketPath)(new HttpRequest('GET', 'http://localhost/text', { responseType: 'text' })),
      ),
    ).resolves.toMatchObject({ body: 'text' });
    await expect(
      firstValueFrom(createSsrSocketRequest(socketPath)(new HttpRequest('GET', 'http://localhost/empty'))),
    ).resolves.toMatchObject({ status: 204, body: null });
  });
  it.each([
    ['text', 200],
    ['failure', 503],
    ['redirect', 302],
    ['abort', 0],
  ])('reports %s without following redirects', async (path, status) => {
    await expect(
      firstValueFrom(createSsrSocketRequest(socketPath)(new HttpRequest('GET', `http://localhost/${path}`))),
    ).rejects.toMatchObject({ status });
  });
  it('reports a missing socket as a transport failure', async () => {
    await expect(
      firstValueFrom(
        createSsrSocketRequest(join(directory, 'missing.sock'))(new HttpRequest('GET', 'http://localhost/data')),
      ),
    ).rejects.toMatchObject({ status: 0 });
  });
});
