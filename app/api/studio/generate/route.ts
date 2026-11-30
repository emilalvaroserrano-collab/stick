import ffmpegPath from "ffmpeg-static";
import { KokoroTTS, type GenerateOptions } from "kokoro-js";
import sharp from "sharp";
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { after, NextRequest, NextResponse } from "next/server";
import {
  createGenerationJob,
  updateGenerationJob,
  type GenerationResult,
  type GenerationStage,
} from "@/lib/studio-jobs";
import { buildShotPlan, makeShotSvg } from "@/lib/story-visuals";

const execFileAsync = promisify(execFile);
let kokoroTts: KokoroTTS | null = null;

async function getKokoroTts() {
  if (!kokoroTts) {
    kokoroTts = await KokoroTTS.from_pretrained(
      process.env.KOKORO_MODEL_ID ?? "onnx-community/Kokoro-82M-v1.0-ONNX",
      {
        dtype: (process.env.KOKORO_DTYPE as "fp32" | "fp16" | "q8" | "q4" | "q4f16") ?? "q8",
        device: "cpu",
      },
    );
  }
  return kokoroTts;
}

type ScriptResult = {
  title: string;
  description: string;
  hashtags: string[];
  script: string;
};

function assTimestamp(seconds: number) {
  const hundredths = Math.round(seconds * 100);
  const h = Math.floor(hundredths / 36000);
  const m = Math.floor((hundredths % 36000) / 6000);
  const s = Math.floor((hundredths % 6000) / 100);
  const cs = hundredths % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function chunkWords(text: string, wordsPerChunk = 2) {
  const words = text.trim().split(/\s+/);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(" "));
  }
  return chunks;
}

function escAss(text: string) {
  return text.replaceAll("{", "\\{").replaceAll("}", "\\}").replaceAll("\n", " ");
}

async function postJson(url: string, apiKey: string, body: unknown, extraHeaders?: Record<string, string>) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`AI provider request failed (${response.status}): ${detail}`);
  }
  return response;
}

