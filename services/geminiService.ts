import { GoogleGenAI, Modality, Type } from "@google/genai";
import { Article, SummaryResult, VoiceName } from "../types.ts";

const API_KEY = process.env.API_KEY || '';

// Initialize client
const ai = new GoogleGenAI({ apiKey: API_KEY });

/**
 * Step 1: Pre-process articles.
 * If an article is a URL, use Gemini with Google Search to read/summarize it.
 * If it's text, use as is.
 */
export const processArticles = async (articles: Article[]): Promise<string[]> => {
  if (!API_KEY) throw new Error("API Key is missing");

  const processingPromises = articles.map(async (article) => {
    if (article.type === 'text') {
      return article.content;
    } else {
      // It's a URL
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview', // Good for search grounding
          contents: `Please read the article at the following URL and provide a comprehensive summary of its content, preserving key details, names, and quotes. URL: ${article.content}`,
          config: {
            tools: [{ googleSearch: {} }],
          }
        });
        
        const text = response.text;
        if (!text) return `[Failed to retrieve content for URL: ${article.content}]`;
        
        return `[Source: ${article.content}]\nSummary: ${text}`;
      } catch (error) {
        console.error(`Error processing URL ${article.content}:`, error);
        return `[Error reading URL: ${article.content}]`;
      }
    }
  });

  return Promise.all(processingPromises);
};

/**
 * Step 2: Summarize the articles into a cohesive news script.
 */
export const generateNewsScript = async (
  articleContents: string[],
  persona: string
): Promise<SummaryResult> => {
  if (!API_KEY) throw new Error("API Key is missing");

  const combinedText = articleContents.map((a, i) => `--- ARTICLE ${i + 1} ---\n${a}`).join('\n\n');

  const prompt = `
    You are a professional news anchor with a ${persona} personality.
    
    Task:
    Read the following provided articles (some might be summaries of URLs) and write a cohesive, engaging radio-style news briefing script.
    
    Requirements:
    1. Start with a catchy hook or greeting appropriate for the persona.
    2. Seamlessly transition between topics.
    3. Keep it concise (approx. 200-300 words).
    4. Do not read the articles verbatim; summarize the key points naturally.
    5. End with a sign-off.
    
    Input Content:
    ${combinedText}
  `;

  // We ask for JSON to get a headline and the script separately
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING, description: "A catchy title for this news segment" },
          script: { type: Type.STRING, description: "The full spoken script for the news anchor" }
        },
        required: ["headline", "script"]
      }
    }
  });

  const jsonText = response.text || "{}";
  try {
    const data = JSON.parse(jsonText);
    return {
      headline: data.headline || "Daily Briefing",
      script: data.script || "Could not generate script."
    };
  } catch (e) {
    console.error("JSON Parse error", e);
    // Fallback if JSON fails
    return {
      headline: "Daily Update",
      script: response.text || "Error generating summary."
    };
  }
};

/**
 * Step 3: Convert the text script to audio.
 */
export const generateSpeech = async (
  text: string,
  voiceName: VoiceName
): Promise<string> => {
  if (!API_KEY) throw new Error("API Key is missing");

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName }
        }
      }
    }
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  
  if (!base64Audio) {
    throw new Error("No audio data received from Gemini.");
  }

  return base64Audio;
};
