import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";

export default defineConfig(({ command }) => {
  const isVercel = Boolean(process.env["VERCEL"]);
  const nitroPreset = isVercel ? "vercel" : (process.env["NITRO_PRESET"] || "node-server");

  return {
    resolve: {
      tsconfigPaths: true,
    },
    plugins: [
      tailwindcss(),
      tanstackStart({
        server: { entry: "server" },
      }),
      command === "build" ? nitro({ preset: nitroPreset }) : null,
      react(),
    ],
    server: {
      port: 3000,
      host: true,
    },
  };
});
