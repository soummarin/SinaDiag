const RAW_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

export const TOKEN_STORAGE_KEY = "sinadiag_token";
export const USER_STORAGE_KEY = "sinadiag_user";
export const UNAUTHORIZED_EVENT = "sinadiag:unauthorized";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getAssetUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("data:")) return path;
  if (path.startsWith("http://localhost:8000/") || path.startsWith("http://127.0.0.1:8000/")) {
    const idx = path.indexOf("/avatars/");
    if (idx !== -1) {
      return `${API_BASE_URL}${path.slice(idx)}`;
    }
  }
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  token?: string | null;
  skipAuthRedirect?: boolean;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { body, token, headers, skipAuthRedirect = false, ...rest } = options;
  const authToken = token !== undefined ? token : localStorage.getItem(TOKEN_STORAGE_KEY);

  const reqHeaders = new Headers(headers);
  if (authToken) {
    reqHeaders.set("Authorization", `Bearer ${authToken}`);
  }

  let serializedBody: BodyInit | undefined;
  if (body instanceof FormData) {
    serializedBody = body;
  } else if (body !== undefined) {
    reqHeaders.set("Content-Type", "application/json");
    serializedBody = JSON.stringify(body);
  }

  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: reqHeaders,
      body: serializedBody,
    });
  } catch {
    throw new ApiError("Impossible de contacter le serveur backend.", 0);
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    }
    const detail =
      parsed && typeof parsed === "object" && "detail" in parsed
        ? String((parsed as { detail: unknown }).detail)
        : parsed && typeof parsed === "object" && "message" in parsed
          ? String((parsed as { message: unknown }).message)
          : `Erreur HTTP ${response.status}`;
    throw new ApiError(detail, response.status);
  }

  return parsed as T;
}

/** Escape a CSV cell per RFC 4180 and neutralize spreadsheet formula injection (=, +, -, @). */
export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(filename: string, content: string, mimeType = "text/plain;charset=utf-8"): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface PrintableSection {
  heading: string;
  rows: Array<{ label: string; value: string }>;
  items?: string[];
}

/** Build a clean, XSS-safe printable document using DOM textContent nodes (no HTML string interpolation). */
export function printStructuredReport(title: string, subtitle: string, sections: PrintableSection[]): boolean {
  const win = window.open("", "_blank", "width=860,height=720");
  if (!win) {
    return false;
  }
  const doc = win.document;
  doc.title = title;

  const style = doc.createElement("style");
  style.textContent = `
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 32px; color: #0f172a; line-height: 1.5; }
    header { border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 24px; }
    h1 { font-size: 22px; margin: 0 0 4px; color: #0369a1; }
    .sub { color: #475569; font-size: 13px; margin: 0; }
    section { margin-bottom: 20px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; break-inside: avoid; }
    h2 { font-size: 15px; margin: 0 0 10px; color: #0f172a; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px; }
    .grid { display: grid; grid-template-columns: 180px 1fr; gap: 6px 12px; font-size: 14px; }
    .lbl { font-weight: 600; color: #475569; }
    ul { margin: 8px 0 0; padding-left: 20px; font-size: 14px; }
    footer { margin-top: 28px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; }
  `;
  doc.head.appendChild(style);

  const header = doc.createElement("header");
  const h1 = doc.createElement("h1");
  h1.textContent = title;
  const sub = doc.createElement("p");
  sub.className = "sub";
  sub.textContent = subtitle;
  header.appendChild(h1);
  header.appendChild(sub);
  doc.body.appendChild(header);

  for (const sec of sections) {
    const sectionEl = doc.createElement("section");
    const h2 = doc.createElement("h2");
    h2.textContent = sec.heading;
    sectionEl.appendChild(h2);

    if (sec.rows.length > 0) {
      const grid = doc.createElement("div");
      grid.className = "grid";
      for (const r of sec.rows) {
        const lbl = doc.createElement("div");
        lbl.className = "lbl";
        lbl.textContent = r.label;
        const val = doc.createElement("div");
        val.textContent = r.value || "—";
        grid.appendChild(lbl);
        grid.appendChild(val);
      }
      sectionEl.appendChild(grid);
    }

    if (sec.items && sec.items.length > 0) {
      const ul = doc.createElement("ul");
      for (const item of sec.items) {
        const li = doc.createElement("li");
        li.textContent = item;
        ul.appendChild(li);
      }
      sectionEl.appendChild(ul);
    }
    doc.body.appendChild(sectionEl);
  }

  const footer = doc.createElement("footer");
  footer.textContent = `Document généré par SinaDiag le ${new Date().toLocaleString("fr-FR")}`;
  doc.body.appendChild(footer);

  win.focus();
  win.print();
  return true;
}
