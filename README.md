# Stickman Studio

Stickman Studio turns a topic into a narrated, storyboarded vertical animated
short. It combines AI-generated scripts, Kokoro JS or Gemini narration, word
timing, a Remotion/Three.js stick-figure renderer, and a background job status
panel.

The renderer uses original procedural 3D scenes inspired by the animation style
of the supplied sample videos. It does not include or reuse sample footage.
Exports are portrait **720 × 1280 at 30 FPS**.

## What it does

1. Enter a topic in the Studio and choose a script provider/model and narration
   engine.
2. Generate a short script and metadata with OpenRouter or OpenAI.
3. Generate narration with Kokoro JS (local CPU inference) or Gemini TTS.
4. Create word timings and a scene plan. The selected AI provider directs the
   storyboard; a deterministic director is used if that request fails.
5. Render a silent video with the Stick3D Remotion/Three.js engine, then mux the
   narration and verify the exported dimensions and frame rate.
6. Follow progress in the dashboard. The job ID is retained in browser storage
   so the status can be restored after a page reload.

The UI currently includes a Studio dashboard and a new-production dialog; some
project cards and timeline content are illustrative dashboard content.

## Requirements

- Node.js 20.9 or newer and npm.
- A Chromium-compatible browser for Remotion rendering. Remotion may download
  its browser on first use if one is not already available.
- API credentials for the providers you intend to use.
- Enough memory and CPU for local speech synthesis and video rendering.

Rendering is CPU-intensive and may take several minutes per short. This app
stores job state and generated media on the local filesystem, so use a
persistent Node.js host for production. The current background-job and file
storage implementation is not a distributed queue or shared object store and
is not suitable for ephemeral/serverless instances without replacing those
parts.

## Install and run

Install the web app and the renderer's separate dependencies:

```bash
npm ci
npm --prefix stick3d-studio/engine ci
```

Create local environment configuration:

```bash
cp .env.example .env.local
```

Add credentials for the provider(s) you will use, then start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Restart the development
server after changing environment variables.

The root `npm install` command can be used instead of `npm ci` when intentionally
updating the root dependency lockfile. The Remotion engine has its own
`package.json` and lockfile, so install it separately.

## Environment variables

`.env.example` lists the main settings. Keep real credentials in `.env.local`
or your deployment's secret manager; never commit them or expose them to
browser-side code.

### Script and storyboard providers

The provider/model selectors appear in the new-production dialog.

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | Required for OpenRouter script and storyboard generation and model discovery. |
| `OPENROUTER_BASE_URL` | OpenRouter-compatible API base URL; defaults to `https://openrouter.ai/api/v1`. |
| `OPENROUTER_DEFAULT_MODEL` | Default OpenRouter model; defaults to `openrouter/free`. |
| `OPENAI_API_KEY` | Required when OpenAI is selected. |
| `OPENAI_PROMPT_ID` | Required OpenAI Responses API prompt ID. |
| `OPENAI_PROMPT_VERSION` | Saved prompt version; defaults to `1`. |
| `OPENAI_BASE_URL` | OpenAI-compatible base URL; defaults to `https://api.openai.com/v1`. |
| `OPENAI_SCRIPT_MODEL` | Model used for OpenAI storyboard generation; defaults to `gpt-4o-mini`. |
| `SCRIPT_PROVIDER` | Default provider in the dialog: `openrouter` (default) or `openai`. |

OpenRouter's model list is loaded from its live catalog and filtered to models
whose prompt and completion prices are both reported as zero. The catalog can
change; `openrouter/free` lets OpenRouter choose a currently available free
model. OpenAI script generation uses the configured Responses API prompt;
OpenAI storyboard direction uses the Chat Completions API and
`OPENAI_SCRIPT_MODEL`.

The generated script request targets a short, natural spoken English
documentary-style script. If storyboard generation fails or returns an
unusable plan, generation continues with the local deterministic storyboard
director.

### Narration providers

| Variable | Purpose |
| --- | --- |
| `TTS_PROVIDER` | Default narration engine: `kokoro` (default) or `gemini`. |
| `KOKORO_MODEL_ID` | Kokoro ONNX model; defaults to `onnx-community/Kokoro-82M-v1.0-ONNX`. |
| `KOKORO_VOICE` | Kokoro voice; defaults to `am_michael`. |
| `KOKORO_DTYPE` | Kokoro inference precision; defaults to `q8`. |
| `GEMINI_API_KEY` | Required when Gemini TTS is selected. |
| `GEMINI_TTS_MODEL` | Gemini speech model; defaults to `gemini-3.8-flash-lite-tts`. |
| `GEMINI_TTS_VOICE` | Gemini prebuilt voice; defaults to `Riko`. |
| `GEMINI_TTS_STYLE` | Optional narration style instruction. |

