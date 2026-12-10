import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

export default defineConfig({
  server: {
    proxy: {
      "/youtube-api": {
        target: "https://cosmic-vibes-backend.onrender.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/youtube-api/, ""),
      },
    },
  },
  plugins: [
    tanstackStart({ server: { entry: "src/server.ts" } }),
    nitro(),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
});
