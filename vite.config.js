import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { handler as espnHandler } from './netlify/functions/espn.js'

// Serve the Netlify ESPN proxy during `npm run dev` too, so the app works
// locally without needing `netlify dev`.
const proxyDev = {
  name: 'espn-proxy-dev',
  configureServer(server) {
    server.middlewares.use('/.netlify/functions/espn', async (req, res) => {
      const params = new URL(req.url, 'http://localhost').searchParams;
      const out = await espnHandler({ queryStringParameters: Object.fromEntries(params) });
      res.statusCode = out.statusCode;
      Object.entries(out.headers ?? {}).forEach(([k, v]) => res.setHeader(k, v));
      res.end(out.body);
    });
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), proxyDev],
})
