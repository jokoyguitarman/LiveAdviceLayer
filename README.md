# Live Advice Layer

A real-time meeting advisor that runs as an always-on-top overlay on your desktop. It captures audio from your calls/meetings, transcribes the conversation using OpenAI Whisper, and suggests responses you can use — powered by GPT-4o-mini.

## Features

- **Always-on-top overlay** — stays visible over your meeting app (Zoom, Teams, Google Meet, etc.)
- **System audio capture** — listens to what others are saying through your speakers/headphones
- **Microphone capture** — can also capture your own voice or use any connected audio device
- **Real-time transcription** — audio is chunked into 5-second segments and sent to OpenAI Whisper
- **AI-powered suggestions** — GPT-4o-mini analyzes the conversation and suggests 2-3 things you could say next
- **Click to copy** — click any suggestion to copy it to your clipboard
- **Meeting context** — optionally describe the meeting type so suggestions are more relevant
- **Draggable & resizable** — position the overlay wherever you want

## Prerequisites

- **Node.js** 18 or later
- **OpenAI API key** with access to Whisper and GPT-4o-mini

## Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure your API key:**

   Open `.env` and replace the placeholder with your actual OpenAI API key:

   ```
   OPENAI_API_KEY=sk-your-actual-key-here
   ```

3. **Run in development mode:**

   ```bash
   npm run electron:dev
   ```

   This starts both the Vite dev server and the Electron app.

4. **Build for production:**

   ```bash
   npm run electron:build
   ```

## Usage

1. Launch the app — it appears as a floating dark overlay panel
2. Select your audio source from the dropdown (system audio or a specific microphone)
3. Optionally set meeting context (e.g., "Sales call with Acme Corp about renewal")
4. Click **Start** to begin listening
5. The transcript panel fills with real-time speech-to-text
6. Suggested responses appear below — click any suggestion to copy it to clipboard
7. Click **Stop** when the meeting ends

## Cost

- **Whisper**: ~$0.006/minute (~$0.36/hour)
- **GPT-4o-mini**: ~$0.05-0.15/hour depending on conversation density
- **Total**: roughly $0.40-0.50 per hour of active use

## Architecture

```
Audio Input → 5s chunks → Whisper API → Transcript Buffer → GPT-4o-mini → Suggestions UI
```

- Audio is captured via the Web Audio API / MediaRecorder in the Electron renderer
- Chunks are sent to the main process via IPC, which calls the OpenAI API
- The API key never leaves the main process (security via context isolation)

## Troubleshooting

- **No audio devices listed**: Make sure you've granted microphone permission when prompted
- **System audio not working**: Select a screen source from the dropdown — Electron's desktopCapturer captures the audio from that screen's output
- **API errors**: Verify your OpenAI API key is valid and has credits
- **Overlay not staying on top**: Click the pin button to re-enable always-on-top
