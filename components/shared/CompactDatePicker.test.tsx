import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompactDatePicker } from "./CompactDatePicker";

describe("CompactDatePicker", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens a compact month selector before selecting a day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-05T04:00:00.000Z"));
    const onChange = vi.fn();

    render(<CompactDatePicker value="" onChange={onChange} ariaLabel="Start Date" />);

    fireEvent.click(screen.getByLabelText("Start Date"));
    fireEvent.click(screen.getByRole("button", { name: "June" }));
    fireEvent.click(screen.getByRole("button", { name: "July" }));
    fireEvent.click(screen.getByRole("button", { name: "10" }));

    expect(onChange).toHaveBeenCalledWith("2026-07-10");
  });

  it("shows the month summary after selecting a year", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-05T04:00:00.000Z"));
    const onChange = vi.fn();

    render(<CompactDatePicker value="" onChange={onChange} ariaLabel="End Date" />);

    fireEvent.click(screen.getByLabelText("End Date"));
    fireEvent.click(screen.getByRole("button", { name: "2026" }));
    fireEvent.click(screen.getByRole("button", { name: "2027" }));

    expect(screen.getByRole("button", { name: "January" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "December" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "August" }));
    fireEvent.click(screen.getByRole("button", { name: "10" }));

    expect(onChange).toHaveBeenCalledWith("2027-08-10");
  });
});
