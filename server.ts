import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const port = Number(process.env.PORT) || 8080;
const host = process.env.HOST || '0.0.0.0';
const distDir = path.resolve(__dirname, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Basic security headers matching the previous reverse-proxy defaults
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Container healthcheck endpoint
  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).type('text/plain').send('ok\n');
  });

  // Serve hashed static assets with immutable caching
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
      fallthrough: false,
    }),
  );

  // Serve remaining static files from Vite build output
  app.use(express.static(distDir, { index: 'index.html' }));

  // SPA fallback for client-side routes
  app.get('*', (_req: Request, res: Response) => {
    if (!fs.existsSync(indexHtmlPath)) {
      res.status(503).type('text/plain').send('Application build not found. Run npm run build first.\n');
      return;
    }
    res.sendFile(indexHtmlPath);
  });

  return app;
}

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const app = createApp();
  const server = app.listen(port, host, () => {
    console.log(`JSON Workbench listening on http://${host}:${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
