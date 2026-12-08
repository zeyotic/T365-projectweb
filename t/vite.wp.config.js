import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Builds the panel as a plain script WordPress can enqueue.
export default defineConfig({
  plugins: [react()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "wp-plugin/t365-panel/dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: { entry: "src/main.jsx", name: "T365Panel", formats: ["iife"], fileName: () => "t365-panel.js" },
  },
});
