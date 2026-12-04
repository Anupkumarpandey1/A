import type jsPDF from "jspdf";

/**
 * Handwritten font (Caveat, SIL Open Font License) used in PDFs and flowcharts.
 * The TTF files live in /public/fonts so they can be embedded into PDFs and
 * into flowchart images (an SVG drawn as an <img> cannot use page web fonts).
 */
export const HANDWRITTEN_FONT = "Caveat";
export const HANDWRITTEN_FONT_STACK = "Caveat, 'Patrick Hand', 'Indie Flower', cursive";

const FONT_FILES = {
  normal: "/fonts/caveat-400.ttf",
  bold: "/fonts/caveat-700.ttf",
} as const;

type Weight = keyof typeof FONT_FILES;

const cache: Partial<Record<Weight, Promise<string>>> = {};

const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

/** Base64 of a Caveat TTF file (cached). */
export const loadHandwrittenFontBase64 = (weight: Weight = "normal"): Promise<string> => {
  if (!cache[weight]) {
    cache[weight] = (async () => {
      const res = await fetch(FONT_FILES[weight]);
      const type = res.headers.get("content-type") || "";
      if (!res.ok || type.includes("text/html")) {
        throw new Error(`Could not load handwritten font (${res.status})`);
      }
      return arrayBufferToBase64(await res.arrayBuffer());
    })();
    cache[weight]!.catch(() => { delete cache[weight]; });
  }
  return cache[weight]!;
};

/**
 * Register Caveat with a jsPDF document. Returns the font family to use:
 * "Caveat" on success, or "helvetica" if the font could not be loaded.
 */
export const registerHandwrittenFont = async (pdf: jsPDF): Promise<string> => {
  try {
    const [normal, bold] = await Promise.all([
      loadHandwrittenFontBase64("normal"),
      loadHandwrittenFontBase64("bold"),
    ]);
    pdf.addFileToVFS("caveat-400.ttf", normal);
    pdf.addFont("caveat-400.ttf", HANDWRITTEN_FONT, "normal");
    pdf.addFileToVFS("caveat-700.ttf", bold);
    pdf.addFont("caveat-700.ttf", HANDWRITTEN_FONT, "bold");
    return HANDWRITTEN_FONT;
  } catch (err) {
    console.warn("Handwritten font unavailable, using Helvetica:", err);
    return "helvetica";
  }
};

/** @font-face CSS with the font inlined, for embedding inside standalone SVGs. */
export const getHandwrittenFontFaceCss = async (): Promise<string> => {
  try {
    const [normal, bold] = await Promise.all([
      loadHandwrittenFontBase64("normal"),
      loadHandwrittenFontBase64("bold"),
    ]);
    return `
      @font-face { font-family: 'Caveat'; font-weight: 400; src: url(data:font/ttf;base64,${normal}) format('truetype'); }
      @font-face { font-family: 'Caveat'; font-weight: 700; src: url(data:font/ttf;base64,${bold}) format('truetype'); }
    `;
  } catch {
    return "";
  }
};

/** Make sure the page has Caveat loaded so Mermaid measures labels with it. */
export const ensureHandwrittenFontLoaded = async (): Promise<void> => {
  try {
    if (document.fonts?.load) {
      await Promise.all([
        document.fonts.load(`400 16px ${HANDWRITTEN_FONT}`),
        document.fonts.load(`700 16px ${HANDWRITTEN_FONT}`),
      ]);
    }
  } catch {
    /* fall back to whatever font is available */
  }
};
