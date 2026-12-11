import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

const dist = process.argv.includes('--dist');
const portArgument = process.argv.findIndex((argument) => argument === '--port');
const port = portArgument < 0 ? 5173 : Number(process.argv[portArgument + 1]);
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const files = new Set([
  '/index.html', '/src/style.css', '/src/main.js', '/src/content.js', '/src/session.js', '/src/scene.js',
  '/src/tatoeba.js',
  '/vendor/three.module.js', '/vendor/three.core.js',
]);

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const url = new URL(request.url, 'http://localhost');
  const path = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!files.has(path)) {
    response.writeHead(404).end('Not found');
    return;
  }
  const file = dist ? `dist${path}` : path.replace(/^\/vendor\//, '/node_modules/three/build/').slice(1);
  try {
    const body = await readFile(resolve(file));
    response.writeHead(200, {
      'Content-Type': `${mime[extname(path)]}; charset=utf-8`,
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end('File unavailable. Run npm ci or npm run build.');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Контур · http://127.0.0.1:${server.address().port}/`);
});
