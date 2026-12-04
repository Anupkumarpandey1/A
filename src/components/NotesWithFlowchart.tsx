import { useState, useRef, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Download, FileText, GitBranch, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import MermaidRenderer from "@/components/MermaidRenderer";
import { generateFlowchart as generateFlowchartData } from "@/services/flowchartService";
import { renderMermaidPng } from "@/lib/mermaidUtils";
import { ensureHandwrittenFontLoaded, registerHandwrittenFont } from "@/lib/handwrittenFont";

interface NotesWithFlowchartProps {
  content: string;
  title?: string;
}

const NotesWithFlowchart = ({ content, title = "Study Notes" }: NotesWithFlowchartProps) => {
  const [flowchartCode, setFlowchartCode] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const notesRef = useRef<HTMLDivElement>(null);
  // Generate flowchart using AI with centralized API service
  const generateFlowchart = async () => {
    setIsGenerating(true);
    try {
      const flowchart = await generateFlowchartData(content);
      setFlowchartCode(flowchart.mermaidCode);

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
      } else if (error.message) {
        errorMessage = error.message;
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

      // Handwritten font for headings; make sure the page font is ready for the notes screenshot
      const font = await registerHandwrittenFont(pdf);
      const headingScale = font === "helvetica" ? 1 : 1.4;
      await ensureHandwrittenFontLoaded();

      // Add title
      pdf.setFont(font, "bold");
      pdf.setFontSize(20 * headingScale);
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

        // Slice the notes canvas into page-sized pieces
        const mmPerPx = contentWidth / notesCanvas.width;
        let yPosition = 30;
        let sourceYPx = 0;

        while (sourceYPx < notesCanvas.height) {
          const availableMm = pageHeight - yPosition - margin;
          const slicePx = Math.min(notesCanvas.height - sourceYPx, Math.floor(availableMm / mmPerPx));

          const slice = document.createElement("canvas");
          slice.width = notesCanvas.width;
          slice.height = slicePx;
          slice.getContext("2d")?.drawImage(
            notesCanvas,
            0, sourceYPx, notesCanvas.width, slicePx,
            0, 0, notesCanvas.width, slicePx
          );

          pdf.addImage(slice.toDataURL("image/png"), "PNG", margin, yPosition, contentWidth, slicePx * mmPerPx);
          sourceYPx += slicePx;

          if (sourceYPx < notesCanvas.height) {
            pdf.addPage();
            yPosition = margin;
          }
        }
      }

      // Add flowchart on a new page (rendered off-screen, so it works whichever tab is open)
      if (flowchartCode) {
        pdf.addPage();

        pdf.setFont(font, "bold");
        pdf.setFontSize(18 * headingScale);
        pdf.setTextColor(37, 99, 235); // Blue color
        pdf.text("Flowchart Diagram", pageWidth / 2, 20, { align: "center" });

        const png = await renderMermaidPng(flowchartCode);
        let imgWidth = contentWidth;
        let imgHeight = (png.height / png.width) * imgWidth;
        const maxHeight = pageHeight - 40;
        if (imgHeight > maxHeight) {
          imgHeight = maxHeight;
          imgWidth = (png.width / png.height) * imgHeight;
        }
        pdf.addImage(png.dataUrl, "PNG", margin + (contentWidth - imgWidth) / 2, 30, imgWidth, imgHeight);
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

  const notesStyle: CSSProperties = {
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
  };

  const notesHtml = content
    .replace(/\n\n/g, "</p><p>")
    .replace(/\n/g, "<br/>")
    .replace(/^/, "<p>")
    .replace(/$/, "</p>")
    .replace(/#{1,3}\s+(.+)/g, (match, text) => {
      const level = match.split(" ")[0].length;
      const color = level === 1 ? "#dc2626" : level === 2 ? "#2563eb" : "#059669";
      const size = level === 1 ? "2.4rem" : level === 2 ? "2rem" : "1.9rem";
      return `<h${level} style="color: ${color}; font-size: ${size}; font-weight: 700; margin: 20px 0 10px 0;">${text}</h${level}>`;
    });

  return (
    <div className="container mx-auto py-6 px-4 max-w-6xl">
      <Card className="p-6 shadow-lg">
        {/* Off-screen copy of the notes used for the PDF, so it works whichever tab is open */}
        <div aria-hidden="true" style={{ position: "fixed", left: "-10000px", top: 0, width: "900px", pointerEvents: "none" }}>
          <div ref={notesRef} className="notes-container" style={{ ...notesStyle, boxShadow: "none" }}>
            <div dangerouslySetInnerHTML={{ __html: notesHtml }} />
          </div>
        </div>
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
            <div className="notes-container" style={notesStyle}>
              <div dangerouslySetInnerHTML={{ __html: notesHtml }} />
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
                <div className="w-full overflow-x-auto" style={{ minHeight: "400px" }}>
                  <MermaidRenderer chart={flowchartCode} title={`${title} Flowchart`} />
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
};

export default NotesWithFlowchart;
