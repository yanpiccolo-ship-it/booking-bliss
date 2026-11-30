import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";
import { portableAssetUrl } from "./src/lib/portable-assets";

const portableAssets: Plugin = {
  name: "portable-lovable-assets",
  enforce: "post",
  transform(code, id) {
    if (!id.split("?")[0].endsWith(".asset.json")) return;
    return {
      code: code.replace(/(["'])(\/__l5e\/assets-v1\/[^"']+)\1/g, (_, quote, url) => `${quote}${portableAssetUrl(url)}${quote}`),
      map: null,
    };
  },
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), portableAssets, mode === "development" && componentTagger(), mcpPlugin()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
