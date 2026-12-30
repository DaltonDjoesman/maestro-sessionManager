import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd());
const tokens = readFileSync(resolve(root, "src/styles/tokens.css"), "utf8");
const appCss = readFileSync(resolve(root, "src/App.css"), "utf8");
const components = readFileSync(resolve(root, "src/styles/components.css"), "utf8");

describe("interface motion styles", () => {
  it("defines duration and easing tokens for dark and light", () => {
    const lightAt = tokens.indexOf('[data-theme="light"]');
    const dark = tokens.slice(0, lightAt);
    const light = tokens.slice(lightAt);
    for (const block of [dark, light]) {
      expect(block).toContain("--duration-fast:");
      expect(block).toContain("--duration-base:");
      expect(block).toContain("--ease-out:");
    }
  });

  it("points view enter, press, and overlay motion at those tokens", () => {
    expect(appCss).toContain("animation: app-view-enter var(--duration-base) var(--ease-out)");
    expect(components).toContain("transform var(--duration-fast) var(--ease-out)");
    expect(components).toContain("animation: motion-enter var(--duration-base) var(--ease-out)");
    expect(components).toContain("animation: motion-exit var(--duration-base) var(--ease-out)");
    expect(components).toMatch(/\.terminal-overlay--leaving\s*\{[^}]*pointer-events:\s*none/);
  });

  it("drops transform travel under reduced motion and keeps focus outlines", () => {
    expect(tokens).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*--duration-fast:\s*0ms/);
    expect(tokens).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*--duration-base:\s*0ms/);
    const start = appCss.indexOf("@media (prefers-reduced-motion: reduce)");
    const reduced = appCss.slice(start, appCss.indexOf(".hub-section", start));
    expect(reduced).toContain("transform: none");
    expect(reduced).toContain(".app-main-inner");
    expect(reduced).toContain(".profile-card:active");
    expect(reduced).toContain(".terminal-overlay--leaving");
    expect(reduced).not.toContain("outline:");
    expect(components).toContain("outline: 2px solid var(--accent)");
  });
});
