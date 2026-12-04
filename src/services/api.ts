// Environment variables for API keys
export const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";
export const GEMINI_API_URL = import.meta.env.VITE_GEMINI_API_URL || "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent";
export const RAPID_API_KEY = import.meta.env.VITE_RAPID_API_KEY || "";

import { supabase } from '@/integrations/supabase/client';
import {
  FlashcardItem,
  NotesItem,
  QuizQuestion,
  QuizSession,
  Participant
} from '@/types/quizTypes';

// Candidate models in order of stability and performance
const STABLE_GEMINI_MODELS = [
  "gemini-flash-latest"
];

// Helper to make resilient Gemini API calls with automatic model fallbacks
export const callGeminiAPI = async (prompt: string): Promise<string> => {
  let lastError: any = null;

  for (const model of STABLE_GEMINI_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ]
        })
      });

      const data = await response.json();

      if (response.ok && data.candidates?.[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text;
      }

      lastError = new Error(data.error?.message || `Model ${model} returned status ${response.status}`);
      console.warn(`Model ${model} warning (${response.status}):`, data.error?.message || response.statusText);
    } catch (err) {
      lastError = err;
      console.warn(`Fetch error for model ${model}:`, err);
    }
  }

  throw lastError || new Error("Failed to communicate with Gemini API across all candidate models.");
};

// Helper to safely extract and parse JSON from AI responses
export const safeParseJSON = <T>(text: string, fallback: T): T => {
  if (!text) return fallback;

  // Clean markdown block wrappers if present
  let cleanText = text.trim();
  if (cleanText.startsWith('```')) {
    cleanText = cleanText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  // 1. Try direct parse
  try {
    return JSON.parse(cleanText);
  } catch (_) { }

  // 2. Try extracting JSON array [ ... ]
  const arrayStart = cleanText.indexOf('[');
  const arrayEnd = cleanText.lastIndexOf(']');
  if (arrayStart !== -1 && arrayEnd > arrayStart) {
    try {
      return JSON.parse(cleanText.substring(arrayStart, arrayEnd + 1));
    } catch (e) {
      console.warn("Array JSON extraction failed:", e);
    }
  }

  // 3. Try extracting JSON object { ... }
  const objStart = cleanText.indexOf('{');
  const objEnd = cleanText.lastIndexOf('}');
  if (objStart !== -1 && objEnd > objStart) {
    try {
      return JSON.parse(cleanText.substring(objStart, objEnd + 1));
    } catch (e) {
      console.warn("Object JSON extraction failed:", e);
    }
  }

  return fallback;
};

// Function to generate quiz questions from text
export const generateQuiz = async (text: string, numQuestions: number = 5): Promise<QuizQuestion[]> => {
  const prompt = `Generate ${numQuestions} multiple-choice quiz questions based on the following content. 
Format your response as a JSON array of objects, where each object has these properties:
- "id": a unique string identifier
- "question": the question text
- "options": an array of 4 possible answer choices
- "correctAnswer": the correct answer (must be one of the options)

Keep questions clear and focused. Content: ${text}`;

  const generatedText = await callGeminiAPI(prompt);
  const questions = safeParseJSON<any[]>(generatedText, []);

  if (Array.isArray(questions) && questions.length > 0) {
    return questions.map((question: any, index: number) => ({
      ...question,
      id: question.id || `question-${Date.now()}-${index}`,
      question: question.question || `Question ${index + 1}`,
      options: Array.isArray(question.options) ? question.options : ["Option A", "Option B", "Option C", "Option D"],
      correctAnswer: question.correctAnswer || (question.options ? question.options[0] : "Option A")
    }));
  }

  throw new Error("Gemini API did not return valid quiz data.");
};

// Function to generate flashcards from text
export const generateFlashcards = async (text: string): Promise<FlashcardItem[]> => {
  const prompt = `Generate 5-10 flashcards based on the following content. Extract the most important concepts and key points. Format your response as a JSON array of objects with "question" (or "front") and "answer" (or "back") keys. Keep questions focused and concise. Text: ${text}`;

  const generatedText = await callGeminiAPI(prompt);
  const flashcards = safeParseJSON<any[]>(generatedText, []);

  if (Array.isArray(flashcards) && flashcards.length > 0) {
    return flashcards.map((card: any, index: number) => ({
      id: `card-${Date.now()}-${index}`,
      question: card.question || card.front || card.concept || `Concept ${index + 1}`,
      answer: card.answer || card.back || card.definition || "Key detail regarding this topic.",
    }));
  }

  throw new Error("Gemini API did not return valid flashcards data.");
};

// Function to generate study notes from text
export const generateNotes = async (text: string): Promise<NotesItem[]> => {
  const prompt = `Create concise summary notes based on the following content. Format your response as a JSON array of objects with "title" and "content" keys. Break down the content into 3-5 main topics or concepts. Text: ${text}`;

  const generatedText = await callGeminiAPI(prompt);
  const notes = safeParseJSON<any[]>(generatedText, []);

  if (Array.isArray(notes) && notes.length > 0) {
    return notes.map((note: any, index: number) => ({
      id: `note-${Date.now()}-${index}`,
      title: note.title || `Topic ${index + 1}`,
      content: note.content || note.summary || "",
    }));
  }

  throw new Error("Gemini API did not return valid notes data.");
};

// Function to generate keywords/key points from text for use in flashcards and flowcharts
export const generateKeyPoints = async (text: string): Promise<string[]> => {
  const prompt = `Extract 5-8 key points from the following content. Format your response as a JSON array of strings. Text: ${text}`;

  const generatedText = await callGeminiAPI(prompt);
  const points = safeParseJSON<string[]>(generatedText, []);

  if (Array.isArray(points) && points.length > 0) {
    return points;
  }

  throw new Error("Gemini API did not return valid key points.");
};

// Create a new quiz session
export const createQuizSession = async (title: string, questions: QuizQuestion[]): Promise<QuizSession> => {
  const sessionId = `quiz-${Date.now()}`;

  const session: QuizSession = {
    id: sessionId,
    title,
    questions,
    participants: [],
    createdAt: new Date(),
  };

  // Store in Supabase
  try {
    const { error } = await supabase
      .from('quizzes')
      .insert({
        id: sessionId,
        title: session.title,
        questions: JSON.stringify(session.questions),
        created_at: session.createdAt.toISOString()
      });

    if (error) {
      console.error('Error saving quiz to Supabase:', error);
      throw error;
    }
  } catch (error) {
    console.error('Failed to store quiz in Supabase:', error);
    throw error;
  }

  return session;
};

// Get a quiz session by ID
export const getQuizSession = async (id: string): Promise<QuizSession | undefined> => {
  try {
    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching quiz from Supabase:', error);
      return undefined;
    }

    if (data) {
      return {
        id: data.id,
        title: data.title,
        questions: JSON.parse(data.questions as string),
        participants: await getParticipants(data.id),
        createdAt: new Date(data.created_at as string)
      };
    }

    return undefined;
  } catch (error) {
    console.error('Failed to fetch quiz from Supabase:', error);
    return undefined;
  }
};

