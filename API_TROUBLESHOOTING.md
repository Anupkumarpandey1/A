# 🔧 Gemini API Troubleshooting Guide

## 🚨 Common Error: 503 Service Unavailable

### What is this error?

```json
{
  "error": {
    "code": 503,
    "message": "This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later."
  }
}
```

This means Google's Gemini API servers are temporarily overloaded with requests. This is **NOT an error with your code or API key** - it's a temporary server capacity issue.

## 🎯 Why This Happens

1. **Peak Usage Times** - Too many users accessing the API simultaneously
2. **Free Tier Limitations** - Free API keys have lower priority during high demand
3. **Model Popularity** - Specific models (like `gemini-flash-latest`) may be overloaded
4. **Geographic Load** - Regional server capacity issues

## ✅ Solutions We've Implemented

### 1. **Automatic Retry with Exponential Backoff** ✨

The app now automatically retries failed requests with increasing wait times:

```typescript
Attempt 1: Wait 2 seconds
Attempt 2: Wait 4 seconds  
Attempt 3: Wait 8 seconds (max 10 seconds)
```

**Benefits:**
- Automatic recovery from temporary issues
- No manual intervention needed
- Smart waiting strategy

### 2. **Multiple Model Fallback** 🔄

The app tries multiple Gemini models in order:

```typescript
1. gemini-1.5-flash-latest (fastest)
2. gemini-1.5-pro-latest (more stable)
3. gemini-pro (fallback)
```

If one model fails, it automatically tries the next one.

### 3. **Better Error Messages** 💬

You'll now see clearer error messages:
- "Service temporarily busy. Please wait a few minutes and try again."
- "High API demand detected. Please try again in 2-3 minutes."

## 🛠️ Manual Fixes You Can Try

### Option 1: Wait and Retry (Recommended)
⏱️ **Wait 2-5 minutes** and try again. Most 503 errors resolve within this time.

### Option 2: Upgrade to Paid Tier (Best Solution) 💳

**Free Tier:**
- Lower priority during high demand
- 15 requests per minute
- Frequent 503 errors

**Paid Tier (Pay-as-you-go):**
- Higher priority
- 150+ requests per minute  
- Rarely experiences 503 errors
- **Cost:** $0 upfront, only pay for usage

**How to Upgrade:**
1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Enable billing on your project
3. Link a Cloud Billing account
4. Get instant priority access

### Option 3: Check Your API Key Format 🔑

**Correct Format:**
```
AIzaSy...your_key_here...
```

**Common Issues:**
- ❌ Spaces in the key
- ❌ Partial key copied
- ❌ Wrong key type (needs Gemini API key, not other Google services)

**Verify Your Key:**
```bash
# Check if key starts with AIzaSy
echo $VITE_GEMINI_API_KEY
```

### Option 4: Use Alternative Models 🔀

Try different models by updating `.env`:

```env
# Try Pro model (more stable but slower)
VITE_GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent

# Or try standard Pro
VITE_GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent
```

### Option 5: Time Your Requests ⏰

**Avoid Peak Hours:**
- ❌ 9 AM - 5 PM (US/EU working hours)
- ✅ Late night / early morning
- ✅ Weekends

### Option 6: Batch Requests 📦

Instead of generating everything at once:
1. Generate flashcards first
2. Wait 30 seconds
3. Generate flowchart
4. Wait 30 seconds
5. Generate notes

## 🧪 Test Your API Key

### Method 1: Using Browser Console

Open browser DevTools (F12) and paste:

```javascript
fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=YOUR_API_KEY_HERE', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    contents: [{ parts: [{ text: 'Hello, is this working?' }] }]
  })
})
.then(r => r.json())
.then(d => console.log('API Response:', d))
.catch(e => console.error('API Error:', e));
```

Replace `YOUR_API_KEY_HERE` with your actual key.

**Expected Results:**
- ✅ **200 OK** - Key works!
- ❌ **400 Bad Request** - Key format is wrong
- ❌ **403 Forbidden** - Key is invalid or expired
- ⚠️ **503 Service Unavailable** - Temporary overload (wait and retry)

