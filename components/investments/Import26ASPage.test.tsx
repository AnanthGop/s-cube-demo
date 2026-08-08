import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Import26ASPage } from "./Import26ASPage";

const fyList = [{ id: 7, name: "2025-2026", status: "Open" }];

describe("Import26ASPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a back button when 26AS landing navigation is provided", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => [],
    } as Response);
    const onBackTo26ASLanding = vi.fn();

    render(
      <Import26ASPage
        fyList={fyList}
        onBackTo26ASLanding={onBackTo26ASLanding}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /back to 26as reco/i }));

    expect(onBackTo26ASLanding).toHaveBeenCalledTimes(1);
  });
});
