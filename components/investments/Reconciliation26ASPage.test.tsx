import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Reconciliation26ASPage } from "./Reconciliation26ASPage";

describe("Reconciliation26ASPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows a back button when 26AS landing navigation is provided", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ panOptions: [], rows: [], totals: {} }),
    } as Response);
    const onBackTo26ASLanding = vi.fn();

    render(
      <Reconciliation26ASPage
        fyList={[{ id: 2, name: "2026-2027", status: "Open" }]}
        onBackTo26ASLanding={onBackTo26ASLanding}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /back to 26as reco/i }));

    expect(onBackTo26ASLanding).toHaveBeenCalledTimes(1);
  });

  it("renders grouped reconciliation headers, totals and status badges", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        panOptions: ["ABCDE1234F"],
        rows: [
          {
            id: "CHNT00969D",
            tan: "CHNT00969D",
            institutionName: "THE FEDERAL BANK LTD",
            fdInterest: 1000,
            fdTds: 100,
            as26Interest: 900,
            as26Tds: 90,
            differenceInterest: 100,
            differenceTds: 10,
            totalTdsDeposited: 90,
            status: "DIFFERENCE",
            fdDetails: [],
            as26Details: [],
          },
        ],
        totals: {
          fdInterest: 1000,
          fdTds: 100,
          as26Interest: 900,
          as26Tds: 90,
          differenceInterest: 100,
          differenceTds: 10,
          totalTdsDeposited: 90,
        },
      }),
    } as Response);

    render(
      <Reconciliation26ASPage
        fyList={[{ id: 2, name: "2026-2027", status: "Open" }]}
        themeColor="brand-600"
      />,
    );

    await waitFor(() => expect(screen.getByText("THE FEDERAL BANK LTD")).toBeInTheDocument());

    expect(screen.getByText("FD Register")).toBeInTheDocument();
    expect(screen.getByText("Form 26AS")).toBeInTheDocument();
    expect(screen.getAllByText("Difference").length).toBeGreaterThan(0);
    expect(screen.getAllByText("DIFFERENCE").length).toBeGreaterThan(0);
    expect(screen.getByText("TOTAL")).toBeInTheDocument();
    expect(screen.getByText("ABCDE1234F")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /export csv/i })).toBeInTheDocument();
  });
});
