import { describe, it, expect, vi, afterEach } from "vitest";
import { apiFetch, ApiError, escapeCsvCell, getAssetUrl, TOKEN_STORAGE_KEY, UNAUTHORIZED_EVENT } from "@/lib/api";

describe("api utilities", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("injects Bearer token and returns parsed JSON", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "jwt-abc");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const data = await apiFetch<{ status: string }>("/api/patients");
    expect(data.status).toBe("ok");
    const [, init] = fetchMock.mock.calls[0];
    const headers = new Headers((init as RequestInit).headers);
    expect(headers.get("Authorization")).toBe("Bearer jwt-abc");
  });

  it("dispatches unauthorized event on 401 unless skipped", async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ detail: "Session expirée" }), { status: 401 })
    );
    vi.stubGlobal("fetch", fetchMock);

    let fired = 0;
    const listener = () => {
      fired += 1;
    };
    window.addEventListener(UNAUTHORIZED_EVENT, listener);

    await expect(apiFetch("/api/auth/me")).rejects.toBeInstanceOf(ApiError);
    expect(fired).toBe(1);

    await expect(apiFetch("/api/auth/me", { skipAuthRedirect: true })).rejects.toBeInstanceOf(ApiError);
    expect(fired).toBe(1);
    window.removeEventListener(UNAUTHORIZED_EVENT, listener);
  });

  it("escapes CSV cells against formula injection", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell('Value, "quoted"')).toBe('"Value, ""quoted"""');
  });

  it("normalizes asset paths cleanly", () => {
    expect(getAssetUrl(null)).toBeUndefined();
    expect(getAssetUrl("data:image/png;base64,AAA")).toBe("data:image/png;base64,AAA");
    expect(getAssetUrl("/avatars/U001.png")).toMatch(/\/avatars\/U001\.png$/);
  });
});
