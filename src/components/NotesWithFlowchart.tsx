import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Download, FileText, GitBranch, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import mermaid from "mermaid";
import { GoogleGenAI } from "@google/genai";

interface NotesWithFlowchartProps {
  content: string;
  title?: string;
}

const NotesWithFlowchart = ({ content, title = "Study Notes" }: NotesWithFlowchartProps) => {
  const [flowchartCode, setFlowchartCode] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const notesRef = useRef<HTMLDivElement>(null);
  const flowchartRef = useRef<HTMLDivElement>(null);

  // Initialize Mermaid
  useEffect(() => {
    mermaid.initialize({
      startOnLoad: true,
      theme: "default",
      securityLevel: "loose",
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        curve: "basis",
      },
    });
  }, []);

  // Generate flowchart using AI with new Interactions API
  const generateFlowchart = async () => {
    setIsGenerating(true);
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      
      if (!apiKey) {
        toast({
          title: "API Key Missing",
          description: "Please add VITE_GEMINI_API_KEY to your .env file",
          variant: "destructive",
        });
        return;
      }

      // Initialize Google GenAI client with new Interactions API
      const ai = new GoogleGenAI({ apiKey });

      const prompt = `Generate a Mermaid flowchart diagram for the following content. Create a clear, hierarchical flowchart that shows the main concepts and their relationships. Use 'flowchart TD' format.

Content:
${content}

Return ONLY the Mermaid code without markdown code blocks or any other text. Start directly with 'flowchart TD'.`;

      let mermaidCode = "";
      let retries = 3;
      
      // Retry logic with exponential backoff
      for (let attempt = 0; attempt < retries; attempt++) {
        try {
          const interaction = await ai.interactions.create({
            model: "gemini-4-hydrogen",
            input: prompt,
          });

          if (interaction.output_text) {
            mermaidCode = interaction.output_text
              .replace(/```mermaid/g, "")
              .replace(/```/g, "")
              .trim();
            break; // Success - exit retry loop
          }
        } catch (error: any) {
          console.warn(`Attempt ${attempt + 1}/${retries} failed:`, error.message);
          
          if (attempt < retries - 1) {
            const waitTime = Math.min(2000 * Math.pow(2, attempt), 10000);
            console.log(`Retrying in ${waitTime}ms...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          } else {
            throw error;
          }
        }
      }

      if (!mermaidCode) {
        throw new Error("Failed to generate flowchart after multiple attempts");
      }

      setFlowchartCode(mermaidCode);

      // Render the flowchart
      setTimeout(async () => {
        if (flowchartRef.current && mermaidCode) {
          try {
            const { svg } = await mermaid.render("flowchart-svg", mermaidCode);
            flowchartRef.current.innerHTML = svg;
          } catch (error) {
            console.error("Mermaid rendering error:", error);
            toast({
              title: "Rendering Error",
              description: "Could not render the flowchart. Try again.",
              variant: "destructive",
            });
          }
        }
      }, 100);

      toast({
        title: "Flowchart Generated! ✨",
        description: "Your flowchart is ready",
      });
    } catch (error: any) {
      console.error("Error generating flowchart:", error);
      
      let errorMessage = "Could not generate flowchart. Please try again.";
      if (error.message?.includes("temporarily unavailable") || error.message?.includes("503")) {
        errorMessage = "Service temporarily busy. Please wait a few minutes and try again.";
      } else if (error.message?.includes("high demand") || error.message?.includes("overloaded")) {
        errorMessage = "High API demand detected. Please try again in 2-3 minutes.";
      } else if (error.message?.includes("API key")) {
        errorMessage = "API key issue. Please check your .env file.";
      }
      
      toast({
        title: "Generation Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // Download PDF with handwritten notes and flowchart
  const downloadPDF = async () => {
    setIsDownloading(true);
    
    try {
      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const contentWidth = pageWidth - 2 * margin;

      // Add title
      pdf.setFontSize(20);
      pdf.setTextColor(220, 38, 38); // Red color for title
      pdf.text(title, pageWidth / 2, 20, { align: "center" });

      // Convert notes to canvas (preserves handwritten font!)
      if (notesRef.current) {
        const notesCanvas = await html2canvas(notesRef.current, {
          backgroundColor: "#fef3c7",
          scale: 2,
          useCORS: true,
          logging: false,
        });

        const notesImgData = notesCanvas.toDataURL("image/png");
        const notesImgWidth = contentWidth;
        const notesImgHeight = (notesCanvas.height * notesImgWidth) / notesCanvas.width;

        // Add notes to PDF
        let yPosition = 30;
        let remainingHeight = notesImgHeight;
        let sourceY = 0;

        while (remainingHeight > 0) {
          const availableHeight = pageHeight - yPosition - margin;
          const heightToAdd = Math.min(remainingHeight, availableHeight);

          pdf.addImage(
            notesImgData,
            "PNG",
            margin,
            yPosition,
            notesImgWidth,
            heightToAdd,
            undefined,
            "FAST",
            0,
            sourceY
          );

          remainingHeight -= heightToAdd;
          sourceY += heightToAdd;

          if (remainingHeight > 0) {
            pdf.addPage();
            yPosition = margin;
          }
        }
      }

      // Add flowchart to new page
      if (flowchartRef.current && flowchartCode) {
        pdf.addPage();
        
        // Add flowchart title
        pdf.setFontSize(18);
        pdf.setTextColor(37, 99, 235); // Blue color
        pdf.text("Flowchart Diagram", pageWidth / 2, 20, { align: "center" });

        const flowchartCanvas = await html2canvas(flowchartRef.current, {
          backgroundColor: "#ffffff",
          scale: 2,
          useCORS: true,
          logging: false,
        });

        const flowchartImgData = flowchartCanvas.toDataURL("image/png");
        const flowchartImgWidth = contentWidth;
        const flowchartImgHeight = (flowchartCanvas.height * flowchartImgWidth) / flowchartCanvas.width;

        pdf.addImage(
          flowchartImgData,
          "PNG",
          margin,
          30,
          flowchartImgWidth,
          Math.min(flowchartImgHeight, pageHeight - 40)
        );
      }

      // Save PDF
      const fileName = `${title.replace(/\s+/g, "_")}_${Date.now()}.pdf`;
      pdf.save(fileName);

      toast({
        title: "PDF Downloaded! 🎉",
        description: "Your notes with flowchart have been saved",
      });
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast({
        title: "Download Failed",
        description: "Could not generate PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="container mx-auto py-6 px-4 max-w-6xl">
      <Card className="p-6 shadow-lg">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-purple-700">{title}</h1>
          <div className="flex gap-3">
            {!flowchartCode && (
              <Button
                onClick={generateFlowchart}
                disabled={isGenerating}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <GitBranch className="mr-2 h-4 w-4" />
                    Generate Flowchart
                  </>
                )}
              </Button>
            )}
            <Button
              onClick={downloadPDF}
              disabled={isDownloading}
              className="bg-green-600 hover:bg-green-700"
            >
              {isDownloading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Download PDF
                </>
              )}
            </Button>
          </div>
        </div>

        <Tabs defaultValue="notes" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="notes" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Handwritten Notes
            </TabsTrigger>
            <TabsTrigger value="flowchart" className="flex items-center gap-2">
              <GitBranch className="h-4 w-4" />
              Flowchart
            </TabsTrigger>
          </TabsList>

          <TabsContent value="notes">
            <div
              ref={notesRef}
              className="notes-container"
              style={{
                background: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)",
                border: "3px solid #fbbf24",
                borderRadius: "15px",
                padding: "40px",
                fontFamily: "'Caveat', 'Patrick Hand', 'Indie Flower', cursive",
                fontSize: "1.8rem",
                lineHeight: "2.2",
                color: "#374151",
                minHeight: "400px",
                boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
              }}
            >
              <div
                dangerouslySetInnerHTML={{
                  __html: content
                    .replace(/\n\n/g, "</p><p>")
                    .replace(/\n/g, "<br/>")
                    .replace(/^/, "<p>")
                    .replace(/$/, "</p>")
                    .replace(/#{1,3}\s+(.+)/g, (match, text) => {
                      const level = match.split(" ")[0].length;
                      const color = level === 1 ? "#dc2626" : level === 2 ? "#2563eb" : "#059669";
                      const size = level === 1 ? "2.4rem" : level === 2 ? "2rem" : "1.9rem";
                      return `<h${level} style="color: ${color}; font-size: ${size}; font-weight: 700; margin: 20px 0 10px 0;">${text}</h${level}>`;
                    }),
                }}
              />
            </div>
          </TabsContent>

          <TabsContent value="flowchart">
            <div className="bg-white p-6 rounded-lg border-2 border-gray-200 min-h-[400px] flex items-center justify-center">
              {!flowchartCode ? (
                <div className="text-center">
                  <GitBranch className="h-16 w-16 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-600 text-lg mb-4">
                    No flowchart generated yet
                  </p>
                  <Button
                    onClick={generateFlowchart}
                    disabled={isGenerating}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <GitBranch className="mr-2 h-4 w-4" />
                        Generate Flowchart
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <div
                  ref={flowchartRef}
                  className="w-full overflow-x-auto"
                  style={{ minHeight: "400px" }}
                />
              )}
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
};

export default NotesWithFlowchart;
