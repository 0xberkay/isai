import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname);
  const api = new URL(env.VITE_API_URL || "http://127.0.0.1:7860");
  const ws = api.protocol === "https:" ? "wss:" : "ws:";
  // Tailscale üzerinden (örn. 100.x IP veya *.ts.net) açılınca hem site hem API aynı adresin farklı portlarında.
  const allowedHosts = api.hostname === "127.0.0.1" || api.hostname === "localhost" ? [] : [api.hostname, ".ts.net"];
  const pub = env.VITE_PUBLIC_HOST ? ` ${ws}//${env.VITE_PUBLIC_HOST}:7861` : "";
  // Sunucu yalnızca bu adresten gelen siteyi kabul eder (ISAI_SITE_ORIGINS); port bu yüzden sabit.
  const serve = {
    host: "127.0.0.1",
    port: 7861,
    strictPort: true,
    allowedHosts,
    headers: {
      "Content-Security-Policy": `default-src 'self'; connect-src 'self' ws://localhost:7861 ws://127.0.0.1:7861 ${ws}//${api.hostname}:7861 ${api.origin}${pub}; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  };
  return { server: serve, preview: serve };
});
