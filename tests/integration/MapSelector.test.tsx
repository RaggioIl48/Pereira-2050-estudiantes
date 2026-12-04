import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MapSelector } from "../../src/ui/MapSelector";

describe("one city and legacy save recovery", () => {
  it("shows one city and no map-switch controls", () => {
    render(<MapSelector />);
    expect(screen.getByText(/Pereira · ciudad completa/)).toBeDefined();
    expect(screen.queryByTestId("map-btn-center")).toBeNull();
    expect(screen.queryByTestId("map-btn-expanded")).toBeNull();
  });
  it("downloads the untouched legacy JSON", async () => {
    const raw = '{"saved":"previous center edits"}';
    const download = vi.fn();
    render(<MapSelector readArchive={async () => raw} downloadArchive={download} />);
    fireEvent.click(screen.getByRole("button", { name: /respaldo del centro anterior/i }));
    await waitFor(() => expect(download).toHaveBeenCalledWith(raw));
  });
  it("reports missing and failed archive reads", async () => {
    const read = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("Storage unavailable"));
    render(<MapSelector readArchive={read} />);
    const button = screen.getByRole("button", { name: /respaldo del centro anterior/i });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("No hay"));
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Storage unavailable"));
  });
});