Kokoro runs locally on CPU and downloads/loads its model and voice assets when
first used; this can require extra startup time, memory, and disk space. Gemini
TTS makes a request to Google's Generative Language API. Availability of model
IDs, voices, and features depends on the provider account and API access.

### Optional word alignment

The app can use the optional local alignment tools under
`aitrends-2d-studio/.venv` when that virtual environment and its
`tools/transcribe.py` script are present. `ALIGN_MODEL` chooses the alignment
model and defaults to `base`. If the optional aligner is unavailable or fails,
the app estimates word timings from the narration duration instead.

## Generation status and files

The dashboard reports these stages:

- Script generation
- Narration
- Storyboard and caption timing
- Vertical video rendering (including renderer frame progress)
- Export verification
- Completion or failure

Each job writes its artifacts to `public/projects/<job-id>/`, including the
generated script, narration audio, storyboard JSON, silent render, and final
MP4. The completed result links to the video, audio, and storyboard. Job status
JSON is stored in `.data/studio-jobs/`. Both locations are ignored by Git.

These are local filesystem paths, not durable storage. Back them up or replace
them with persistent shared storage before deploying across multiple workers.
The framework's background callback does not provide a durable queue; host
process restarts, serverless execution limits, and multiple application
instances can interrupt or lose job progress.

## Renderer and visual design

The separate Remotion project lives in `stick3d-studio/engine/`. It provides
the Story composition and reusable Three.js characters, sets, props, lighting,
camera, transitions, and captions. The app builds a storyboard from the script
and narration timing, passes it to that composition, renders a silent H.264
master, then muxes the narration and checks the final video.

To try a renderer still independently:

```bash
cd stick3d-studio/engine
npx remotion still src/index.ts Story /tmp/stickman-story.png --frame=0
```

For renderer and style guidance, see
[`stick3d-studio/MASTER-PROMPT.md`](stick3d-studio/MASTER-PROMPT.md),
[`stick3d-studio/rules/STYLE-SPEC.md`](stick3d-studio/rules/STYLE-SPEC.md), and
[`stick3d-studio/rules/QUALITY-CHECKLIST.md`](stick3d-studio/rules/QUALITY-CHECKLIST.md).
The production brief for the web app is in [`todo.md`](todo.md).

## API routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/studio/models` | `GET` | Returns default providers and available OpenRouter free models. |
| `/api/studio/generate` | `POST` | Starts a background generation job. Accepts `topic`, `provider`, `model`, and `ttsProvider`; returns a job ID. |
| `/api/studio/jobs/[jobId]` | `GET` | Returns job status, progress, any error, and the completed result. |

## Development checks

```bash
npm run lint
npm run build
```

The production build checks the Next.js app. To verify the Remotion engine
independently, install its dependencies as above and render a still or test
composition.

## Troubleshooting

- **Renderer dependencies missing:** run
  `npm --prefix stick3d-studio/engine ci` from the repository root.
- **Kokoro voice/model file missing:** ensure the configured model and voice
  assets have downloaded successfully and that the server has write access to
  its model cache. The production Next.js config includes Kokoro voice binaries
  and FFmpeg in tracing for the generation route.
- **OpenRouter model list is empty:** verify `OPENROUTER_API_KEY`, network
  access, and the provider response. The `openrouter/free` option may still be
  available even when catalog discovery is unavailable.
- **Gemini narration fails:** verify the key, model/voice availability, quota,
  and account access for the Generative Language API.
- **Generation fails after a deployment or restart:** check whether the host
  supports long-running Node work and persistent local files. The current job
  runner and output paths are filesystem-backed.
- **Render is slow:** this is expected on CPU-only machines. The app's current
  Stick3D composition renders at 720 × 1280, 30 FPS.

## Project layout

```text
app/
  api/studio/       Generation, model discovery, and job status routes
  page.tsx          Studio dashboard and generation controls
lib/
  story-director.ts Word timing, storyboard planning, and fallback director
  stick-render.ts   Remotion rendering and audio muxing
  studio-jobs.ts    Filesystem-backed generation job state
stick3d-studio/
  engine/           Remotion and Three.js renderer
  rules/            Visual style and production quality guidance
public/projects/    Generated media (ignored by Git)
.data/studio-jobs/  Job status data (ignored by Git)
```
