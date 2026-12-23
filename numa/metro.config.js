const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite (Web) charge un module WebAssembly.
config.resolver.assetExts.push('wasm');

// SharedArrayBuffer (requis par expo-sqlite Web) exige l'isolation cross-origin.
// require-corp et non credentialless : Safari (iPhone) ne gère pas ce dernier.
// Ne concerne que le serveur de développement ; l'hébergeur devra envoyer les mêmes en-têtes.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

module.exports = config;
