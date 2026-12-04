import { callGeminiAPI, safeParseJSON } from "./api";
import { buildMermaidFromGraph, FlowEdge, FlowNode } from "@/lib/mermaidUtils";

export interface FlowchartData {
  id: string;
  title: string;
  mermaidCode: string;
  content: string;
  createdAt: Date;
}

interface FlowchartGraph {
  title?: string;
  nodes?: FlowNode[];
  edges?: FlowEdge[];
}

// Generate a flowchart. The model returns a node/edge graph as JSON and we build
// the Mermaid code ourselves, so the diagram syntax is always valid.
export const generateFlowchart = async (text: string): Promise<FlowchartData> => {
  const prompt = `Turn the following content into a hierarchical concept flowchart.

Return ONLY a JSON object with this shape:
{
  "title": "short title, max 5 words",
  "nodes": [ { "id": "n1", "label": "Main topic" }, { "id": "n2", "label": "Subtopic" } ],
  "edges": [ { "from": "n1", "to": "n2", "label": "optional short relation" } ]
}

Rules:
- 6 to 14 nodes. One root node for the main topic, then subtopics, then key details.
- Labels are short phrases (max 6 words), plain text.
- Every node except the root must be the "to" of at least one edge.
- Edge labels are optional and at most 3 words.

Content:
${text}`;

  const generatedText = await callGeminiAPI(prompt, { json: true });
  const graph = safeParseJSON<FlowchartGraph>(generatedText, {});

  const nodes = Array.isArray(graph.nodes)
    ? graph.nodes.filter(n => n && n.id != null && n.label)
    : [];
  const edges = Array.isArray(graph.edges)
    ? graph.edges.filter(e => e && e.from != null && e.to != null)
    : [];

  if (nodes.length === 0) {
    throw new Error("Gemini did not return a usable flowchart. Please try again.");
  }

  return {
    id: `flowchart-${Date.now()}`,
    title: graph.title?.trim() || "Concept Flowchart",
    mermaidCode: buildMermaidFromGraph(nodes, edges),
    content: text,
    createdAt: new Date(),
  };
};

// Mock database of flowcharts
const flowcharts: FlowchartData[] = [];

// Save a flowchart
export const saveFlowchart = (flowchart: FlowchartData): FlowchartData => {
  flowcharts.push(flowchart);
  return flowchart;
};

// Get all flowcharts
export const getAllFlowcharts = (): FlowchartData[] => {
  return [...flowcharts];
};

// Get a flowchart by ID
export const getFlowchartById = (id: string): FlowchartData | undefined => {
  return flowcharts.find(flowchart => flowchart.id === id);
};
