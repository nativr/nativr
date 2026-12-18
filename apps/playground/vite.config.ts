import { defineConfig } from "vite";

export default defineConfig({
  // Relative URLs let the same build serve from a site root or a sub-path such as /playground/.
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
  build: {
    target: "es2022",
    sourcemap: true,
  },
});
