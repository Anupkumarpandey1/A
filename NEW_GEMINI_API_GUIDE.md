# 🚀 NEW Gemini Interactions API Guide

## ⚡ Important Update!

Your app now uses the **NEW Google Gemini Interactions API** (released December 2024), which is **completely different** from the old REST API!

## 🔄 What Changed?

### Old API (REST) ❌
```javascript
// Old way - manual fetch
fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=API_KEY', {
  method: 'POST',
  body: JSON.stringify({ contents: [...] })
})
```

### New API (Interactions) ✅
```javascript
// New way - using @google/genai SDK
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: "YOUR_KEY" });
const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Your prompt here"
});
console.log(interaction.output_text);
```

## 🎯 Key Differences

| Feature | Old REST API | New Interactions API |
|---------|-------------|---------------------|
| **SDK** | No official SDK | `@google/genai` package |
| **Endpoint** | Manual URLs | Automatic |
| **Models** | `gemini-pro`, `gemini-flash` | `gemini-4-hydrogen`, `gemini-3.1-flash` |
| **API Key Format** | `AIzaSy...` | Can be various formats |
| **Multi-turn** | Manual history management | Built-in with `previous_interaction_id` |
| **Streaming** | Server-Sent Events | Native async iteration |
| **Tools** | Complex setup | Simple `tools: [{type: "google_search"}]` |

## 📦 Installation

Already done! But for reference:

```bash
npm install @google/genai
```

## 🔑 API Key Setup

1. **Get Your Key:**
   - Visit: https://aistudio.google.com/apikey
   - Click "Create API key"
   - Copy the FULL key

2. **Add to .env:**
   ```env
   VITE_GEMINI_API_KEY=your_key_here
   ```

3. **Restart Dev Server:**
   ```bash
   npm run dev
   ```

## 💻 Code Examples

### Basic Text Generation
```typescript
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.VITE_GEMINI_API_KEY });

const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Explain quantum computing in simple terms"
});

console.log(interaction.output_text);
```

### With Retry Logic (Already Implemented!)
```typescript
const maxRetries = 3;
for (let attempt = 0; attempt < maxRetries; attempt++) {
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: prompt,
    });
    
    if (interaction.output_text) {
      return interaction.output_text;
    }
  } catch (error) {
    if (attempt < maxRetries - 1) {
      const waitTime = 2000 * Math.pow(2, attempt); // 2s, 4s, 8s
      await new Promise(resolve => setTimeout(resolve, waitTime));
    } else {
      throw error;
    }
  }
}
```

### Streaming Response
```typescript
const stream = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Write a story",
  stream: true,
});

for await (const event of stream) {
  if (event.type === "model_output_delta") {
    console.log(event.delta); // Print each chunk
  }
}
```

### Multi-turn Conversation
```typescript
// First interaction
const interaction1 = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "I have 2 dogs."
});

// Follow-up (stateful - server remembers context!)
const interaction2 = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "How many paws are in my house?",
  previous_interaction_id: interaction1.id
});
```

### With Google Search Tool
```typescript
const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Who won Euro 2024?",
  tools: [{ type: "google_search" }]
});

console.log(interaction.output_text);
// Includes citations from web sources!
```

## 🎨 Available Models

### Text Generation
- `gemini-4-hydrogen` - Latest, fastest (recommended)
- `gemini-3.1-flash` - Stable alternative
- `gemini-1.5-flash-latest` - Fallback
- `gemini-1.5-pro-latest` - Most capable

### Image Generation
- `gemini-3.1-flash-image` - Generate images

### Speech
- `gemini-3.1-flash-tts` - Text-to-speech

## 🔧 Your App Implementation

Your app now uses the new API in these files:

### 1. `src/services/api.ts`
```typescript
import { GoogleGenAI } from "@google/genai";

const getGenAI = () => {
  return new GoogleGenAI({
    apiKey: import.meta.env.VITE_GEMINI_API_KEY
  });
};

export const callGeminiAPI = async (prompt: string) => {
  const ai = getGenAI();
  const interaction = await ai.interactions.create({
    model: "gemini-4-hydrogen",
    input: prompt
  });
  return interaction.output_text;
};
```

### 2. `src/components/NotesWithFlowchart.tsx`
```typescript
const ai = new GoogleGenAI({ apiKey });
const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Generate a Mermaid flowchart..."
});
const mermaidCode = interaction.output_text;
```

## 🐛 Troubleshooting

### Error: "API key not configured"
**Fix:** Make sure `VITE_GEMINI_API_KEY` is in your `.env` file and restart the dev server.

### Error: "Failed to communicate with Gemini API"
**Fix:** Check your internet connection and API key validity.

### Error: "Model not found" or "Invalid model"
**Fix:** Use supported models like `gemini-4-hydrogen` or `gemini-3.1-flash`.

### High Demand / 503 Errors
**Fix:** Already handled with automatic retry logic! The app will retry 3 times with exponential backoff.

## 📊 Rate Limits

### Free Tier
- 15 requests per minute
- Lower priority during peak times
- May experience occasional 503 errors

### Paid Tier
- 150+ requests per minute
- High priority
- Rare 503 errors
- Enable at: https://aistudio.google.com/apikey → "Set up billing"

## 🎓 Advanced Features (Not Yet Implemented)

### Structured Output with JSON Schema
```typescript
const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Give me a recipe for banana bread",
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: {
      type: "object",
      properties: {
        recipe_name: { type: "string" },
        ingredients: { type: "array", items: { type: "string" } }
      }
    }
  }
});
```

### Function Calling
```typescript
const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "What's the weather in London?",
  tools: [{
    type: "function",
    name: "get_weather",
    description: "Get current weather",
    parameters: {
      type: "object",
      properties: {
        location: { type: "string" }
      }
    }
  }]
});
```

### Managed Agents
```typescript
const interaction = await ai.interactions.create({
  agent: "antigravity-preview-09-2026",
  input: "Write a Python script to calculate Fibonacci",
  environment: "remote" // Runs in sandboxed environment
});
```

### Background Execution
```typescript
const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Write a detailed analysis...",
  background: true // Async execution
});

// Poll for results
const result = await ai.interactions.get(interaction.id);
```

## 📚 Official Resources

- **Documentation:** https://aistudio.google.com/docs/get-started
- **API Reference:** https://aistudio.google.com/docs/api-reference  
- **Get API Key:** https://aistudio.google.com/apikey
- **Developer Forum:** https://discuss.ai.google.dev/

## 🔄 Migration Notes

If you have old code using the REST API, here's how to migrate:

### Before (Old REST API)
```javascript
const response = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${API_KEY}`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: "Hello" }] }]
    })
  }
);
const data = await response.json();
const text = data.candidates[0]?.content?.parts[0]?.text;
```

### After (New Interactions API)
```javascript
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: API_KEY });
const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "Hello"
});
const text = interaction.output_text;
```

**Benefits:**
- ✅ Cleaner, simpler code
- ✅ Automatic retry and error handling
- ✅ Built-in streaming support
- ✅ Better multi-turn conversation management
- ✅ Native tool integration

## ✨ Summary

Your app is now using the **latest Gemini Interactions API**! It's:
- ✅ Faster
- ✅ More reliable
- ✅ Easier to use
- ✅ Has automatic retry logic
- ✅ Supports latest models like `gemini-4-hydrogen`

Just make sure your API key is in the `.env` file and you're good to go! 🚀

---

**Last Updated:** December 2026  
**SDK Version:** @google/genai (latest)  
**API Version:** Interactions API v1beta
