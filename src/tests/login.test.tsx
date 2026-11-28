import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Login from "@/pages/Login";
import { AuthProvider } from "@/context/AuthContext";
import { TOKEN_STORAGE_KEY } from "@/lib/api";

describe("Login page", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("handles 2FA challenge without persisting a session before verification", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/auth/login")) {
        return new Response(
          JSON.stringify({ requires_2fa: true, email: "doc@univ.ma", message: "2FA sent" }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/auth/verify-2fa")) {
        return new Response(
          JSON.stringify({
            token: "verified-jwt",
            user: {
              id: "U002",
              firstName: "Karim",
              lastName: "Amrani",
              email: "doc@univ.ma",
              role: "Médecin",
              two_fa_enabled: true,
            },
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
          <Login />
        </MemoryRouter>
      </AuthProvider>
    );

    // Use placeholder selectors to avoid ambiguity with "Mot de passe oublié ?" link
    await user.type(screen.getByPlaceholderText(/exemple@hopital/i), "doc@univ.ma");
    await user.type(screen.getByPlaceholderText(/••••••••/), "Password123!");
    await user.click(screen.getByRole("button", { name: /Se connecter/i }));

    await waitFor(() => {
      expect(screen.getByText(/Vérification 2FA/i)).toBeInTheDocument();
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();

    await user.type(screen.getByLabelText(/Code de vérification/i), "123456");
    await user.click(screen.getByRole("button", { name: /Valider la connexion/i }));

    await waitFor(() => {
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe("verified-jwt");
    });
  });
});
