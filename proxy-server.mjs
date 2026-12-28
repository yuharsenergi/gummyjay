import http from 'node:http';
import { handleProxyRequest } from './proxy-handler.mjs';

const port = Number(process.env.PROXY_PORT) || 3001;
const host = process.env.PROXY_HOST || '0.0.0.0';

const server = http.createServer((req, res) => {
  const pathname = (req.url || '').split('?')[0];

  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok\n');
    return;
  }

  if (pathname === '/api/proxy') {
    void handleProxyRequest(req, res);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: false, error: 'Not found' }));
});

server.listen(port, host, () => {
  console.log(`CORS proxy listening on http://${host}:${port}`);
});

const shutdown = (signal) => {
  console.log(`Received ${signal}, shutting down proxy...`);
  server.close(() => process.exit(0));
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
