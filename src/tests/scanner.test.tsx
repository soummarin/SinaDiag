import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import Scanner from "@/pages/Scanner";

describe("Scanner page", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("displays explicit unavailable model badge and clinical disclaimer when vision weights are absent", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ml_ready: true,
          model_version: "RF-v2.0",
          symptom_count: 132,
          disease_count: 41,
          vision_model_ready: false,
          vision_classes: [],
          vision_supported_modalities: ["Radiographie thoracique"],
          vision_supported_formats: ["JPG", "PNG", "WebP"],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <SidebarProvider>
          <Scanner />
        </SidebarProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Modèle Vision Non Déployé/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Avertissement Clinique/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Lancer la validation/i })).toBeDisabled();
  });
});
