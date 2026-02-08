# Briefly

**Your Commute, Reimagined.**

Briefly is a modern web application that transforms articles, URLs, and text content into personalized, radio-style audio briefings. Powered by Google's Gemini 3 and Gemini 2.5 models, it acts as an intelligent "commute companion," converting your daily reading list into an engaging audio show tailored to your preferred vibe.

## Features

*   **Multi-Modal Input:**
    *   **URL Processing:** Paste a link to any news article. **Briefly** uses **Gemini 3 Flash** with Google Search Grounding to read, scrape, and summarize the latest content from the web.
    *   **Text Input:** Paste raw text directly for instant summarization.
*   **AI Script Generation:**
    *   Generates cohesive, transition-smooth scripts using **Gemini 3 Flash**.
    *   **Custom Personas:** Choose the "vibe" of your news anchor (e.g., Professional Anchor, Tech Vlogger, Aristocrat, Sports Caster).
*   **High-Fidelity Audio:**
    *   Utilizes **Gemini 2.5 Flash TTS** for extremely natural-sounding speech.
    *   Multiple voice options (Fenrir, Puck, Kore, Zephyr, Charon).
*   **Modern UI/UX:**
    *   "Glassmorphism" design aesthetic with mesh gradients and blurring.
    *   **Audio Visualizer:** A real-time, canvas-based frequency visualizer that reacts to the audio playback.
    *   Interactive bottom-sheet player.

## Tech Stack

*   **Frontend:** [React 19](https://react.dev/)
*   **Language:** [TypeScript](https://www.typescriptlang.org/)
*   **Styling:** [Tailwind CSS](https://tailwindcss.com/)
*   **AI SDK:** [@google/genai](https://www.npmjs.com/package/@google/genai)
*   **Audio:** Native Web Audio API (for PCM decoding and visualization)

## Getting Started

### Prerequisites

*   Node.js (v18 or higher recommended)
*   A Google AI Studio API Key

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/your-username/briefly.git
    cd briefly
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Configure Environment Variables**
    Create a `.env` file in the root directory and add your Google Gemini API key:
    ```env
    API_KEY=your_google_ai_studio_api_key_here
    ```
    *Note: Ensure your API key has access to `gemini-3-flash-preview` and `gemini-2.5-flash-preview-tts`.*

4.  **Run the development server**
    ```bash
    npm run dev
    ```
