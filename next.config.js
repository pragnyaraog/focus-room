const path = require('path');
const configuredOrigin = process.env.FOCUSROOM_APP_ORIGIN;
const originHostname = URL.canParse(configuredOrigin) ? new URL(configuredOrigin).hostname : '';
const loopbackOrigin = ['localhost', '127.0.0.1', '[::1]'].includes(originHostname);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Next 15 rewrites loopback hosts in same-host middleware redirects.
  skipMiddlewareUrlNormalize: loopbackOrigin,
  distDir: process.env.FOCUSROOM_NEXT_DIST_DIR === '.next-phase3-browser' ? '.next-phase3-browser' : '.next',
  logging: { incomingRequests: { ignore: [/^\/auth\/(?:confirm|callback)(?:[/?]|$)/, /^\/callback(?:[/?]|$)/] } },
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ['pdf-parse'],
  outputFileTracingIncludes: {
    '/doubt-solver/**': ['./lib/documents/*.mjs', './node_modules/unpdf/package.json', './node_modules/unpdf/dist/**/*'],
    '/doubt-solver': ['./lib/documents/*.mjs', './node_modules/unpdf/package.json', './node_modules/unpdf/dist/**/*'],
  },
};

module.exports = nextConfig;