function parseDuration(stderr: string) {
  const match = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function pcmToWav(pcm: Buffer, sampleRate: number) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function synthesizeWithGemini(text: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in .env.local.");
  }

  const model = process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-lite-tts";
  const voice = process.env.GEMINI_TTS_VOICE ?? "Riko";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [{
            text: `## Transcript:\n${text}`,
            speechMetadata: {
              style: process.env.GEMINI_TTS_STYLE ??
                "Rich, velvety, unhurried documentary narration with natural pacing.",
            },
          }],
        }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          temperature: 1,
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
        },
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Gemini TTS request failed (${response.status}): ${await response.text()}`);
  }

  const streamText = await response.text();
  const audioChunks: Buffer[] = [];
  let mimeType = "audio/pcm;rate=24000";
  for (const line of streamText.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    const event = JSON.parse(data) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { data?: string; mimeType?: string };
          }>;
        };
      }>;
    };
    for (const part of event.candidates?.[0]?.content?.parts ?? []) {
      if (!part.inlineData?.data) continue;
      mimeType = part.inlineData.mimeType ?? mimeType;
      audioChunks.push(Buffer.from(part.inlineData.data, "base64"));
    }
  }

  if (audioChunks.length === 0) {
    throw new Error("Gemini TTS response did not contain audio data.");
  }

  const audio = Buffer.concat(audioChunks);
  if (mimeType.toLowerCase().includes("wav")) return audio;
  const sampleRate = Number(mimeType.match(/rate=(\d+)/i)?.[1] ?? 24000);
  return pcmToWav(audio, sampleRate);
}

type GenerationOptions = {
  topic: string;
  provider: "openai" | "openrouter";
  model: string;
  ttsProvider: "kokoro" | "gemini";
};

type StageReporter = (
  stage: GenerationStage,
  progress: number,
  message: string,
) => Promise<void>;

async function generateProject(
  jobId: string,
  options: GenerationOptions,
  report: StageReporter,
): Promise<GenerationResult> {
  const { topic, provider, model, ttsProvider } = options;
  await report("script", 8, "Writing and structuring the script.");

  const apiKey = provider === "openrouter"
    ? process.env.OPENROUTER_API_KEY
    : process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(provider === "openrouter"
      ? "OPENROUTER_API_KEY is not configured."
      : "OPENAI_API_KEY is not configured.");
  }

  const baseUrl = (provider === "openrouter"
    ? process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1"
    : process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  let rawScript: string;
  if (provider === "openai") {
    const promptId = process.env.OPENAI_PROMPT_ID;
    if (!promptId) throw new Error("OPENAI_PROMPT_ID is not configured.");

    const response = await postJson(`${baseUrl}/responses`, apiKey, {
      service_tier: "default",
      prompt: {
        id: promptId,
        version: process.env.OPENAI_PROMPT_VERSION ?? "1",
      },
      input: [{
        role: "user",
        content: [{
          type: "input_text",
          text: `Create a Stickman Studio short about: ${topic}. Return title, description, hashtags, and script as JSON.`,
        }],
      }],
      reasoning: { mode: "standard", summary: "auto" },
      store: true,
      include: ["reasoning.encrypted_content", "web_search_call.action.sources"],
    });
    const responseBody = await response.json() as {
      output_text?: string;
      output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
    };
    rawScript = responseBody.output_text ??
      responseBody.output?.flatMap((item) => item.content ?? [])
        .find((content) => content.type === "output_text")?.text ??
      "{}";
  } else {
    const scriptModel = model || process.env.OPENROUTER_DEFAULT_MODEL || "openrouter/free";
    const response = await postJson(`${baseUrl}/chat/completions`, apiKey, {
      model: scriptModel,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a factual short-form animated documentary director. Return only valid JSON. Never invent facts or statistics. For fictional or speculative subjects, clearly label the premise. The script must be natural spoken English, 115-125 words, 55-59 seconds, and end with a clear payoff.",
        },
        {
          role: "user",
          content: `Create a Stickman Studio short about: ${topic}. Include title, description, hashtags, and script. JSON keys: title, description, hashtags, script.`,
        },
      ],
    }, {
      "HTTP-Referer": "http://localhost:3000",
      "X-Title": "Stickman Studio",
    });
    const completion = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    rawScript = completion.choices?.[0]?.message?.content ?? "{}";
  }

  let result = JSON.parse(rawScript) as ScriptResult;
  if (!result.title || !result.script) {
    throw new Error("The script model returned an incomplete result.");
  }
  result = {
    title: String(result.title).slice(0, 100),
    description: String(result.description ?? ""),
    hashtags: Array.isArray(result.hashtags) ? result.hashtags.map(String).slice(0, 10) : [],
    script: String(result.script).replace(/\s+/g, " ").trim(),
  };

  const projectDir = path.join(process.cwd(), "public", "projects", jobId);
  await mkdir(projectDir, { recursive: true });
  await writeFile(path.join(projectDir, "script.json"), JSON.stringify(result, null, 2));

  await report("narration", 30, `Generating narration with ${ttsProvider === "gemini" ? "Gemini TTS" : "Kokoro JS"}.`);
  const wavPath = path.join(projectDir, "narration.wav");
  if (ttsProvider === "gemini") {
    await writeFile(wavPath, await synthesizeWithGemini(result.script));
  } else {
    const tts = await getKokoroTts();
    const voice = (process.env.KOKORO_VOICE ?? "am_michael") as GenerateOptions["voice"];
    const audio = await tts.generate(result.script, { voice });
    await audio.save(wavPath);
  }

  const { stderr: audioInfo } = await execFileAsync(
    ffmpegPath!,
    ["-hide_banner", "-i", wavPath, "-f", "null", "-"],
    { timeout: 30_000 },
  );
  const duration = Math.min(60, Math.max(10, parseDuration(audioInfo) ?? 58));

  await report("captions", 55, "Building the vertical timeline and synchronized captions.");
  const chunks = chunkWords(result.script);
  const chunkDuration = duration / chunks.length;
  const assLines = [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Caption,DejaVu Sans,72,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,2,2,80,80,360,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  chunks.forEach((chunk, index) => {
    const start = index * chunkDuration;
    const end = Math.min(duration, (index + 1) * chunkDuration);
    assLines.push(`Dialogue: 0,${assTimestamp(start)},${assTimestamp(end)},Caption,,0,0,0,,${escAss(chunk)}`);
  });
  const assPath = path.join(projectDir, "captions.ass");
  await writeFile(assPath, assLines.join("\n"));

  const shots = buildShotPlan(topic, result.script, duration);
  const storyboardDir = path.join(projectDir, "storyboard");
  await mkdir(storyboardDir, { recursive: true });
  const shotFrames: string[] = [];
  for (const [index, shot] of shots.entries()) {
    const framePath = path.join(storyboardDir, `${shot.id}.png`);
    await sharp(Buffer.from(makeShotSvg(topic, index, shot.camera, shot.environment)))
      .png()
      .toFile(framePath);
    shotFrames.push(framePath);
  }
  await writeFile(
    path.join(storyboardDir, "storyboard.json"),
    JSON.stringify(shots, null, 2),
  );

  await report("render", 70, `Rendering ${shots.length} cinematic portrait shots at 1080 × 1920.`);
  const videoPath = path.join(projectDir, "final.mp4");
  const ffmpegArgs = ["-hide_banner", "-y", "-filter_complex_threads", "2"];
  for (const [index, framePath] of shotFrames.entries()) {
    ffmpegArgs.push(
      "-loop", "1",
      "-framerate", "30",
      "-t", shots[index].duration.toFixed(3),
      "-i", framePath,
    );
  }
  ffmpegArgs.push("-i", wavPath);

  const videoFilters = shots.map((_, index) => {
    const pan = [0.35, 0.5, 0.65][index % 3];
    return `[${index}:v]zoompan=z='min(zoom+0.001,1.05)':x='(iw-iw/zoom)*${pan}':y='(ih-ih/zoom)*0.5':d=1:s=1080x1920:fps=30,setsar=1,format=yuv420p[v${index}]`;
  });
  const videoLabels = shots.map((_, index) => `[v${index}]`).join("");
  videoFilters.push(`${videoLabels}concat=n=${shots.length}:v=1:a=0[base]`);
  const escapedAssPath = assPath.replaceAll("'", "'\\\\''");
  videoFilters.push(`[base]subtitles='${escapedAssPath}'[vout]`);
  ffmpegArgs.push(
    "-filter_complex", videoFilters.join(";"),
    "-map", "[vout]",
    "-map", `${shots.length}:a`,
    "-t", String(duration),
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-r", "30",
    "-preset", "veryfast",
    "-crf", "20",
    "-c:a", "aac",
    "-ar", "48000",
    "-b:a", "192k",
    "-movflags", "+faststart",
    "-shortest",
    videoPath,
  );
  await execFileAsync(ffmpegPath!, ffmpegArgs, {
    timeout: 240_000,
    maxBuffer: 4 * 1024 * 1024,
  });

  await report("verification", 94, "Checking the final render and export format.");
  const { stderr: videoInfo } = await execFileAsync(
    ffmpegPath!,
    ["-hide_banner", "-i", videoPath, "-f", "null", "-"],
    { timeout: 30_000 },
  );
  if (!/1080x1920/.test(videoInfo) || !/30 fps/.test(videoInfo)) {
    throw new Error("Rendered video did not pass the 1080 × 1920, 30 FPS portrait checks.");
  }

  return {
    title: result.title,
    script: result.script,
    description: result.description,
    hashtags: result.hashtags,
    duration: Number(duration.toFixed(2)),
    ttsProvider,
    videoUrl: `/projects/${jobId}/final.mp4`,
    audioUrl: `/projects/${jobId}/narration.wav`,
    captionsUrl: `/projects/${jobId}/captions.ass`,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const topic = String(body.topic ?? "").trim();
    if (!topic) return NextResponse.json({ error: "A topic is required." }, { status: 400 });

    const job = await createGenerationJob();
    const options: GenerationOptions = {
      topic,
      provider: body.provider === "openrouter" ? "openrouter" : "openai",
      model: String(body.model ?? "").trim(),
      ttsProvider: body.ttsProvider === "gemini" ? "gemini" : "kokoro",
    };

    after(async () => {
      try {
        await updateGenerationJob(job.id, {
          status: "running",
          stage: "script",
          progress: 5,
          message: "Starting script generation.",
        });
        const result = await generateProject(job.id, options, async (stage, progress, message) => {
          await updateGenerationJob(job.id, {
            status: "running",
            stage,
            progress,
            message,
          });
        });
        await updateGenerationJob(job.id, {
          status: "completed",
          stage: "complete",
          progress: 100,
          message: "Vertical video is ready.",
          result,
        });
      } catch (error) {
        console.error(error);
        try {
          await updateGenerationJob(job.id, {
            status: "failed",
            stage: "failed",
            message: "Generation failed.",
            error: error instanceof Error ? error.message : "Video generation failed.",
          });
        } catch (saveError) {
          console.error("Could not save failed generation status.", saveError);
        }
      }
    });

    return NextResponse.json({ jobId: job.id, status: job.status }, { status: 202 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not start video generation.",
    }, { status: 500 });
  }
}
