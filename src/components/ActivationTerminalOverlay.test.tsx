import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivationTerminalOverlay } from "./ActivationTerminalOverlay";

function mockMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

const result = {
  steps: [{ label: "Editor", status: "success" as const }],
  activationLogPath: null,
};

function renderOverlay(open: boolean, onClose = vi.fn()) {
  return render(
    <ActivationTerminalOverlay
      open={open}
      sessionLabel="Trabalho"
      result={result}
      error={null}
      onClose={onClose}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("activation overlay motion", () => {
  it("lists the step and waits out the exit before unmounting", () => {
    mockMotion(false);
    vi.useFakeTimers();
    const onClose = vi.fn();
    const view = renderOverlay(true, onClose);
    expect(screen.getByRole("dialog").textContent).toContain("Editor");

    view.rerender(
      <ActivationTerminalOverlay
        open={false}
        sessionLabel="Trabalho"
        result={result}
        error={null}
        onClose={onClose}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("terminal-overlay--leaving");

    act(() => {
      vi.advanceTimersByTime(219);
    });
    expect(screen.getByRole("dialog")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes immediately when reduced motion is set", () => {
    mockMotion(true);
    const view = renderOverlay(true);
    view.rerender(
      <ActivationTerminalOverlay
        open={false}
        sessionLabel="Trabalho"
        result={result}
        error={null}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
