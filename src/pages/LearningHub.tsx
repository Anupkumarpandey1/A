import React, { useState, useEffect, useRef } from "react";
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
  Image,
  GraduationCap,
  CheckCircle2,
  XCircle,
  Circle,
  Download,
  NotebookPen,
  ListChecks,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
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
  // Per-step status shown while "Generate Learning Materials" runs
  const [stepStatus, setStepStatus] = useState<Record<string, "idle" | "running" | "done" | "error">>({});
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

    setStepStatus(Object.fromEntries(steps.map(st => [st.name, "idle"])));
    for (const step of steps) {
      setStepStatus(prev => ({ ...prev, [step.name]: "running" }));
      try {
        await step.run();
        setStepStatus(prev => ({ ...prev, [step.name]: "done" }));
      } catch (error: any) {
        setStepStatus(prev => ({ ...prev, [step.name]: "error" }));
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

  // Single-section PDF downloads (same handwritten PDF layout as "Download All")
  const downloadSectionPdf = async (
    section: "flashcards" | "keyPoints" | "notes",
    label: string
  ) => {
    try {
      await downloadStudyGuidePdf({
        title: `${title || "LearnFlow"} - ${label}`,
        flashcards: section === "flashcards" ? flashcards : undefined,
        keyPoints: section === "keyPoints" ? keyPoints : undefined,
        notes: section === "notes" ? notes : undefined,
        fileSuffix: section,
      });
      toast({ title: `${label} Downloaded`, description: `Your ${label.toLowerCase()} PDF is ready.` });
    } catch (error) {
      console.error(`Error downloading ${label}:`, error);
      toast({ title: "Download Failed", description: "Could not create the PDF.", variant: "destructive" });
    }
  };

  const downloadFlashcards = () => flashcards.length && downloadSectionPdf("flashcards", "Flashcards");
  const downloadKeyPoints = () => keyPoints.length && downloadSectionPdf("keyPoints", "Key Points");
  const downloadNotes = () => notes.length && downloadSectionPdf("notes", "Notes");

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

  const hasAnyContent = flashcards.length > 0 || keyPoints.length > 0 || notes.length > 0 || !!flowchart;
  const stepNames = ["Flashcards", "Flowchart", "Notes"];
  const showProgress = Object.keys(stepStatus).length > 0;

  const StepIcon = ({ status }: { status?: string }) => {
    if (status === "running") return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
    if (status === "done") return <CheckCircle2 className="h-4 w-4 text-green-600" />;
    if (status === "error") return <XCircle className="h-4 w-4 text-destructive" />;
    return <Circle className="h-4 w-4 text-muted-foreground/40" />;
  };

  const EmptyState = ({
    icon,
    heading,
    body,
    action,
    onAction,
  }: {
    icon: React.ReactNode;
    heading: string;
    body: string;
    action: string;
    onAction: () => void;
  }) => (
    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-muted-foreground/20 bg-muted/20 px-6 py-16 text-center">
      <div className="mb-4 rounded-full bg-primary/10 p-4 text-primary">{icon}</div>
      <h3 className="mb-1 text-lg font-semibold">{heading}</h3>
      <p className="mb-6 max-w-sm text-sm text-muted-foreground">{body}</p>
      <Button onClick={onAction} disabled={!text.trim() || isLoading} className="rounded-full px-6">
        {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
        {action}
      </Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-10 text-center">
        <Badge variant="secondary" className="mb-3 rounded-full px-3 py-1 text-xs font-medium">
          <Sparkles className="mr-1 h-3 w-3" /> AI study studio
        </Badge>
        <h1 className="mb-3 bg-gradient-to-r from-primary to-blue-400 bg-clip-text pb-2 text-4xl leading-tight font-bold tracking-tight text-transparent sm:text-5xl">
          Learning Hub
        </h1>
        <p className="mx-auto max-w-2xl text-muted-foreground">
          Paste any content and get flashcards, a concept flowchart and handwritten-style notes — then download everything as one PDF.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Input column */}
        <div className="lg:col-span-2">
          <Card className="border-primary/15 shadow-sm lg:sticky lg:top-20">
            <CardContent className="space-y-5 p-6">
              <h2 className="flex items-center text-lg font-semibold">
                <GraduationCap className="mr-2 h-5 w-5 text-primary" />
                Your content
              </h2>

              <div className="space-y-1.5">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Photosynthesis, Ramayana, World War II"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="content">Content</Label>
                  <span className="text-xs text-muted-foreground">
                    {text.trim() ? `${text.trim().split(/\s+/).length} words` : ""}
                  </span>
                </div>
                <Textarea
                  id="content"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste text, notes, a transcript or any content to learn from…"
                  className="min-h-[180px] resize-y"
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
                size="lg"
                className="w-full bg-gradient-to-r from-primary to-blue-500 shadow-md transition-all hover:from-primary/90 hover:to-blue-500/90"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate learning materials
                  </>
                )}
              </Button>

              {showProgress && (
                <div className="space-y-2 rounded-xl border bg-muted/30 p-4">
                  {stepNames.map((name) => (
                    <div key={name} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <StepIcon status={stepStatus[name]} />
                        {name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {stepStatus[name] === "running" ? "working…" :
                          stepStatus[name] === "done" ? "ready" :
                          stepStatus[name] === "error" ? "failed" : "waiting"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {hasAnyContent && (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={downloadAllContent}
                  disabled={isExporting}
                  className="w-full border-primary/40 text-primary hover:bg-primary/5"
                >
                  {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                  Download complete PDF
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Output column */}
        <div className="lg:col-span-3">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="mb-4 grid h-auto w-full grid-cols-3 rounded-xl p-1">
              <TabsTrigger value="flashcards" className="gap-2 rounded-lg py-2">
                <BookOpen className="h-4 w-4" />
                <span className="hidden sm:inline">Flashcards</span>
                {flashcards.length > 0 && <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">{flashcards.length}</Badge>}
              </TabsTrigger>
              <TabsTrigger value="flowchart" className="gap-2 rounded-lg py-2">
                <GitBranch className="h-4 w-4" />
                <span className="hidden sm:inline">Flowchart</span>
                {flowchart && <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />}
              </TabsTrigger>
              <TabsTrigger value="notes" className="gap-2 rounded-lg py-2">
                <NotebookPen className="h-4 w-4" />
                <span className="hidden sm:inline">Notes</span>
                {(notes.length > 0 || keyPoints.length > 0) && <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />}
              </TabsTrigger>
            </TabsList>

            {/* Flashcards */}
            <TabsContent value="flashcards" className="mt-0">
              {flashcards.length > 0 ? (
                <Card className="border-primary/15 shadow-sm">
                  <CardContent className="space-y-5 p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">Flashcards</h3>
                        <p className="text-xs text-muted-foreground">Tap a card to flip it</p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={downloadFlashcards}>
                        <FileDown className="mr-1.5 h-4 w-4" /> PDF
                      </Button>
                    </div>

                    <Progress value={((currentCardIndex + 1) / flashcards.length) * 100} className="h-1.5" />

                    <div className="relative h-64 sm:h-80">
                      <div
                        className={`flashcard h-full w-full cursor-pointer ${isFlipped ? "flipped" : ""}`}
                        onClick={handleCardFlip}
                      >
                        <div className="flashcard-inner relative h-full w-full">
                          <div className="flashcard-front absolute flex h-full w-full items-center justify-center rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-blue-400/10 p-8 shadow-md">
                            <div className="text-center">
                              <Badge variant="outline" className="mb-4">Question {currentCardIndex + 1}</Badge>
                              <h3 className="text-2xl font-medium leading-snug sm:text-3xl" style={{ fontFamily: "Caveat, cursive" }}>
                                {flashcards[currentCardIndex].question}
                              </h3>
                            </div>
                          </div>
                          <div className="flashcard-back absolute flex h-full w-full items-center justify-center rounded-2xl border border-primary/20 bg-gradient-to-br from-amber-50 to-yellow-100 p-8 shadow-md dark:from-primary/10 dark:to-blue-400/10">
                            <div className="text-center">
                              <Badge className="mb-4 bg-primary">Answer</Badge>
                              <p className="text-xl leading-relaxed sm:text-2xl" style={{ fontFamily: "Caveat, cursive" }}>
                                {flashcards[currentCardIndex].answer}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">
                        {currentCardIndex + 1} / {flashcards.length}
                      </span>
                      <div className="flex gap-2">
                        <Button variant="outline" size="icon" onClick={goToPrevCard} disabled={currentCardIndex === 0} aria-label="Previous card">
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="icon" onClick={resetCardDeck} aria-label="Restart deck">
                          <RotateCw className="h-4 w-4" />
                        </Button>
                        <Button size="icon" onClick={goToNextCard} disabled={currentCardIndex === flashcards.length - 1} aria-label="Next card">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <EmptyState
                  icon={<BookOpen className="h-8 w-8" />}
                  heading="No flashcards yet"
                  body="Add your content on the left and generate interactive flashcards with key points."
                  action="Generate flashcards"
                  onAction={handleGenerateFlashcards}
                />
              )}
            </TabsContent>

            {/* Flowchart */}
            <TabsContent value="flowchart" className="mt-0">
              {flowchart ? (
                <Card className="overflow-hidden border-primary/15 shadow-sm">
                  <CardContent className="space-y-4 p-6">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate font-semibold">{flowchart.title}</h3>
                      <div className="flex shrink-0 gap-1">
                        <Button variant="ghost" size="sm" onClick={handleGenerateFlowchart} disabled={isLoading}>
                          <RotateCw className={`mr-1.5 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} /> Redo
                        </Button>
                        <Button variant="ghost" size="sm" onClick={downloadFlowchartImage}>
                          <Image className="mr-1.5 h-4 w-4" /> PNG
                        </Button>
                      </div>
                    </div>
                    <div ref={flowchartRef} className="rounded-xl border bg-white p-2">
                      <MermaidRenderer chart={flowchart.mermaidCode} title={flowchart.title} className="min-h-[400px]" />
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <EmptyState
                  icon={<GitBranch className="h-8 w-8" />}
                  heading="No flowchart yet"
                  body="Turn your content into a visual concept map. It's included in the PDF download too."
                  action="Generate flowchart"
                  onAction={handleGenerateFlowchart}
                />
              )}
            </TabsContent>

            {/* Notes & key points */}
            <TabsContent value="notes" className="mt-0">
              {notes.length > 0 || keyPoints.length > 0 ? (
                <div className="space-y-4">
                  {keyPoints.length > 0 && (
                    <Card className="border-primary/15 shadow-sm">
                      <CardContent className="p-6">
                        <div className="mb-4 flex items-center justify-between">
                          <h3 className="flex items-center font-semibold">
                            <ListChecks className="mr-2 h-4 w-4 text-primary" /> Key points
                          </h3>
                          <Button variant="ghost" size="sm" onClick={downloadKeyPoints}>
                            <FileDown className="mr-1.5 h-4 w-4" /> PDF
                          </Button>
                        </div>
                        <ol className="space-y-2">
                          {keyPoints.map((point, index) => (
                            <li key={index} className="flex gap-3 rounded-lg bg-primary/5 p-3 text-sm">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                                {index + 1}
                              </span>
                              <span className="pt-0.5">{point}</span>
                            </li>
                          ))}
                        </ol>
                      </CardContent>
                    </Card>
                  )}

                  {notes.length > 0 && (
                    <Card className="border-amber-300/60 shadow-sm">
                      <CardContent
                        className="rounded-lg bg-gradient-to-br from-amber-50 to-yellow-50 p-6 dark:from-transparent dark:to-transparent"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="flex items-center font-semibold">
                            <NotebookPen className="mr-2 h-4 w-4 text-amber-600" /> Notes
                          </h3>
                          <Button variant="ghost" size="sm" onClick={downloadNotes}>
                            <FileDown className="mr-1.5 h-4 w-4" /> PDF
                          </Button>
                        </div>
                        <div className="space-y-3 text-xl leading-relaxed text-slate-800 dark:text-slate-100" style={{ fontFamily: "Caveat, cursive" }}>
                          {notes.map((note, index) => (
                            <p key={index}>{note}</p>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              ) : (
                <EmptyState
                  icon={<NotebookPen className="h-8 w-8" />}
                  heading="No notes yet"
                  body="Generate learning materials to get key points and handwritten-style summary notes."
                  action="Generate everything"
                  onAction={handleGenerateAll}
                />
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default LearningHub;
