import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// In development the browser talks to /webhook on localhost and Vite forwards
// it to your n8n server, so there are no CORS problems while testing.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    server: {
      proxy: env.N8N_URL
        ? { "/webhook": { target: env.N8N_URL, changeOrigin: true } }
        : undefined,
    },
  };
});
