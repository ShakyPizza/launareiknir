import { defineConfig } from "vitest/config";
import { renderAnnualHtml } from "./js/annual-html.js";

export default defineConfig({
  base: "/",
  plugins: [{ name: "annual-tax-html", transformIndexHtml: { order: "pre", handler: html => renderAnnualHtml(html) } }],
  test: {
    environment: "jsdom",
    globals: true
  }
});
