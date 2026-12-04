
import React from 'react';
import { Button } from "@/components/ui/button";
import { FileDown, FileImage, Code } from "lucide-react";
import { saveAs } from 'file-saver';
import { FlowchartData } from '@/types/quizTypes';
import { useToast } from "@/components/ui/use-toast";
import { renderMermaidPng, renderStandaloneSvg } from "@/lib/mermaidUtils";

interface FlowchartDownloadProps {
  flowchart: FlowchartData | null;
  flowchartRef: React.RefObject<HTMLDivElement>;
  title?: string;
}

const FlowchartDownload: React.FC<FlowchartDownloadProps> = ({ 
  flowchart, 
  flowchartRef, 
  title = "Flowchart" 
}) => {
  const { toast } = useToast();

  const fileBase = () =>
    (title || flowchart?.title || "flowchart").replace(/[^a-zA-Z0-9]/g, "_");

  const notifyFailure = (error: unknown) => {
    console.error("Flowchart download failed:", error);
    toast({
      title: "Download Failed",
      description: "Could not render the flowchart for download.",
      variant: "destructive",
    });
  };

  // Rendered from the Mermaid source (not the on-screen SVG), with the
  // handwritten font embedded, so the file looks right anywhere.
  const downloadAsSVG = async () => {
    if (!flowchart) return notifyFailure("No flowchart");
    try {
      const { svg } = await renderStandaloneSvg(flowchart.mermaidCode);
      saveAs(new Blob([svg], { type: "image/svg+xml" }), `${fileBase()}.svg`);
      toast({
        title: "Flowchart Downloaded",
        description: "Your flowchart has been downloaded as SVG.",
      });
    } catch (error) {
      notifyFailure(error);
    }
  };

  const downloadAsPNG = async () => {
    if (!flowchart) return notifyFailure("No flowchart");
    try {
      const png = await renderMermaidPng(flowchart.mermaidCode);
      const blob = await (await fetch(png.dataUrl)).blob();
      saveAs(blob, `${fileBase()}.png`);
      toast({
        title: "Flowchart Downloaded",
        description: "Your flowchart has been downloaded as PNG.",
      });
    } catch (error) {
      notifyFailure(error);
    }
  };

  const downloadSourceCode = () => {
    if (!flowchart) {
      toast({
        title: "Download Failed",
        description: "No flowchart data available.",
        variant: "destructive",
      });
      return;
    }
    
    const mermaidCode = flowchart.mermaidCode;
    const blob = new Blob([mermaidCode], { type: "text/plain;charset=utf-8" });
    
    saveAs(blob, `${(title || flowchart.title || "flowchart").replace(/[^a-zA-Z0-9]/g, "_")}_source.txt`);
    
    toast({
      title: "Source Code Downloaded",
      description: "The Mermaid.js source code for your flowchart has been downloaded.",
    });
  };

  if (!flowchart) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <Button 
        variant="outline" 
        size="sm" 
        onClick={downloadAsSVG}
        className="flex items-center gap-2"
      >
        <FileDown className="h-3.5 w-3.5" />
        <span>SVG</span>
      </Button>
      
      <Button 
        variant="outline" 
        size="sm" 
        onClick={downloadAsPNG}
        className="flex items-center gap-2"
      >
        <FileImage className="h-3.5 w-3.5" />
        <span>PNG</span>
      </Button>
      
      <Button 
        variant="outline" 
        size="sm" 
        onClick={downloadSourceCode}
        className="flex items-center gap-2"
      >
        <Code className="h-3.5 w-3.5" />
        <span>Source</span>
      </Button>
    </div>
  );
};

export default FlowchartDownload;
