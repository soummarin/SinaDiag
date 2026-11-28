import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Assistant from "@/pages/Assistant";
import { AuthProvider } from "@/context/AuthContext";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TOKEN_STORAGE_KEY } from "@/lib/api";

describe("Assistant IA page", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("extracts symptoms via NLP, displays 0-100 confidence accurately, and shows XAI & RAG", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "valid-jwt");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/ai/status")) {
        return new Response(
          JSON.stringify({
            ollama_available: false,
            ollama_model: "mistral",
            gemini_available: false,
            spacy_available: true,
            rag_available: true,
            xai_available: true,
            rf_model_available: true,
            active_provider: "RAG Clinique + XAI + RF",
            symptom_vocab_size: 160,
            feature_count: 132,
            kb_diseases: 41,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/ai/extract-symptoms")) {
        return new Response(
          JSON.stringify({
            detected_symptoms: ["high_fever", "cough"],
            symptom_count: 2,
            raw_text: "fièvre et toux",
            method: "vocabulary+regex+spacy_lemma",
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/predict")) {
        return new Response(
          JSON.stringify({
            predictions: [
              { disease: "Pneumonia", confidence: 85.4, rank: 1 },
              { disease: "Bronchial Asthma", confidence: 8.2, rank: 2 },
            ],
            model_version: "RF-v2.0",
            active_symptoms: 2,
            explanations: [
              { symptom: "cough", label: "Cough", delta_confidence: 42.5, global_importance: 3.1, impact: "favorable" },
              { symptom: "high_fever", label: "High Fever", delta_confidence: 28.0, global_importance: 2.4, impact: "favorable" },
            ],
            rag_context: {
              disease: "Pneumonia",
              score: 1.0,
              specialty: "Pneumologie / Urgences",
              summary: "Infection aiguë du parenchyme pulmonaire.",
              recommended_exams: ["Radiographie thoracique (F/P)", "CRP"],
              red_flags: ["SpO2 < 92%, FR > 30/min"],
            },
            disclaimer: "Outil d'aide à la décision.",
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/ai/chat")) {
        return new Response(
          JSON.stringify({
            reply: "Référence clinique RAG — Pneumonia.",
            provider: "rag_clinical_kb",
            rag_references: [],
            disclaimer: "Aide à la décision",
          }),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <SidebarProvider>
            <Assistant />
          </SidebarProvider>
        </MemoryRouter>
      </AuthProvider>
    );

    const input = screen.getByPlaceholderText(/Décrivez les symptômes du patient/i);
    await user.type(input, "Patient avec fièvre et toux persistante");
    await user.click(screen.getByRole("button", { name: /Envoyer/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/85\.4%/).length).toBeGreaterThanOrEqual(2);
    });
    expect(screen.queryByText(/8540/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Explicabilité XAI/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Radiographie thoracique/i)).toBeInTheDocument();
  });
});
