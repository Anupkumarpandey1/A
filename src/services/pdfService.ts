// This service handles PDF extraction and processing

import { buildMermaidFromGraph } from "@/lib/mermaidUtils";
import { callGeminiAPI, safeParseJSON } from "./api";

export interface PDFContent {
  text: string;
  title: string;
}

export interface KeywordCorrelation {
  keywords: string[];
  correlations: {
    source: string;
    target: string;
    relationship: string;
  }[];
}

export const extractPDFContent = async (file: File): Promise<PDFContent> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        resolve({
          text: `Content extracted from ${file.name}. In a real implementation, this would contain the actual text content of the PDF document.`,
          title: file.name.split('.')[0] || 'Uploaded Document'
        });
      } catch (error) {
        reject(new Error(`Failed to extract PDF content: ${error}`));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Error reading the PDF file'));
    };
    
    reader.readAsText(file);
  });
};

// Function to handle document files like .docx
export const extractDocContent = async (file: File): Promise<PDFContent> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        resolve({
          text: `Content extracted from ${file.name}. In a real implementation, this would contain the actual text content of the document.`,
          title: file.name.split('.')[0] || 'Uploaded Document'
        });
      } catch (error) {
        reject(new Error(`Failed to extract document content: ${error}`));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Error reading the document file'));
    };
    
    reader.readAsText(file);
  });
};

// Function to handle pdfUrl when it's a string URL
export const extractPDFContentFromUrl = async (pdfUrl: string): Promise<PDFContent> => {
  try {
    return {
      text: `Content extracted from URL: ${pdfUrl}. In a real implementation, this would contain the actual text content of the PDF document.`,
      title: pdfUrl.split('/').pop()?.split('.')[0] || 'Downloaded Document'
    };
  } catch (error) {
    throw new Error(`Failed to extract PDF content from URL: ${error}`);
  }
};

// Extract keywords and correlations from document text
export const extractKeywordsAndCorrelations = async (text: string): Promise<KeywordCorrelation> => {
  try {
    console.log("Sending document text to Gemini API for keyword extraction");
    
    const prompt = `Analyze the following document text and extract:
1. A list of key terms or concepts (maximum 15)
2. A list of relationships between these terms (how they connect or relate to each other)

Format your response as a JSON object with two properties:
- "keywords": an array of strings containing the key terms
- "correlations": an array of objects with properties "source" (a keyword), "target" (another keyword), and "relationship" (a brief description of how they relate)

Document text:
${text}`;

    const generatedText = await callGeminiAPI(prompt, { json: true });
    
    const keywordData = safeParseJSON<KeywordCorrelation>(generatedText, {
      keywords: [],
      correlations: []
    });
    
    return {
      keywords: keywordData.keywords || [],
      correlations: keywordData.correlations || []
    };
  } catch (error) {
    console.error("Error extracting keywords and correlations:", error);
    return {
      keywords: [],
      correlations: []
    };
  }
};

// Generate a Mermaid flowchart from keywords and correlations
export const generateMermaidFromKeywords = async (
  keywordData: KeywordCorrelation
): Promise<string> => {
  try {
    if (!keywordData.keywords || keywordData.keywords.length === 0) {
      return "graph TD\n  A[No keywords found] --> B[Please try with more content]";
    }
    
    const nodes = keywordData.keywords.map((keyword, index) => ({ id: `k${index}`, label: keyword }));
    const idFor = new Map(keywordData.keywords.map((keyword, index) => [keyword, `k${index}`]));
    let edges = (keywordData.correlations || [])
      .filter(c => idFor.has(c.source) && idFor.has(c.target))
      .map(c => ({ from: idFor.get(c.source)!, to: idFor.get(c.target)!, label: c.relationship }));
    if (edges.length === 0) {
      // No correlations: chain adjacent keywords
      edges = nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id, label: "" }));
    }
    const mermaidCode = buildMermaidFromGraph(nodes, edges);
    return mermaidCode;
  } catch (error) {
    console.error("Error generating Mermaid flowchart:", error);
    return "graph TD\n  A[Error] --> B[Failed to generate flowchart]";
  }
};