// Get participants for a quiz
const getParticipants = async (quizId: string): Promise<Participant[]> => {
  try {
    const { data, error } = await supabase
      .from('participants')
      .select('*')
      .eq('quiz_id', quizId);

    if (error) {
      console.error('Error fetching participants from Supabase:', error);
      return [];
    }

    return data.map(p => ({
      id: p.id,
      name: p.name,
      score: p.score || 0,
      answers: p.answers ? p.answers as Record<string, string> : {}
    }));
  } catch (error) {
    console.error('Failed to fetch participants from Supabase:', error);
    return [];
  }
};

// Add a participant to a quiz session
export const addParticipant = async (quizId: string, name: string): Promise<Participant | null> => {
  try {
    const { data, error } = await supabase
      .from('participants')
      .insert({
        quiz_id: quizId,
        name: name,
        score: 0,
        answers: {}
      })
      .select()
      .single();

    if (error) {
      console.error('Error adding participant to Supabase:', error);
      return null;
    }

    if (data) {
      return {
        id: data.id,
        name: data.name,
        score: data.score || 0,
        answers: data.answers ? data.answers as Record<string, string> : {}
      };
    }

    return null;
  } catch (error) {
    console.error('Error adding participant:', error);
    return null;
  }
};

// Submit an answer for a participant
export const submitAnswer = async (
  quizId: string,
  participantId: string,
  questionId: string,
  answer: string
): Promise<boolean> => {
  try {
    // Get the current participant
    const { data: participant, error: fetchError } = await supabase
      .from('participants')
      .select('*')
      .eq('id', participantId)
      .single();

    if (fetchError || !participant) {
      console.error('Error fetching participant:', fetchError);
      return false;
    }

    // Get the quiz to check the correct answer
    const { data: quiz, error: quizError } = await supabase
      .from('quizzes')
      .select('questions')
      .eq('id', quizId)
      .single();

    if (quizError || !quiz) {
      console.error('Error fetching quiz:', quizError);
      return false;
    }

    // Find the question and check if the answer is correct
    const questions = JSON.parse(quiz.questions as string) as QuizQuestion[];
    const question = questions.find((q) => q.id === questionId);
    if (!question) {
      console.error('Question not found');
      return false;
    }

    // Update participant's answers
    const answers = participant.answers ? { ...(participant.answers as Record<string, string>) } : {};
    answers[questionId] = answer;

    // Calculate new score
    let score = participant.score || 0;
    if (answer === question.correctAnswer) {
      score += 1;
    }

    // Update the participant
    const { error: updateError } = await supabase
      .from('participants')
      .update({
        answers: answers,
        score: score
      })
      .eq('id', participantId);

    if (updateError) {
      console.error('Error updating participant:', updateError);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error submitting answer:', error);
    return false;
  }
};

// Get leaderboard for a session
export const getLeaderboard = async (quizId: string): Promise<Participant[]> => {
  try {
    const { data, error } = await supabase
      .from('participants')
      .select('*')
      .eq('quiz_id', quizId)
      .order('score', { ascending: false });

    if (error) {
      console.error('Error fetching leaderboard from Supabase:', error);
      return [];
    }

    return data.map(p => ({
      id: p.id,
      name: p.name,
      score: p.score || 0,
      answers: p.answers ? p.answers as Record<string, string> : {}
    }));
  } catch (error) {
    console.error('Error getting leaderboard:', error);
    return [];
  }
};
