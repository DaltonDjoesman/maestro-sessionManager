import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import type { ProfileCatalogEntry } from "../types/profile";
import { SessionHubPage } from "./SessionHubPage";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

const lists: Array<(rows: ProfileCatalogEntry[]) => void> = [];

function entry(name: string): ProfileCatalogEntry {
  return {
    filePath: `/profiles/${name}.json`,
    fileName: `${name}.json`,
    valid: true,
    sessionId: name,
    name,
    applicationsCount: 1,
    hasBrowser: false,
  };
}

function renderHub() {
  return render(
    <SessionHubPage
      profilesRoot=""
      onEdit={() => {}}
      onActivationComplete={() => {}}
      onPreviewComplete={() => {}}
    />,
  );
}

beforeEach(() => {
  lists.length = 0;
  vi.mocked(invoke).mockImplementation((cmd: string) => {
    if (cmd === "list_session_profiles") {
      return new Promise((resolve) => {
        lists.push(resolve);
      });
    }
    if (cmd === "delete_session_profile") return Promise.resolve(undefined);
    if (cmd === "load_session_profile" || cmd === "activate_session_profile") {
      return new Promise(() => {});
    }
    return Promise.resolve(undefined);
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("session hub progress", () => {
  it("shows a loading hint instead of the empty state until the first catalog arrives", async () => {
    renderHub();
    expect(screen.getByRole("status").textContent).toContain("A carregar sessões");
    expect(screen.queryByRole("heading", { name: "Ainda sem sessões" })).toBeNull();

    lists[0]?.([]);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Ainda sem sessões" })).toBeTruthy();
    });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps existing cards actionable while a later refresh is in flight", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderHub();
    lists[0]?.([entry("Alpha"), entry("Beta")]);
    await screen.findAllByRole("button", { name: "Ativar" });

    fireEvent.click(screen.getAllByRole("button", { name: "Mais ações" })[0]!);
    fireEvent.click(screen.getByRole("menuitem", { name: "Apagar" }));

    await waitFor(() => {
      expect(lists.length).toBeGreaterThan(1);
    });
    const activate = screen.getAllByRole("button", { name: "Ativar" });
    expect(activate.every((button) => !button.hasAttribute("disabled"))).toBe(true);
    expect(screen.getByRole("searchbox", { name: "Pesquisar" }).hasAttribute("disabled")).toBe(false);
  });

  it("disables only the card that is activating", async () => {
    renderHub();
    lists[0]?.([entry("Alpha"), entry("Beta")]);
    const activate = await screen.findAllByRole("button", { name: "Ativar" });
    fireEvent.click(activate[0]!);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "A processar…" }).hasAttribute("disabled")).toBe(true);
    });
    expect(screen.getByRole("button", { name: "Ativar" }).hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("searchbox", { name: "Pesquisar" }).hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("button", { name: "Importar" }).hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("button", { name: "Nova sessão" }).hasAttribute("disabled")).toBe(false);
  });
});
