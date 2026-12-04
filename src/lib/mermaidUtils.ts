import mermaid from "mermaid";
import {
  HANDWRITTEN_FONT_STACK,
  ensureHandwrittenFontLoaded,
  getHandwrittenFontFaceCss,
} from "./handwrittenFont";

/** Shared Mermaid theme: handwritten labels, soft notebook colours. */
export const handwrittenThemeVariables = {
  fontFamily: HANDWRITTEN_FONT_STACK,
  fontSize: "20px",
  primaryColor: "#fef3c7",
  primaryTextColor: "#1f2937",
  primaryBorderColor: "#f59e0b",
  lineColor: "#2563eb",
  secondaryColor: "#dbeafe",
  tertiaryColor: "#ffffff",
  edgeLabelBackground: "#ffffff",
};

export interface FlowNode {
  id: string;
  label: string;
}

export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

// Make text safe to place inside a quoted Mermaid label.
const cleanLabel = (text: unknown, max = 60): string => {
  let s = String(text ?? "")
    .replace(/["`]/g, "'")
    .replace(/[\r\n]+/g, " ")
    .replace(/[<>{}[\]|#;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > max) s = s.slice(0, max - 1).trimEnd() + "…";
  return s || "…";
};

const cleanId = (id: unknown, index: number) =>
  String(id ?? "").replace(/[^A-Za-z0-9_]/g, "") || `n${index}`;

/** Build valid Mermaid flowchart code from a list of nodes and edges. */
export const buildMermaidFromGraph = (nodes: FlowNode[], edges: FlowEdge[]): string => {
  const idMap = new Map<string, string>();
  const lines = ["flowchart TD"];

  nodes.forEach((node, i) => {
    const safeId = `n${i}_${cleanId(node.id, i)}`;
    idMap.set(String(node.id), safeId);
    lines.push(`    ${safeId}["${cleanLabel(node.label)}"]`);
  });

  edges.forEach(edge => {
    const from = idMap.get(String(edge.from));
    const to = idMap.get(String(edge.to));
    if (!from || !to || from === to) return;
    const label = edge.label ? cleanLabel(edge.label, 30) : "";
    lines.push(label ? `    ${from} -->|"${label}"| ${to}` : `    ${from} --> ${to}`);
  });

  return lines.join("\n");
};

/**
 * Light clean-up for Mermaid code coming from older saved data or raw model
 * output: strips code fences and makes sure a diagram header is present.
 * Unquoted [labels] get quoted so parentheses etc. inside them don't break parsing.
 */
export const normalizeMermaid = (code: string): string => {
  let c = (code || "")
    .replace(/```(?:mermaid)?/gi, "")
    .replace(/\\n/g, "\n")
    .trim();

  if (!/^(graph|flowchart)\s+(TD|TB|BT|LR|RL)\b/i.test(c)) {
    c = `flowchart TD\n${c}`;
  }

  // ID[label] -> ID["label"] when label isn't already quoted
  c = c.replace(/(\b[A-Za-z0-9_]+)\[(?!["[(/\\])([^\]\n]*)\]/g, (_m, id, label) =>
    `${id}["${String(label).replace(/"/g, "'")}"]`
  );

  return c;
};

let renderCounter = 0;

/** Render Mermaid code to an SVG string (no HTML labels, so it can be rasterised). */
export const renderMermaidSvg = async (code: string): Promise<string> => {
  await ensureHandwrittenFontLoaded();
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    securityLevel: "loose",
    htmlLabels: false,
    fontFamily: HANDWRITTEN_FONT_STACK,
    themeVariables: handwrittenThemeVariables,
    flowchart: { useMaxWidth: false, htmlLabels: false, curve: "basis" },
  });
  const id = `mermaid-export-${Date.now()}-${renderCounter++}`;
  const { svg } = await mermaid.render(id, normalizeMermaid(code));
  return svg;
};

/**
 * Render Mermaid code to a self-contained SVG string (explicit size, handwritten
 * font inlined), suitable for saving as a file or drawing onto a canvas.
 */
export const renderStandaloneSvg = async (
  code: string
): Promise<{ svg: string; width: number; height: number }> => {
  const svgString = await renderMermaidSvg(code);
  const doc = new DOMParser().parseFromString(svgString, "image/svg+xml");
  const svg = doc.documentElement;

  // Work out intrinsic size from the viewBox.
  const vb = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
  let width = vb.length === 4 && vb[2] > 0 ? vb[2] : parseFloat(svg.getAttribute("width") || "") || 800;
  let height = vb.length === 4 && vb[3] > 0 ? vb[3] : parseFloat(svg.getAttribute("height") || "") || 600;
  width = Math.ceil(width);
  height = Math.ceil(height);

  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.removeAttribute("style");
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  // Inline the handwritten font: an SVG loaded as an <img> or opened as a file can't see page fonts.
  const fontCss = await getHandwrittenFontFaceCss();
  if (fontCss) {
    const style = doc.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = fontCss;
    svg.insertBefore(style, svg.firstChild);
  }
  // Solid background behind edge labels so the arrow line doesn't run through the text.
  const labelStyle = doc.createElementNS("http://www.w3.org/2000/svg", "style");
  labelStyle.textContent = ".edgeLabel rect, .labelBkg { fill: #ffffff !important; opacity: 1 !important; }";
  svg.appendChild(labelStyle);

  return { svg: new XMLSerializer().serializeToString(svg), width, height };
};

/** Render Mermaid code to a PNG data URL with its pixel size. */
export const renderMermaidPng = async (
  code: string,
  scale = 2
): Promise<{ dataUrl: string; width: number; height: number }> => {
  const { svg: serialized, width, height } = await renderStandaloneSvg(code);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load flowchart image"));
    image.src = url;
  });

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return { dataUrl: canvas.toDataURL("image/png"), width, height };
};
