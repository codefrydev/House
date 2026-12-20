import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
export const serve = (port = 0) =>
  new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const path = req.url.split('?')[0];
      const file = path === '/' ? '/index.html' : path;
      const type = { html: 'text/html', css: 'text/css', jpg: 'image/jpeg', js: 'text/javascript' }[
        file.split('.').pop()
      ];
      if (type && /^\/(index.html|(?:js|css|vendor|assets)\/[\w./-]+)$/.test(file) && !file.includes('..')) {
        try {
          const buf = await readFile(new URL('..' + file, import.meta.url));
          res.writeHead(200, { 'Content-Type': type });
          return res.end(buf);
        } catch {}
      }
      res.writeHead(404);
      res.end();
    }).listen(port, '127.0.0.1', () => resolve(server));
  });
if (import.meta.main) {
  const server = await serve(Number(process.env.PORT) || 5173);
  console.log('http://127.0.0.1:' + server.address().port);
}
