# Stickman Studio

An audio-first production workspace for creating original 9:16 animated educational Shorts.

## Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## AI configuration

Copy `.env.example` to `.env.local`, add your API key, and optionally change the script, TTS, base URL, or voice:

```bash
cp .env.example .env.local
```

The app uses server-side script generation and offers local Kokoro JS or Gemini TTS narration, so API credentials are never exposed to the browser. Kokoro downloads the configured ONNX model and voice data on first use and runs locally on CPU. Restart `npm run dev` after changing environment variables.

## Script providers

The new-project dialog supports OpenRouter and OpenAI-compatible script providers.

- OpenRouter is the default and discovers free models from the OpenRouter catalog dynamically.
- Set `OPENROUTER_API_KEY` for OpenRouter script generation.
- Set `SCRIPT_PROVIDER=openrouter` or `SCRIPT_PROVIDER=openai` if you want to change the default.
- Set `OPENROUTER_DEFAULT_MODEL=openrouter/free` or select another free model in the dialog.
- OpenAI uses the Responses API and a saved prompt configured with `OPENAI_PROMPT_ID` and optional `OPENAI_PROMPT_VERSION`.
- OpenRouter uses Chat Completions and supports its live-discovered free models.
- Select Kokoro JS or Gemini TTS in the new-project dialog. Gemini uses `GEMINI_API_KEY`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE`, and optional `GEMINI_TTS_STYLE`.

## Validation

```bash
npm run lint
npm run build
```

The Stickman production specification is in `todo.md`. The application provides project overview, live preview, shot timeline, and new-project controls.

Video generation runs as a background job. The dashboard polls and shows progress through script writing, narration, captions/timeline, vertical rendering, final verification, and completion. Active job IDs are restored after a page reload; job state is stored in the ignored `.data/studio-jobs` directory, and rendered files are stored under ignored `public/projects`.
