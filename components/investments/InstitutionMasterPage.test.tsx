import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InstitutionMasterPage } from "./InstitutionMasterPage";

const institutions = [
  {
    id: 1,
    institutionType: "BANKS" as const,
    institutionName: "Federal Bank",
    branchName: "Main",
    city: "Chennai",
    pincode: "600001",
    tanNumber: "CHNT00969D",
  },
];

describe("InstitutionMasterPage", () => {
  it("shows existing institutions but hides mutation controls for view-only access", () => {
    render(<InstitutionMasterPage data={institutions} onUpdate={vi.fn()} canEdit={false} />);

    expect(screen.getByText("Federal Bank")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add institution/i })).not.toBeInTheDocument();
    expect(screen.queryByTitle("Edit")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Delete")).not.toBeInTheDocument();
  });

  it("does not expose pincode in the institution master table or form", () => {
    render(<InstitutionMasterPage data={institutions} onUpdate={vi.fn()} />);

    expect(screen.queryByText("Pincode")).not.toBeInTheDocument();
    expect(screen.queryByText("600001")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /add institution/i }));

    expect(screen.queryByText("Pincode")).not.toBeInTheDocument();
  });

  it("creates institution rows without carrying a pincode field", () => {
    const onUpdate = vi.fn();
    render(<InstitutionMasterPage data={[]} onUpdate={onUpdate} />);

    fireEvent.click(screen.getByRole("button", { name: /add institution/i }));
    fireEvent.change(screen.getByPlaceholderText("e.g. HDFC Bank"), { target: { value: "HDFC Bank" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Andheri East"), { target: { value: "Andheri East" } });
    fireEvent.click(screen.getByRole("button", { name: /create institution/i }));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0][0]).not.toHaveProperty("pincode");
  });

  it("uses a temporary negative id for newly created rows until the backend assigns the company-scoped id", () => {
    const onUpdate = vi.fn();
    render(<InstitutionMasterPage data={institutions} onUpdate={onUpdate} />);

    fireEvent.click(screen.getByRole("button", { name: /add institution/i }));
    fireEvent.change(screen.getByPlaceholderText("e.g. HDFC Bank"), { target: { value: "HDFC Bank" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Andheri East"), { target: { value: "Andheri East" } });
    fireEvent.click(screen.getByRole("button", { name: /create institution/i }));

    expect(onUpdate.mock.calls[0][0][1].id).toBeLessThan(0);
  });

  it("rejects TAN values that do not match the Indian TAN format", () => {
    const onUpdate = vi.fn();
    render(<InstitutionMasterPage data={[]} onUpdate={onUpdate} />);

    fireEvent.click(screen.getByRole("button", { name: /add institution/i }));
    fireEvent.change(screen.getByPlaceholderText("e.g. HDFC Bank"), { target: { value: "HDFC Bank" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Andheri East"), { target: { value: "Andheri East" } });
    fireEvent.change(screen.getByLabelText("TAN Number"), { target: { value: "1234567890" } });
    fireEvent.click(screen.getByRole("button", { name: /create institution/i }));

    expect(onUpdate).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Invalid TAN" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText("TAN must be a valid 10-character Indian TAN, e.g. ABCD12345E.")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "OK" }));

    expect(screen.queryByRole("dialog", { name: "Invalid TAN" })).not.toBeInTheDocument();
  });

  it("normalizes a valid TAN before creating an institution", () => {
    const onUpdate = vi.fn();
    render(<InstitutionMasterPage data={[]} onUpdate={onUpdate} />);

    fireEvent.click(screen.getByRole("button", { name: /add institution/i }));
    fireEvent.change(screen.getByPlaceholderText("e.g. HDFC Bank"), { target: { value: "HDFC Bank" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Andheri East"), { target: { value: "Andheri East" } });
    fireEvent.change(screen.getByLabelText("TAN Number"), { target: { value: "abcd12345e" } });
    fireEvent.click(screen.getByRole("button", { name: /create institution/i }));

    expect(onUpdate.mock.calls[0][0][0]).toMatchObject({ tanNumber: "ABCD12345E" });
  });

  it("blocks duplicate institution names within the same institution type", () => {
    const onUpdate = vi.fn();
    render(<InstitutionMasterPage data={institutions} onUpdate={onUpdate} />);

    fireEvent.click(screen.getByRole("button", { name: /add institution/i }));
    fireEvent.change(screen.getByPlaceholderText("e.g. HDFC Bank"), { target: { value: " federal bank " } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Andheri East"), { target: { value: "Secondary" } });
    fireEvent.click(screen.getByRole("button", { name: /create institution/i }));

    expect(onUpdate).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Duplicate Institution" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText("An institution with this name already exists in the selected category.")).toBeInTheDocument();
  });

  it("allows the same institution name in a different institution type", () => {
    const onUpdate = vi.fn();
    render(<InstitutionMasterPage data={institutions} onUpdate={onUpdate} />);

    fireEvent.click(screen.getByRole("button", { name: /add institution/i }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "INSTITUTIONS" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. HDFC Bank"), { target: { value: "Federal Bank" } });
    fireEvent.change(screen.getByPlaceholderText("e.g. Andheri East"), { target: { value: "Secondary" } });
    fireEvent.click(screen.getByRole("button", { name: /create institution/i }));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0][0][1]).toMatchObject({
      institutionType: "INSTITUTIONS",
      institutionName: "Federal Bank",
    });
  });

  it("resets to a valid page when the institution list shrinks", async () => {
    const manyInstitutions = Array.from({ length: 11 }, (_, index) => ({
      id: index + 1,
      institutionType: "BANKS" as const,
      institutionName: `Bank ${index + 1}`,
      branchName: "Main",
      city: "Chennai",
      tanNumber: undefined,
    }));
    const { container, rerender } = render(<InstitutionMasterPage data={manyInstitutions} onUpdate={vi.fn()} />);

    const nextButton = Array.from(container.querySelectorAll("button")).at(-1) as HTMLButtonElement;
    fireEvent.click(nextButton);

    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();

    rerender(<InstitutionMasterPage data={[manyInstitutions[0]]} onUpdate={vi.fn()} />);

    await waitFor(() => expect(screen.getByText("Page 1 of 1")).toBeInTheDocument());
    expect(screen.getByText((_, element) =>
      element?.textContent?.replace(/\s+/g, " ").trim() === "Showing 1 to 1 of 1 institutions",
    )).toBeInTheDocument();
    expect(screen.queryByText("Bank 11")).not.toBeInTheDocument();
    expect(screen.getByText("Bank 1")).toBeInTheDocument();
  });
});
