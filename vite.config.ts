import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { sourcemap: false, target: "es2022", rollupOptions: { output: { manualChunks: { supabase: ["@supabase/supabase-js"], motion: ["motion"], react: ["react", "react-dom", "react-router-dom"] } } } },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
} as any);
