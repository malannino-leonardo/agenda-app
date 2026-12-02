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
    // apply: 'build' means this only ever runs for builds. Never skip the pin silently.
    if (!origin || origin.protocol !== 'https:' || origin.hostname.includes('your-project-ref')) {
      throw new Error('Cannot pin the CSP connect-src: VITE_SUPABASE_URL is not a valid https URL.');
    }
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

/** Production builds must never ship without a real Supabase project (no demo-auth fallback). */
const assertProductionEnv = (env: Record<string, string>): void => {
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY;
  const problems: string[] = [];
  if (!url || !url.startsWith('https://') || url.includes('your-project-ref')) {
    problems.push('VITE_SUPABASE_URL must be set to your https Supabase project URL');
  }
  if (!key || key.includes('your-anon-key')) {
    problems.push('VITE_SUPABASE_ANON_KEY must be set to your project anon key');
  }
  if (problems.length) {
    throw new Error(`Production build blocked:\n - ${problems.join('\n - ')}`);
  }
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  if (mode === 'production') assertProductionEnv(env);
  return {
    plugins: [react(), pinSupabaseConnectSrc(env.VITE_SUPABASE_URL)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      // Not exposed on the local network by default; pass --host explicitly when LAN access is needed
      host: false,
    },
    build: {
      // Never ship source maps (they would expose the full source in production)
      sourcemap: false,
    },
  };
});
