import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Consultation from "@/pages/Consultation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TOKEN_STORAGE_KEY } from "@/lib/api";

describe("Consultation IA page (NLP + XAI + RAG)", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("extracts symptoms from free text and displays XAI & RAG results on predict", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "valid-jwt");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/api/symptoms")) {
          return new Response(
            JSON.stringify([
              { key: "itching", label: "Itching", category: "Peau" },
              { key: "skin_rash", label: "Skin Rash", category: "Peau" },
            ]),
            { status: 200 }
          );
        }
        if (url.endsWith("/api/model/info")) {
          return new Response(JSON.stringify({ ml_ready: true, model_version: "RF-v2.0", symptom_count: 132, disease_count: 41 }), { status: 200 });
        }
        if (url.endsWith("/api/patients") || url.endsWith("/api/consultations")) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.endsWith("/api/ai/extract-symptoms")) {
          return new Response(
            JSON.stringify({ detected_symptoms: ["itching", "skin_rash"], symptom_count: 2, raw_text: "prurit", method: "vocabulary+regex" }),
            { status: 200 }
          );
        }
        if (url.endsWith("/api/predict")) {
          return new Response(
            JSON.stringify({
              predictions: [{ disease: "Fungal infection", confidence: 92.5, rank: 1 }],
              model_version: "RF-v2.0",
              active_symptoms: 2,
              explanations: [
                { symptom: "itching", label: "Itching", delta_confidence: 55.0, global_importance: 3.4, impact: "favorable" },
              ],
              rag_context: {
                disease: "Fungal infection",
                score: 1.0,
                specialty: "Dermatologie",
                summary: "Mycose superficielle.",
                recommended_exams: ["Prélèvement mycologique"],
                red_flags: ["Surinfection bactérienne"],
              },
              disclaimer: "Outil d'aide à la décision.",
            }),
            { status: 200 }
          );
        }
        return new Response("{}", { status: 404 });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SidebarProvider>
          <Consultation />
        </SidebarProvider>
      </MemoryRouter>
    );

    const nlpInput = await screen.findByPlaceholderText(/patient fébrile avec toux sèche/i);
    await user.type(nlpInput, "prurit et eruption cutanee");
    await user.click(screen.getByRole("button", { name: /Extraire NLP/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Analyser \(2 symptômes\)/i })).toBeEnabled();
    });

    await user.click(screen.getByRole("button", { name: /Analyser \(2 symptômes\)/i }));

    await waitFor(() => {
      expect(screen.getByText("Fungal infection")).toBeInTheDocument();
      expect(screen.getByText(/Explicabilité XAI/i)).toBeInTheDocument();
      expect(screen.getByText(/Prélèvement mycologique/i)).toBeInTheDocument();
    });
  });
});
