import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Landing26ASPage } from "./Landing26ASPage";

describe("Landing26ASPage", () => {
  it("uses the same bordered header shell as the investment forms", () => {
    render(
      <Landing26ASPage
        themeColor="brand-600"
        onOpenImport={vi.fn()}
        onOpenReconciliation={vi.fn()}
      />,
    );

    const pageShell = screen.getByTestId("landing-26as-shell");
    const header = screen.getByTestId("landing-26as-header");

    expect(pageShell).toHaveClass("bg-white", "rounded-3xl", "border", "border-slate-200", "overflow-hidden");
    expect(header).toHaveClass("bg-brand-600", "text-white");
    expect(screen.getByRole("heading", { name: /^26as$/i })).toBeInTheDocument();
  });

  it("keeps the import and reconciliation navigation actions", () => {
    const onOpenImport = vi.fn();
    const onOpenReconciliation = vi.fn();

    render(
      <Landing26ASPage
        onOpenImport={onOpenImport}
        onOpenReconciliation={onOpenReconciliation}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /26as import/i }));
    fireEvent.click(screen.getByRole("button", { name: /26as reconciliation/i }));

    expect(onOpenImport).toHaveBeenCalledTimes(1);
    expect(onOpenReconciliation).toHaveBeenCalledTimes(1);
  });
});
