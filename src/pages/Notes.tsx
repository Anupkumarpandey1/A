import { useState } from "react";
import NotesWithFlowchart from "@/components/NotesWithFlowchart";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { FileText, BookOpen } from "lucide-react";

const Notes = () => {
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("My Study Notes");
  const [showNotes, setShowNotes] = useState(false);

  // Sample content for demo
  const sampleContent = `# Introduction to React

React is a JavaScript library for building user interfaces. It was developed by Facebook and is now maintained by Meta and a community of developers.

## Key Concepts

### Components
Components are the building blocks of React applications. They are reusable pieces of code that return React elements.

### Props
Props (short for properties) are how components talk to each other. Props flow down from parent components to child components.

### State
State is a JavaScript object that stores component data that can change over time. When state changes, the component re-renders.

### Hooks
Hooks are functions that let you use state and other React features in functional components.

## Benefits of React

- Component-based architecture
- Virtual DOM for efficient updates
- Large ecosystem and community
- Easy to learn and use
- Great for single-page applications

## Common Hooks

1. useState - For managing component state
2. useEffect - For side effects and lifecycle events
3. useContext - For accessing context values
4. useRef - For referencing DOM elements
5. useMemo - For memoizing expensive calculations`;

  const handleGenerate = () => {
    if (!content.trim()) {
      return;
    }
    setShowNotes(true);
  };

  const loadSample = () => {
    setContent(sampleContent);
    setTitle("Introduction to React");
  };

  if (showNotes) {
    return (
      <div>
        <NotesWithFlowchart content={content} title={title} />
        <div className="container mx-auto max-w-6xl px-4 mt-4">
          <Button
            onClick={() => setShowNotes(false)}
            variant="outline"
            className="mb-6"
          >
            ← Back to Editor
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="text-center mb-8">
        <div className="flex items-center justify-center mb-4">
          <BookOpen className="h-12 w-12 text-purple-600 mr-3" />
          <h1 className="text-4xl font-bold text-purple-700">
            Handwritten Notes Generator
          </h1>
        </div>
        <p className="text-gray-600 text-lg">
          Create beautiful handwritten-style notes with AI-generated flowcharts
        </p>
      </div>

      <Card className="p-8 shadow-lg">
        <div className="space-y-6">
          <div>
            <Label htmlFor="title" className="text-lg font-semibold mb-2 block">
              Notes Title
            </Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter a title for your notes"
              className="text-lg"
            />
          </div>

          <div>
            <Label htmlFor="content" className="text-lg font-semibold mb-2 block">
              Notes Content
            </Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter your notes here... You can use markdown-style headings:
# Main Heading
## Subheading
### Sub-subheading

Regular text goes here..."
              className="min-h-[400px] text-base font-mono"
            />
            <p className="text-sm text-gray-500 mt-2">
              Tip: Use # for headings. The more # symbols, the smaller the heading.
            </p>
          </div>

          <div className="flex gap-4">
            <Button
              onClick={handleGenerate}
              disabled={!content.trim()}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-lg py-6"
            >
              <FileText className="mr-2 h-5 w-5" />
              Generate Handwritten Notes
            </Button>
            <Button
              onClick={loadSample}
              variant="outline"
              className="text-lg py-6"
            >
              Load Sample
            </Button>
          </div>
        </div>
      </Card>

      <div className="mt-8 bg-blue-50 dark:bg-blue-950 p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-3 text-blue-900 dark:text-blue-100">
          ✨ Features
        </h2>
        <ul className="space-y-2 text-blue-800 dark:text-blue-200">
          <li>📝 Beautiful handwritten font style (Caveat, Patrick Hand)</li>
          <li>🎨 Yellow paper-like aesthetic with styled borders</li>
          <li>🔀 AI-generated flowchart from your notes</li>
          <li>📄 Download PDF with both notes and flowchart</li>
          <li>✅ Perfect for study materials, documentation, and tutorials</li>
        </ul>
      </div>

      <div className="mt-6 bg-amber-50 dark:bg-amber-950 p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-3 text-amber-900 dark:text-amber-100">
          💡 Pro Tips
        </h2>
        <ul className="space-y-2 text-amber-800 dark:text-amber-200">
          <li>• Use headings to organize your content hierarchically</li>
          <li>• Keep paragraphs concise for better readability</li>
          <li>• The AI will create flowcharts showing relationships between concepts</li>
          <li>• Downloaded PDFs preserve the handwritten font style perfectly</li>
          <li>• Add VITE_GEMINI_API_KEY to .env file for flowchart generation</li>
        </ul>
      </div>
    </div>
  );
};

export default Notes;