### Method 2: Using Our App

1. Open `/notes` page
2. Enter sample text
3. Click "Generate Flowchart"
4. Check browser console (F12) for detailed logs

## 📊 Understanding Error Codes

| Code | Meaning | Action |
|------|---------|--------|
| 200 | Success | ✅ Everything works! |
| 400 | Bad Request | Check API key format |
| 403 | Forbidden | Key is invalid/expired |
| 429 | Too Many Requests | Wait 1 minute, then retry |
| 503 | Service Unavailable | Wait 2-5 minutes, automatic retry active |

## 🎓 Best Practices

### 1. Rate Limiting
Don't spam the API:
- ❌ Clicking "Generate" 10 times in a row
- ✅ Wait for one request to complete before starting another

### 2. Content Length
Keep content reasonable:
- ❌ 10,000+ words at once
- ✅ 500-2000 words per request
- ✅ Split large content into chunks

### 3. Error Handling
Always check for errors:
```typescript
try {
  const result = await generateFlowchart(text);
} catch (error) {
  if (error.message.includes('503')) {
    // Show user-friendly message
    alert('Service is busy. Please try again in 2 minutes.');
  }
}
```

## 🔍 Debugging Checklist

When things don't work, check:

- [ ] API key is set in `.env` file
- [ ] API key starts with `AIzaSy`
- [ ] No spaces or quotes in the key
- [ ] `.env` file is in project root (not in `src/`)
- [ ] Dev server was restarted after adding `.env`
- [ ] Internet connection is working
- [ ] Browser console shows no CORS errors
- [ ] Trying during off-peak hours
- [ ] Not hitting rate limits (too many requests)

## 📚 Additional Resources

### Official Documentation
- [Gemini API Docs](https://ai.google.dev/tutorials/rest_quickstart)
- [Error Code Reference](https://ai.google.dev/api/rest/v1beta/GenerateContentResponse)
- [Rate Limits Guide](https://ai.google.dev/models/gemini)

### Get Help
- [Google AI Studio](https://aistudio.google.com/)
- [Community Forum](https://discuss.ai.google.dev/)
- Check browser console for detailed error logs

## 🚀 Pro Tips

### Tip 1: Use Local Fallbacks
When API fails, show cached/sample content instead of blank screen.

### Tip 2: Show Loading States
Let users know the app is working:
```
"Generating... This may take 10-15 seconds"
"Retrying... (Attempt 2/3)"
```

### Tip 3: Cache Results
Don't regenerate the same content multiple times. Save results locally.

### Tip 4: Monitor Usage
Track your API usage at [Google Cloud Console](https://console.cloud.google.com/).

## ⚡ Quick Fixes Summary

| Problem | Quick Fix |
|---------|-----------|
| 503 Error | Wait 2-5 minutes, automatic retry active |
| API Key Invalid | Regenerate key at AI Studio |
| Too Many Requests | Wait 1 minute between requests |
| Slow Response | Use `gemini-flash` instead of `gemini-pro` |
| Free Tier Limits | Upgrade to paid tier (instant fix) |

## 🎯 Your Specific Issue

Based on your error log, here's what happened:

```
POST .../gemini-flash-latest:generateContent?key=AQ.Ab8RN...
503 (Service Unavailable)
```

**Your API key looks incomplete/incorrect!**

✅ **Valid format:** `AIzaSyAb8RN6J5xACCk8HQGVTgszFEqS6EswMTg0x...` (starts with `AIzaSy`)
❌ **Your key:** `AQ.Ab8RN...` (wrong prefix)

### Action Required:
1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Create a new API key
3. Copy the FULL key (should be ~39 characters, starts with `AIzaSy`)
4. Update `.env` file:
   ```env
   VITE_GEMINI_API_KEY=AIzaSy_your_full_key_here
   ```
5. Restart dev server: `npm run dev`

---

**Last Updated:** December 2026  
**Status:** Automatic retry logic implemented ✅  
**Recommended Action:** Verify API key format and upgrade to paid tier for best experience

