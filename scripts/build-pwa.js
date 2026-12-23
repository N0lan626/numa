// Après `expo export` : génère dist/sw.js (tous les fichiers en cache) et enregistre le service worker.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dist = path.join(__dirname, '..', 'dist');
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );

// Cloudflare Pages ignore les dossiers node_modules : sans ce renommage, SQLite et les polices manquent en ligne.
const vendorFrom = path.join(dist, 'assets', 'node_modules');
if (fs.existsSync(vendorFrom)) {
  fs.renameSync(vendorFrom, path.join(dist, 'assets', 'vendor'));
  for (const file of walk(dist).filter((f) => /\.(js|html|css|json)$/.test(f))) {
    const text = fs.readFileSync(file, 'utf8');
    if (text.includes('assets/node_modules/')) {
      fs.writeFileSync(file, text.replaceAll('assets/node_modules/', 'assets/vendor/'));
    }
  }
}

const indexPath = path.join(dist, 'index.html');
const register = `<script>
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js');
        // Demande à Safari de ne pas effacer les statistiques.
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      }
    </script>`;
fs.writeFileSync(indexPath, fs.readFileSync(indexPath, 'utf8').replace('</body>', `${register}\n  </body>`));

const hash = crypto.createHash('sha256');
const urls = walk(dist)
  .map((file) => ({ file, rel: path.relative(dist, file).split(path.sep).join('/') }))
  .filter(({ rel }) => !['sw.js', 'metadata.json', '_headers', '_redirects'].includes(rel))
  .sort((a, b) => a.rel.localeCompare(b.rel))
  .map(({ file, rel }) => {
    hash.update(rel).update(fs.readFileSync(file));
    // '/' et non '/index.html' : certains hébergeurs redirigent ce dernier.
    return rel === 'index.html' ? '/' : encodeURI(`/${rel}`);
  });
const version = hash.digest('hex').slice(0, 12);

fs.writeFileSync(
  path.join(dist, 'sw.js'),
  `const CACHE = 'numa-${version}';
const URLS = ${JSON.stringify(urls)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(URLS.map((u) => new Request(u, { cache: 'reload' })))),
  );
});

// La nouvelle version s'active quand l'app a été fermée : jamais en pleine session.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('numa-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(request.mode === 'navigate' ? '/' : request, { ignoreSearch: true, ignoreVary: true });
      return hit || fetch(request);
    }),
  );
});
`,
);
console.log(`PWA : ${urls.length} fichiers en cache (numa-${version})`);
