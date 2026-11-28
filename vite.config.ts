import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

/**
 * The CSP header in vercel.json has to allow `https://*.supabase.co` because it
 * cannot know which project this build talks to. This plugin adds a second,
 * meta-tag policy at build time that pins connect-src to the exact Supabase
 * origin. Browsers enforce every policy they receive, so the effective rule is
 * the intersection: data can only be sent to this app and its own project,
 * never to another *.supabase.co project an attacker controls.
 */
const pinSupabaseConnectSrc = (supabaseUrl: string | undefined): Plugin => ({
  name: 'pin-supabase-connect-src',
  apply: 'build',
  transformIndexHtml() {
    let origin: URL | null = null;
    try {
      origin = supabaseUrl ? new URL(supabaseUrl) : null;
    } catch {
      origin = null;
    }
    if (!origin || origin.protocol !== 'https:' || origin.hostname.includes('your-project-ref')) return [];
    const host = origin.host;
    return [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: `connect-src 'self' https://${host} wss://${host}`,
        },
        injectTo: 'head-prepend',
      },
    ];
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), pinSupabaseConnectSrc(env.VITE_SUPABASE_URL)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      host: true,
    },
    build: {
      // Never ship source maps (they would expose the full source in production)
      sourcemap: false,
    },
  };
});
