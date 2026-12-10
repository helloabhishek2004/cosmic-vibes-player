import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

export default defineConfig(({ command }) => ({
  plugins: [
    tanstackStart({ server: { entry: "src/server.ts" } }),
    nitro(command === "serve" ? {
      routeRules: {
        "/youtube-api/**": { proxy: "https://cosmic-vibes-backend.onrender.com/**" },
      },
    } : {}),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
}));
