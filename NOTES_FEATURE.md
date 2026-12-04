# ✍️ Handwritten Notes with Flowchart Feature

## 📋 Overview

This feature allows users to create beautiful handwritten-style notes with AI-generated flowcharts and download them as PDF files. The handwritten font style is preserved perfectly in the downloaded PDF.

## ✨ Key Features

1. **Handwritten Font Style**
   - Uses Google Fonts: Caveat, Patrick Hand, and Indie Flower
   - Font size: 1.8rem for optimal readability
   - Handwritten aesthetic gives a personal touch to notes

2. **Yellow Paper-like Design**
   - Background: Linear gradient from #fffbeb to #fef3c7
   - Border: 3px solid golden (#fbbf24)
   - Rounded corners and shadow effects for depth

3. **AI-Generated Flowcharts**
   - Powered by Google Gemini API
   - Automatically creates flowcharts from note content
   - Uses Mermaid.js for rendering
   - Shows relationships between concepts

4. **PDF Download**
   - Preserves handwritten fonts using html2canvas
   - Includes both notes and flowchart in single PDF
   - Multi-page support for long notes
   - High-quality image conversion

5. **Tab Interface**
   - Separate tabs for Notes and Flowchart
   - Easy switching between views
   - Clean and intuitive UI

## 🚀 How to Use

### 1. Navigate to Notes Page

Visit `/notes` route in your application.

### 2. Create Your Notes

- Enter a title for your notes
- Write your content in the textarea
- Use markdown-style headings:
  - `# Main Heading` (shows in red)
  - `## Subheading` (shows in blue)
  - `### Sub-subheading` (shows in green)

### 3. Generate Notes

Click "Generate Handwritten Notes" button to view your notes in handwritten style.

### 4. Generate Flowchart (Optional)

Click "Generate Flowchart" to create an AI-powered flowchart diagram from your notes content.

### 5. Download PDF

Click "Download PDF" to save your notes and flowchart as a PDF file.

## 🛠️ Technical Implementation

### Dependencies Required

```bash
npm install jspdf html2canvas mermaid
```

### Key Technologies

1. **jsPDF** - For creating PDF documents
2. **html2canvas** - For converting styled HTML to images
3. **Mermaid.js** - For flowchart rendering
4. **Google Gemini API** - For AI-powered flowchart generation
5. **React** - Component-based UI
6. **Tailwind CSS** - Styling

### Font Preservation Strategy

The critical technique used is converting the styled notes div to an image using `html2canvas` before adding it to the PDF. This is the **ONLY** reliable way to preserve custom web fonts in PDFs.

```typescript
// Convert notes to canvas (preserves handwritten font!)
const notesCanvas = await html2canvas(notesRef.current, {
  backgroundColor: "#fef3c7",
  scale: 2,
  useCORS: true,
});

// Add to PDF as image (NOT as text)
const imgData = notesCanvas.toDataURL("image/png");
pdf.addImage(imgData, "PNG", 10, 30, width, height);
```

**Why this approach?**
- jsPDF doesn't support custom web fonts by default
- Converting to image preserves exact rendering
- Works reliably across all browsers
- Maintains styling, colors, and layout

### Flowchart Generation

```typescript
const prompt = `Generate a Mermaid flowchart for: ${content}
Format: flowchart TD
Return ONLY Mermaid code, no markdown`;

// Call Gemini API
const response = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  }
);

// Render with Mermaid
const { svg } = await mermaid.render("flowchart-svg", mermaidCode);
```

## 📁 File Structure

```
src/
├── components/
│   └── NotesWithFlowchart.tsx    # Main component
├── pages/
│   └── Notes.tsx                  # Notes page with editor
└── App.tsx                        # Route configuration

flowchart_demo.html                # Standalone demo (no React)
```

## 🎨 Styling Classes

```css
.notes-container {
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
  border: 3px solid #fbbf24;
  border-radius: 15px;
  padding: 40px;
  font-family: 'Caveat', 'Patrick Hand', 'Indie Flower', cursive;
  font-size: 1.8rem;
  line-height: 2.2;
  color: #374151;
}
```

## 🔧 Configuration

### Environment Variables

Add to `.env` file:

```env
VITE_GEMINI_API_KEY=your_gemini_api_key_here
```

Get your API key from: https://makersuite.google.com/app/apikey

### Google Fonts

Already added to `index.html`:

```html
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&family=Indie+Flower&family=Patrick+Hand&display=swap" rel="stylesheet">
```

## 🎯 Use Cases

1. **Study Materials** - Create beautiful study notes for exams
2. **Documentation** - Technical documentation with flowcharts
3. **Tutorials** - Step-by-step guides with visual diagrams
4. **Meeting Notes** - Handwritten style meeting summaries
5. **Personal Journal** - Daily notes with aesthetic appeal

## 🐛 Troubleshooting

### Flowchart Not Generating

**Solution:** Make sure `VITE_GEMINI_API_KEY` is added to `.env` file.

### PDF Fonts Look Wrong

**Solution:** This shouldn't happen if using html2canvas approach. If it does, check:
- Fonts are loaded (check browser DevTools)
- html2canvas scale is set to 2
- useCORS is true

### Mermaid Rendering Error

**Solution:** 
- Check if Mermaid code is valid
- Try simplifying the content
- Look at browser console for detailed errors

### PDF Download Not Working

**Solution:**
- Check browser console for errors
- Ensure jsPDF and html2canvas are installed
- Try with smaller content first

## 📱 Responsive Design

- Works on desktop and tablet
- Mobile users can create and view notes
- PDF generation works on all devices
- Touch-friendly interface

## 🚀 Future Enhancements

Potential improvements:

1. **More Font Options** - Additional handwriting fonts
2. **Color Themes** - Different paper colors (blue, pink, green)
3. **Templates** - Pre-designed note templates
4. **Collaboration** - Share notes with others
5. **Cloud Save** - Save notes to Supabase
6. **Export Formats** - DOCX, Markdown, HTML exports
7. **Custom Flowchart Editing** - Manual flowchart adjustments
8. **Voice-to-Notes** - Dictate notes using speech recognition

## 📄 Standalone Demo

The `flowchart_demo.html` file is a complete working demo that:
- Requires NO build process
- Uses canvas-based flowchart drawing
- Works in any modern browser
- Perfect for testing and demonstration

Just open it in a browser and it works!

## 🤝 Contributing

Want to improve this feature? Here are some ideas:

1. Add more handwriting font options
2. Implement color theme picker
3. Add note templates
4. Improve flowchart AI prompts
5. Add export to other formats
6. Implement cloud storage integration

## 📝 License

Part of LearnFlow AI project - see main LICENSE file.

## 💬 Support

If you encounter issues:
1. Check this documentation
2. Look at browser console
3. Verify environment variables
4. Try the standalone demo
5. Open an issue on GitHub

---

**Made with ❤️ by Team Arcana**
