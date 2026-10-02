import { RAPID_API_KEY } from "./api";

export interface YouTubeTranscript {
  text: string;
  videoId: string;
  videoTitle: string;
}

export const extractYouTubeTranscript = async (videoUrl: string): Promise<YouTubeTranscript> => {
  try {
    // Extract video ID from URL
    const videoId = extractVideoId(videoUrl);
    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }

    const targetUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const apiUrl = `https://youtube-transcript3.p.rapidapi.com/api/transcript-with-url?lang=en&flat_text=true&url=${encodeURIComponent(targetUrl)}`;

    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'x-rapidapi-host': 'youtube-transcript3.p.rapidapi.com',
        'x-rapidapi-key': RAPID_API_KEY,
        'x-rapidapi-ua': 'RapidAPI-Playground',
      },
    });

    if (!response.ok) {
      throw new Error(`RapidAPI YouTube Transcript request failed with status: ${response.status}`);
    }

    const data = await response.json();
    let transcriptText = "";

    if (typeof data.transcript === 'string') {
      transcriptText = data.transcript;
    } else if (typeof data.content === 'string') {
      transcriptText = data.content;
    } else if (Array.isArray(data.segments)) {
      transcriptText = data.segments.map((segment: any) => segment.text || segment.content || '').join(' ');
    } else if (typeof data === 'string') {
      transcriptText = data;
    } else {
      transcriptText = JSON.stringify(data);
    }

    // Clean up transcript: remove excessive whitespace, trim, etc.
    transcriptText = transcriptText.replace(/\s+/g, ' ').trim();

    return {
      text: transcriptText,
      videoId,
      videoTitle: data.title || "YouTube Video",
    };
  } catch (error) {
    console.error("Error extracting YouTube transcript:", error);
    throw error;
  }
};

// Extract video ID from various YouTube URL formats
export function extractVideoId(url: string): string {
  const match = url.match(/(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?v=([\w-]+)/) ||
                url.match(/(?:https?:\/\/)?(?:www\.)?youtu\.be\/([\w-]+)/);
  return match ? match[1] : "";
}
