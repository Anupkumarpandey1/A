import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Label } from "@/components/ui/label";
import MermaidRenderer from "@/components/MermaidRenderer";
import { 
  BookOpen, 
  GitBranch, 
  Sparkles, 
  Loader2, 
  RotateCw, 
  ArrowRight, 
  FileDown,
  FileText,
  Image,
  Package,
  GraduationCap,
} from "lucide-react";
import { 
  generateFlashcards, 
  generateNotes,
  generateKeyPoints 
} from "@/services/api";
import { generateFlowchart } from "@/services/flowchartService";
import { FlashcardItem, NotesItem, FlowchartData } from "@/types/quizTypes";
import { downloadStudyGuidePdf } from "@/services/studyGuidePdf";
import { renderMermaidPng } from "@/lib/mermaidUtils";
import MediaInput from "@/components/MediaInput";
import { saveAs } from "file-saver";

const LearningHub = () => {
  const [activeTab, setActiveTab] = useState("flashcards");
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [keyPoints, setKeyPoints] = useState<string[]>([]);
  const [flowchart, setFlowchart] = useState<FlowchartData | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [pendingAutoGenerate, setPendingAutoGenerate] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const flowchartRef = useRef<HTMLDivElement>(null);
  const isMobile = window.innerWidth < 768;

  useEffect(() => {
    if (location.state?.text) {
      setText(location.state.text);
      if (location.state.title) {
        setTitle(location.state.title);
      }
      
      if (location.state.autoGenerate) {
        // Wait until `text` state has been updated before generating.
        setPendingAutoGenerate(true);
      }
    }
  }, [location.state]);

  useEffect(() => {
    if (pendingAutoGenerate && text.trim()) {
      setPendingAutoGenerate(false);
      handleGenerateAll();
    }
  }, [pendingAutoGenerate, text]);

  const handleGenerateAll = async () => {
    if (!text.trim()) {
      toast({
        title: "Missing Content",
        description: "Please enter some text to generate learning materials.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    // Run requests one after another (free tier has a low per-minute limit).
    // callGeminiAPI already backs off and retries on rate limits.
    const steps: { name: string; run: () => Promise<unknown> }[] = [
      { name: "Flashcards", run: generateFlashcardsAndKeyPoints },
      { name: "Flowchart", run: generateFlowchartOnly },
      { name: "Notes", run: handleGenerateNotes },
    ];
    const failures: string[] = [];
    let lastErrorMessage = "";

    for (const step of steps) {
      try {
        await step.run();
      } catch (error: any) {
        console.error(`${step.name} error:`, error);
        failures.push(step.name);
        lastErrorMessage = error?.message || "";
      }
    }

    setIsLoading(false);

    const successCount = steps.length - failures.length;
    if (successCount === 0) {
      toast({
        title: "Generation Failed",
        description: lastErrorMessage || "There was a problem generating materials. Please try again.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Generation Complete",
        description: failures.length === 0
          ? "All learning materials generated successfully!"
          : `${successCount}/${steps.length} generated. Failed: ${failures.join(", ")}. ${lastErrorMessage}`,
      });
    }
  };

  // Flashcards + key points (throws on failure)
  const generateFlashcardsAndKeyPoints = async () => {
    const generatedCards = await generateFlashcards(text);
    setFlashcards(generatedCards);
    setCurrentCardIndex(0);
    setIsFlipped(false);

    const points = await generateKeyPoints(text);
    setKeyPoints(points);
    return { flashcards: generatedCards, keyPoints: points };
  };

  // Flowchart only (throws on failure)
  const generateFlowchartOnly = async () => {
    const generatedFlowchart = await generateFlowchart(text);
    setFlowchart(generatedFlowchart);
    return generatedFlowchart;
  };

  const handleGenerateFlashcards = async () => {
    if (!text.trim()) return;
    setIsLoading(true);
    try {
      await generateFlashcardsAndKeyPoints();
      toast({
        title: "Flashcards Created",
        description: "Flashcards generated successfully!",
      });
    } catch (error: any) {
      console.error("Error generating flashcards:", error);
      toast({
        title: "Flashcard Generation Failed",
        description: error?.message || "Could not generate flashcards. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateFlowchart = async () => {
    if (!text.trim()) return;
    setIsLoading(true);
    try {
      await generateFlowchartOnly();
      toast({
        title: "Flowchart Created",
        description: "Your flowchart is ready.",
      });
    } catch (error: any) {
      console.error("Error generating flowchart:", error);
      toast({
        title: "Flowchart Generation Failed",
        description: error?.message || "There was a problem creating the flowchart. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateNotes = async () => {
    if (!text.trim()) return;
    
    try {
      const generatedNotes = await generateNotes(text);
      
      if (generatedNotes) {
        let processedNotes: string[] = [];
        
        if (typeof generatedNotes === 'string') {
          processedNotes = [generatedNotes];
        } else if (Array.isArray(generatedNotes)) {
          if (generatedNotes.length === 0) {
            processedNotes = [];
          } else if (typeof generatedNotes[0] === 'string') {
            processedNotes = generatedNotes as unknown as string[];
          } else if (typeof generatedNotes[0] === 'object' && generatedNotes[0] !== null) {
            // Cast to unknown first, then to NotesItem[]
            const notesItems = generatedNotes as unknown as NotesItem[];
            processedNotes = notesItems.map(note => typeof note.content === 'string' ? note.content : '');
          }
        }
        
        setNotes(processedNotes);
        return processedNotes;
      }
    } catch (error) {
      console.error("Error generating notes:", error);
      throw error;
    }
  };

  const handleTranscriptExtracted = (transcriptData: { text: string; videoId: string; videoTitle: string }) => {
    setText(transcriptData.text);
    setTitle(transcriptData.videoTitle || "YouTube Learning");
  };

  const handleTextUpload = (content: string, fileName: string) => {
    setText(content);
    setTitle(fileName);
  };

  const handleImageUpload = (imageUrl: string, imageName: string) => {
    // In a real implementation, this would use image recognition AI
    // For now, we'll set placeholder text
    setText(`Image uploaded: ${imageName}. This is a placeholder for image content that would be extracted using OCR or image recognition.`);
    setTitle(imageName);
  };

  const handleCardFlip = () => {
    setIsFlipped(!isFlipped);
  };

  const goToNextCard = () => {
    if (currentCardIndex < flashcards.length - 1) {
      setCurrentCardIndex(currentCardIndex + 1);
      setIsFlipped(false);
    }
  };

  const goToPrevCard = () => {
    if (currentCardIndex > 0) {
      setCurrentCardIndex(currentCardIndex - 1);
      setIsFlipped(false);
    }
  };

  const resetCardDeck = () => {
    setCurrentCardIndex(0);
    setIsFlipped(false);
  };

  const downloadFlashcards = () => {
    if (!flashcards.length) return;
    
    const fileTitle = title || "LearnFlow Flashcards";
    
    let htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${fileTitle} - Flashcards</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&display=swap');
        body { 
          font-family: 'Caveat', cursive;
          margin: 40px;
          font-size: 20px;
          line-height: 1.6;
        }
        h1 { color: #3b82f6; margin-bottom: 30px; font-size: 36px; }
        h2 { color: #60a5fa; margin-top: 30px; font-size: 28px; }
        .flashcard { 
          border: 2px solid #93c5fd; 
          padding: 20px; 
          margin-bottom: 20px; 
          border-radius: 10px;
          page-break-inside: avoid;
          background-color: #f0f9ff;
        }
        .question { font-weight: bold; margin-bottom: 10px; color: #1e40af; }
        .answer { margin-top: 10px; }
      </style>
    </head>
    <body>
      <h1>${fileTitle} - Flashcards</h1>
    `;
    
    flashcards.forEach((card, index) => {
      htmlContent += `
      <div class="flashcard">
        <div class="question">Q${index + 1}: ${card.question}</div>
        <div class="answer">A: ${card.answer}</div>
      </div>
      `;
    });
    
    htmlContent += `
    </body>
    </html>
    `;
    
    const blob = new Blob([htmlContent], { type: 'application/vnd.ms-word' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileTitle.replace(/[^a-zA-Z0-9]/g, "_")}_flashcards.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Flashcards Downloaded",
      description: "Your flashcards have been downloaded as a document.",
    });
  };

  const downloadKeyPoints = () => {
    if (!keyPoints.length) return;
    
    const fileTitle = title || "LearnFlow Key Points";
    
    let htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${fileTitle} - Key Points</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&display=swap');
        body { 
          font-family: 'Caveat', cursive;
          margin: 40px;
          font-size: 20px;
          line-height: 1.6;
        }
        h1 { color: #3b82f6; margin-bottom: 30px; font-size: 36px; }
        ul { padding-left: 30px; }
        li { 
          margin-bottom: 15px; 
          color: #1e40af;
          list-style-type: circle;
        }
      </style>
    </head>
    <body>
      <h1>${fileTitle} - Key Points</h1>
      <ul>
    `;
    
    keyPoints.forEach(point => {
      htmlContent += `<li>${point}</li>`;
    });
    
    htmlContent += `
      </ul>
    </body>
    </html>
    `;
    
    const blob = new Blob([htmlContent], { type: 'application/vnd.ms-word' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileTitle.replace(/[^a-zA-Z0-9]/g, "_")}_key_points.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Key Points Downloaded",
      description: "Your key points have been downloaded as a document.",
    });
  };

  const downloadNotes = () => {
    if (!notes.length) return;
    
    const fileTitle = title || "LearnFlow Notes";
    
    let htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${fileTitle} - Notes</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&display=swap');
        body { 
          font-family: 'Caveat', cursive;
          margin: 40px;
          font-size: 20px;
          line-height: 1.6;
        }
        h1 { color: #3b82f6; margin-bottom: 30px; font-size: 36px; }
        p { 
          margin-bottom: 15px; 
          color: #1e40af;
        }
      </style>
    </head>
    <body>
      <h1>${fileTitle} - Notes</h1>
    `;
    
    notes.forEach(note => {
      htmlContent += `<p>${note}</p>`;
    });
    
    htmlContent += `
    </body>
    </html>
    `;
    
    const blob = new Blob([htmlContent], { type: 'application/vnd.ms-word' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileTitle.replace(/[^a-zA-Z0-9]/g, "_")}_notes.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Notes Downloaded",
      description: "Your notes have been downloaded as a document.",
    });
  };

  const downloadFlowchartImage = async () => {
    if (!flowchart) return;
    try {
      const png = await renderMermaidPng(flowchart.mermaidCode);
      const blob = await (await fetch(png.dataUrl)).blob();
      saveAs(blob, `${(flowchart.title || "flowchart").replace(/[^a-zA-Z0-9]+/g, "_")}.png`);
      toast({
        title: "Flowchart Downloaded",
        description: "Your flowchart has been downloaded as PNG.",
      });
    } catch (error) {
      console.error("Error downloading flowchart:", error);
      toast({
        title: "Download Failed",
        description: "Could not render the flowchart image.",
        variant: "destructive",
      });
    }
  };

  const downloadAllContent = async () => {
    if (!flashcards.length && !keyPoints.length && !notes.length && !flowchart) {
      toast({
        title: "No Content to Download",
        description: "Please generate some content first.",
        variant: "destructive",
      });
      return;
    }

    setIsExporting(true);
    try {
      const warnings = await downloadStudyGuidePdf({
        title: title || "LearnFlow Complete Study Guide",
        flowchart,
        keyPoints,
        notes,
        flashcards,
      });

      toast({
        title: "Complete Study Guide Downloaded",
        description: warnings.length
          ? warnings.join(" ")
          : flowchart
            ? "PDF with flowchart, key points, notes and flashcards downloaded."
            : "PDF downloaded. Generate a flowchart to include it in the PDF.",
        variant: warnings.length ? "destructive" : "default",
      });
    } catch (error) {
      console.error("Error creating PDF:", error);
      toast({
        title: "Download Failed",
        description: "Could not create the PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const enhanceMobileFlowchartView = () => {
    if (isMobile && flowchartRef.current) {
      const flowchartContainer = flowchartRef.current;
      
      setTimeout(() => {
        const svgElement = flowchartContainer.querySelector("svg");
        if (svgElement) {
          svgElement.style.maxWidth = "100%";
          svgElement.style.height = "auto";
          
          const nodes = svgElement.querySelectorAll(".node");
          nodes.forEach(node => {
            node.addEventListener("touchstart", function() {
              this.classList.add("node-active");
            });
            node.addEventListener("touchend", function() {
              this.classList.remove("node-active");
            });
          });
        }
      }, 500);
    }
  };

  useEffect(() => {
    if (flowchart) {
      enhanceMobileFlowchartView();
    }
  }, [flowchart, isMobile]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold mb-2 bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-400">
          Learning Hub
        </h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Transform any content into interactive flashcards, visualize concepts with flowcharts, and create comprehensive notes in seconds.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1 hover:shadow-lg transition-all duration-300 border-primary/20 hover-card gradient-border">
          <CardContent className="p-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <GraduationCap className="w-5 h-5 mr-2 text-primary" />
              Input Content
            </h2>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter a title for your learning materials"
                  className="mb-2"
                />
              </div>
              
              <div>
                <Label htmlFor="content">Content</Label>
                <Textarea
                  id="content"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste text, notes, or any content to transform into learning materials"
                  className="h-40 mb-2"
                />
              </div>

              <MediaInput 
                onTranscriptExtracted={handleTranscriptExtracted}
                onTextUpload={handleTextUpload}
                onImageUpload={handleImageUpload}
                isProcessing={isLoading}
              />
              
              <Button
                onClick={handleGenerateAll}
                disabled={isLoading || !text.trim()}
                className="w-full bg-gradient-to-r from-primary to-blue-400 hover:from-primary/90 hover:to-blue-400/90 transition-all duration-300"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate Learning Materials
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Tabs 
            defaultValue="flashcards" 
            value={activeTab} 
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList className="grid grid-cols-2 w-full mb-4">
              <TabsTrigger value="flashcards" className="flex items-center">
                <BookOpen className="h-4 w-4 mr-2" />
                Flashcards
              </TabsTrigger>
              <TabsTrigger value="flowchart" className="flex items-center">
                <GitBranch className="h-4 w-4 mr-2" />
                Flowchart
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="flashcards" className="space-y-4">
              {flashcards.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex justify-end mb-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={downloadFlashcards}
                      className="text-xs mr-2"
                    >
                      <FileText className="h-3 w-3 mr-1" />
                      Download Flashcards
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={downloadAllContent}
                      disabled={isExporting}
                      className="text-xs"
                    >
                      {isExporting ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Package className="h-3 w-3 mr-1" />}
                      Download All (PDF)
                    </Button>
                  </div>
                  
                  <div className="relative h-64 sm:h-80">
                    <div 
                      className={`flashcard w-full h-full ${isFlipped ? 'flipped' : ''}`}
                      onClick={handleCardFlip}
                    >
                      <div className="flashcard-inner w-full h-full relative">
                        <div className="flashcard-front absolute w-full h-full bg-gradient-to-br from-primary/5 to-blue-400/5 rounded-xl border border-primary/20 shadow-lg p-6 flex items-center justify-center">
                          <div className="text-center">
                            <h3 className="text-lg sm:text-xl font-medium mb-4">{flashcards[currentCardIndex].question}</h3>
                            <div className="text-muted-foreground text-sm mt-4">
                              Tap to reveal answer
                            </div>
                          </div>
                        </div>
                        <div className="flashcard-back absolute w-full h-full bg-gradient-to-br from-primary/10 to-blue-400/10 rounded-xl border border-primary/20 shadow-lg p-6 flex items-center justify-center">
                          <div className="text-center">
                            <Badge className="bg-primary mb-3">Answer</Badge>
                            <p className="text-base sm:text-lg">{flashcards[currentCardIndex].answer}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-muted-foreground">
                      Card {currentCardIndex + 1} of {flashcards.length}
                    </div>
                    <div className="flex space-x-2">
                      <Button 
                        variant="outline" 
                        onClick={goToPrevCard} 
                        disabled={currentCardIndex === 0}
                        size="sm"
                      >
                        Previous
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={resetCardDeck}
                        size="sm"
                      >
                        <RotateCw className="h-4 w-4 mr-1" />
                        Reset
                      </Button>
                      <Button 
                        onClick={goToNextCard} 
                        disabled={currentCardIndex === flashcards.length - 1}
                        size="sm"
                        className="bg-primary hover:bg-primary/90"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                  
                  <div className="mt-8">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="text-lg font-semibold">Key Points</h3>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={downloadKeyPoints}
                        className="text-xs"
                      >
                        <FileDown className="h-3 w-3 mr-1" />
                        Download
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {keyPoints.map((point, index) => (
                        <Card key={index} className="bg-primary/5 hover:bg-primary/10 transition-colors hover-card">
                          <CardContent className="p-4">
                            <p className="text-sm">{point}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                  
                  {notes.length > 0 && (
                    <div className="mt-4">
                      <div className="flex justify-between items-center mb-3">
                        <h3 className="text-lg font-semibold">Notes</h3>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={downloadNotes}
                          className="text-xs"
                        >
                          <FileDown className="h-3 w-3 mr-1" />
                          Download
                        </Button>
                      </div>
                      <Card className="hover-card">
                        <CardContent className="p-4 prose prose-sm max-w-none">
                          {notes.map((note, index) => (
                            <p key={index} className="mb-2">{note}</p>
                          ))}
                        </CardContent>
                      </Card>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed rounded-lg border-muted-foreground/20">
                  <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Flashcards Generated Yet</h3>
                  <p className="text-muted-foreground mb-4 max-w-md">
                    Enter your content and click "Generate Learning Materials" to create interactive flashcards.
                  </p>
                  <Button 
                    onClick={() => {
                      if (text.trim()) {
                        handleGenerateFlashcards();
                      }
                    }}
                    disabled={!text.trim()}
                    className="bg-gradient-to-r from-primary to-blue-400 hover:from-primary/90 hover:to-blue-400/90"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Flashcards
                  </Button>
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="flowchart" className="space-y-4">
              {flowchart ? (
                <div className="space-y-4">
                  <div className="flex justify-end mb-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={downloadFlowchartImage}
                      className="text-xs mr-2"
                    >
                      <Image className="h-3 w-3 mr-1" />
                      Download Flowchart
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={downloadAllContent}
                      disabled={isExporting}
                      className="text-xs"
                    >
                      {isExporting ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Package className="h-3 w-3 mr-1" />}
                      Download All (PDF)
                    </Button>
                  </div>
                  
                  <Card className="border-primary/20 overflow-hidden hover-card gradient-border">
                    <CardContent className="p-4">
                      <h3 className="text-lg font-semibold mb-3">{flowchart.title}</h3>
                      <div ref={flowchartRef}>
                        <MermaidRenderer 
                          chart={flowchart.mermaidCode} 
                          title={flowchart.title}
                          className="min-h-[400px]"
                        />
                      </div>
                    </CardContent>
                  </Card>
                  
                  <div className="flex justify-end">
                    <Button
                      variant="outline"
                      onClick={() => setActiveTab("flashcards")}
                      className="flex items-center"
                    >
                      View Flashcards
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed rounded-lg border-muted-foreground/20">
                  <GitBranch className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No Flowchart Generated Yet</h3>
                  <p className="text-muted-foreground mb-4 max-w-md">
                    Enter your content and click "Generate Learning Materials" to create a visual flowchart.
                  </p>
                  <Button 
                    onClick={() => {
                      if (text.trim()) {
                        handleGenerateFlowchart();
                      }
                    }}
                    disabled={!text.trim()}
                    className="bg-gradient-to-r from-primary to-blue-400 hover:from-primary/90 hover:to-blue-400/90"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Flowchart
                  </Button>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default LearningHub;
