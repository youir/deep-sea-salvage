'use strict';
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');
const root = path.resolve(__dirname, '..');

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav'
};

// 只开放试玩所需路径。拒绝目录索引、隐藏文件和符号链接指向的其他位置。
function allowed(url) {
  const route = decodeURIComponent(url.split('?')[0]);
  // 三个入口指向同一个真实文件，保持下方对其他符号链接的限制。
  if (route === '/' || route === '/index.html' || route === '/lantern.html') return 'lantern.html';
  if (route === '/output/深海打捞探险_暗海夺宝.html') return route.slice(1);
  if (!/^\/(?:src|assets)\//.test(route) || /[\\:\x00]/.test(route)) return null;
  const parts = route.slice(1).split('/');
  if (parts.some(part => !part || part.startsWith('.'))) return null;
  return route.slice(1);
}

function createServer() {
  return http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    }
    try {
      const name = allowed(req.url);
      const type = name && types[path.extname(name).toLowerCase()];
      if (!type) return res.writeHead(404).end();
      const file = path.join(root, name);
      if (await fs.realpath(file) !== file || !(await fs.stat(file)).isFile()) {
        return res.writeHead(404).end();
      }
      const data = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (error) {
      res.writeHead(error instanceof URIError ? 400 : 404).end();
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  const server = createServer();
  server.listen(port, '127.0.0.1', () => {
    console.log('深海打捞探险 · 暗海夺宝  http://127.0.0.1:' + server.address().port + '/');
  });
}
module.exports = { createServer };
