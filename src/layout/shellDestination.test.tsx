import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import App from "../App";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-opener", () => ({
  openPath: vi.fn(),
}));

beforeEach(() => {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("min-width"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  vi.mocked(invoke).mockImplementation((cmd: string) => {
    if (cmd === "get_settings") {
      return Promise.resolve({ schema_version: 1, profiles_root: "/tmp/profiles", theme: "dark" });
    }
    if (cmd === "list_session_profiles" || cmd === "list_assistant_running_apps") {
      return Promise.resolve([]);
    }
    return Promise.resolve(undefined);
  });
});

afterEach(() => {
  cleanup();
});

describe("shell destinations", () => {
  it("replaces the previous destination so only the incoming view stays interactive", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Sessões Hub" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Captura" }));
    expect(await screen.findByRole("heading", { name: "Assistente de captura" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Sessões Hub" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Definições" }));
    expect(await screen.findByRole("heading", { name: "Definições" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Assistente de captura" })).toBeNull();
  });
});
