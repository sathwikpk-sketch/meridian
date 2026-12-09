import http from 'node:http';
const req = http.get({ host: '127.0.0.1', port: Number(process.env.PORT) || 3000, path: '/healthz', timeout: 3000 }, (r) => process.exit(r.statusCode === 200 ? 0 : 1));
req.on('error', () => process.exit(1));
req.on('timeout', () => { req.destroy(); process.exit(1); });
