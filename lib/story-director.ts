// Storyboard director: turns a finished narration script into a compact
// scene plan for the Stick3D "Story" composition, plus word-level timings.
// The LLM is optional: a deterministic fallback keeps generation working.

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type Word = { word: string; start: number; end: number };
export type SetName = "mine" | "forest" | "city" | "room" | "ship" | "void";
export type ShotName = "wide" | "medium" | "close" | "low" | "high";
export type ActionName = "idle" | "walk" | "run" | "dig" | "point" | "shock" | "celebrate" | "talk" | "hold" | "shrug" | "sad";
export type PresetName = "miner" | "finder" | "worker" | "sailor" | "kid" | "narrator" | "woman";

export type CastMember = {
  preset?: PresetName;
  x?: number;
  z?: number;
  from?: [number, number];
  to?: [number, number];
  action?: ActionName;
  flip?: boolean;
  h?: number;
  mood?: "grin" | "smile" | "shock" | "deadpan" | "worry" | "angry" | "laugh" | "gulp";
  prop?: "pickaxe" | "lantern" | "crystal" | "none";
};

export type Scene = {
  start: number;
  end: number;
  set: SetName;
  time?: "day" | "dusk" | "night";
  shot?: ShotName;
  cast?: CastMember[];
  extras?: string[];
  focus?: [number, number, number];
  transition?: "cut" | "ghost" | "flash" | "zoom";
};

export type Storyboard = {
  duration: number;
  scenes: Scene[];
  words: Word[];
  tokens: string[];
  title?: string;
};

const SETS: SetName[] = ["mine", "forest", "city", "room", "ship", "void"];
const SHOTS: ShotName[] = ["wide", "medium", "close", "low", "high"];
const ACTIONS: ActionName[] = ["idle", "walk", "run", "dig", "point", "shock", "celebrate", "talk", "hold", "shrug", "sad"];
const PRESETS: PresetName[] = ["miner", "finder", "worker", "sailor", "kid", "narrator", "woman"];
const MOODS = ["grin", "smile", "shock", "deadpan", "worry", "angry", "laugh", "gulp"] as const;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/* ------------------------------------------------------------ word timing */

function wordWeight(word: string) {
  const letters = word.replace(/[^A-Za-z0-9]/g, "").length;
  const pause = /[.,!?;:]$/.test(word) ? 3 : /[,;:]$/.test(word) ? 2 : 0;
  return Math.max(2, letters) + pause;
}

/** Even, pause-aware estimate. Used when the optional Python aligner is absent. */
export function approximateWords(tokens: string[], duration: number): Word[] {
  const lead = 0.12;
  const tail = 0.2;
  const span = Math.max(0.4, duration - lead - tail);
  const weights = tokens.map(wordWeight);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let t = lead;
  return tokens.map((token, index) => {
    const d = Math.max(0.1, (span * weights[index]) / total);
    const start = t;
    t += d;
    return { word: token, start: Number(start.toFixed(3)), end: Number(Math.min(duration, t).toFixed(3)) };
  });
}

/**
 * Optional forced alignment through the bundled aiTrends venv (faster-whisper).
 * Falls back to approximateWords on any error, so the pipeline never blocks.
 */
export async function alignWords(
  audioPath: string,
  script: string,
  duration: number,
  workDir: string,
): Promise<Word[]> {
  const tokens = script.trim().split(/\s+/).filter(Boolean);
  const studio = process.env.STICK_STUDIO_ROOT || path.join(process.cwd(), "aitrends-2d-studio");
  const venvBin = path.join(studio, ".venv");
  const pythonBin = path.join(venvBin, "bin");
  const python = path.join(pythonBin, "python");
  const resolvedPython = existsSync(python) ? python : (process.env.STICK_PYTHON || "python3");
  const transcriber = path.join(studio, "tools", "transcribe.py");
  if (!existsSync(python) || !existsSync(transcriber)) {
    return approximateWords(tokens, duration);
  }

  try {
    const project = path.join(workDir, "align");
    await mkdir(path.join(project, "input"), { recursive: true });
    await copyFile(audioPath, path.join(project, "input", "voiceover.wav"));
    await writeFile(path.join(project, "input", "script.txt"), `${script.trim()}\n`, "utf8");
    await writeFile(path.join(project, "config.json"), JSON.stringify({
      title: "align",
      aspect: "9:16",
      resolution: "720p",
      fps: 30,
      voiceover: "input/voiceover.wav",
      script: "input/script.txt",
      duration,
    }), "utf8");

    await execFileAsync(python, [
      transcriber,
      "--project", project,
      "--model", process.env.ALIGN_MODEL ?? "base",
      "--lang", "en",
      "--script", path.join(project, "input", "script.txt"),
    ], {
      cwd: studio,
      timeout: 240_000,
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, PYTHONUNBUFFERED: "1" },
    });

    const payload = JSON.parse(await readFile(path.join(project, "timeline", "words.json"), "utf8")) as {
      words?: Word[];
    } | Word[];
    const words = Array.isArray(payload) ? payload : payload.words;
    if (!Array.isArray(words) || words.length !== tokens.length) {
      throw new Error("Aligned word count did not match the script.");
    }
    return words.map((w, i) => ({
      word: tokens[i] ?? w.word,
      start: Number(w.start),
      end: Number(w.end),
    }));
  } catch (error) {
    console.warn("Word alignment failed; using estimated timings.", error);
    return approximateWords(tokens, duration);
  }
}

/* ------------------------------------------------------------ sentence map */

type Sentence = { start: number; end: number; text: string };

export function sentences(tokens: string[], words: Word[]): Sentence[] {
  const out: Sentence[] = [];
  let from = 0;
  tokens.forEach((token, index) => {
    const last = index === tokens.length - 1;
    if (last || /[.!?]["')\]]?$/.test(token)) {
      const start = words[from]?.start ?? 0;
      const end = words[index]?.end ?? start + 1;
      out.push({ start, end, text: tokens.slice(from, index + 1).join(" ") });
      from = index + 1;
    }
  });
  return out.length ? out : [{ start: 0, end: words[words.length - 1]?.end ?? 1, text: tokens.join(" ") }];
}

/* ------------------------------------------------------------ fallback plan */

function inferSet(text: string, topic: string): SetName {
  const t = `${text} ${topic}`.toLowerCase();
  if (/diamond|mine|miner|dig|underground|tunnel|crystal|pickaxe|vein|stone|shaft/.test(t)) return "mine";
  if (/ship|sail|ocean|sea|sailor|storm|pirate|wave|deck|harbor/.test(t)) return "ship";
  if (/city|street|press|market|building|downtown|traffic|road|car|crash|drive/.test(t)) return "city";
  if (/forest|tree|woods|nature|field|farm|mountain|river/.test(t)) return "forest";
  if (/room|house|home|office|lab|laboratory|school|kitchen|bedroom/.test(t)) return "room";
  if (/space|universe|planet|star|ai|mind|dream|time|void|future/.test(t)) return "void";
  return "room";
}

function inferAction(text: string): ActionName {
  const t = text.toLowerCase();
  if (/dig|digging|dug|pick|shovel|excavat/.test(t)) return "dig";
  if (/walk|walked|left|leaves|ran|run|chase|chased|arriv|enter|approach|step|exit/.test(t)) return "walk";
  if (/found|discover/.test(t)) return /tunnel|room|city|ship|forest|mine/.test(t) ? "walk" : "point";
  if (/mistake|shock|lost|fail|crash|dim|silent|doubt|ache|lie|alone|tired/.test(t)) return "sad";
  if (/success|celebrat|smile|grin|won|victory/.test(t)) return "celebrate";
  if (/said|told|know|think|ask|tell|explain|wonder/.test(t)) return "talk";
  if (/point|look|see|watch|show|caught|glow|shine|light/.test(t)) return "point";
  return "idle";
}

function inferPreset(set: SetName, text: string): PresetName {
  if (set === "mine") return /another|second|new|later/.test(text.toLowerCase()) ? "finder" : "miner";
  if (set === "ship") return "sailor";
  if (set === "void") return "narrator";
  if (set === "room") return "worker";
  return "worker";
}

function inferExtras(set: SetName, text: string): string[] {
  const t = text.toLowerCase();
  const extras: string[] = [];
  if (set === "mine" && /crystal|diamond|stone|spark|light|vein|treasure/.test(t)) extras.push("crystal");
  if (set === "mine" && /silent|abandon|years|empty|forgot/.test(t)) extras.push("cobweb");
  return extras;
}

function inferFocus(set: SetName, text: string): [number, number, number] | undefined {
  const t = text.toLowerCase();
  if (set === "mine" && /crystal vein|caught the light|blue stone|frozen sunrise|one inch deeper|touched the blue/.test(t)) {
    return [-2.3, 2.1, -8.55];
  }
  return undefined;
}

export function buildFallbackStoryboard(
  script: string,
  duration: number,
  words: Word[],
  topic = "",
): Storyboard {
  const tokens = script.trim().split(/\s+/).filter(Boolean);
  const parts = sentences(tokens, words);
  const groups: Sentence[][] = [];
  let current: Sentence[] = [];

  for (const part of parts) {
    const would = current.length ? part.end - current[0].start : part.end - part.start;
    if (current.length && (would > 6.8 || current.length >= 3)) {
      groups.push(current);
      current = [];
    }
    current.push(part);
    if (part.end - current[0].start >= 3.6 || /[.!?]$/.test(part.text)) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length) groups.push(current);

  // Aim for 10-16 scenes on a ~60 s short.
  while (groups.length < 10) {
    let best = 0;
    for (let i = 1; i < groups.length; i++) {
      if (groups[i].length + groups[i - 1].length < groups[best].length + groups[best - 1].length) best = i;
    }
    const target = groups[best - 1] ?? groups[0];
    const merge = groups.splice(best, 1)[0];
    if (!target) break;
    target.push(...merge);
  }

  const scenes: Scene[] = groups.map((group, index) => {
    const text = group.map((g) => g.text).join(" ");
    const start = group[0].start;
    const end = group[group.length - 1].end;
    const set = inferSet(text, topic);
    const action = inferAction(text);
    const preset = inferPreset(set, text);
    const focus = inferFocus(set, text);
    const shot = focus ? "close" : action === "walk" ? (index % 3 === 0 ? "low" : "wide") : (["wide", "medium", "close", "medium", "low", "wide"] as ShotName[])[index % 6];
    const walking = action === "walk" || action === "run";
    const flip = /left|away|back|leave|exit/.test(text.toLowerCase());
    return {
      start,
      end,
      set,
      shot,
      focus,
      extras: inferExtras(set, text),
      transition: index === 0 ? "cut" : focus ? "flash" : index % 4 === 3 ? "zoom" : "ghost",
      cast: [{
        preset,
        action,
        x: walking ? undefined : 0,
        z: walking ? undefined : -1.2,
        from: walking ? [flip ? 2.4 : -2.4, -1.4] : undefined,
        to: walking ? [flip ? -1.4 : 1.4, -4.0] : undefined,
        flip,
        mood: action === "sad" ? "worry" : action === "celebrate" ? "grin" : action === "shock" ? "shock" : "deadpan",
      }],
    };
  });

  return normalizeStoryboard({ scenes }, duration, words, tokens, "", false);
}

/* ------------------------------------------------------------ validation */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? value as T : fallback;
}

export function normalizeStoryboard(
  raw: unknown,
  duration: number,
  words: Word[],
  tokens: string[],
  title = "",
  allowFallback = true,
): Storyboard {
  const payload = asRecord(raw);
  const input = Array.isArray(payload.scenes) ? payload.scenes : Array.isArray(raw) ? raw : [];
  const scenes: Scene[] = [];

  for (const item of input) {
    const s = asRecord(item);
    const start = clamp(Number(s.start), 0, duration);
    const end = clamp(Number(s.end), 0, duration);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end - start < 0.6) continue;
    const set = pick(s.set, SETS, "room");
    const shot = pick(s.shot, SHOTS, "medium");
    const transition = pick(s.transition, ["cut", "ghost", "flash", "zoom"] as const, "ghost");
    const castRaw = Array.isArray(s.cast) ? s.cast.slice(0, 2) : [];
    const cast: CastMember[] = castRaw.map((member) => {
      const m = asRecord(member);
      const action = pick(m.action, ACTIONS, "idle");
      const from = Array.isArray(m.from) && m.from.length >= 2 ? [Number(m.from[0]), Number(m.from[1])] as [number, number] : undefined;
      const to = Array.isArray(m.to) && m.to.length >= 2 ? [Number(m.to[0]), Number(m.to[1])] as [number, number] : undefined;
      return {
        preset: pick(m.preset, PRESETS, inferPreset(set, "")),
        action,
        x: Number.isFinite(Number(m.x)) ? Number(m.x) : undefined,
        z: Number.isFinite(Number(m.z)) ? Number(m.z) : undefined,
        from,
        to,
        flip: Boolean(m.flip),
        h: Number.isFinite(Number(m.h)) ? clamp(Number(m.h), 1.4, 5.5) : undefined,
        mood: pick(m.mood, MOODS, action === "sad" ? "worry" : "deadpan"),
        prop: pick(m.prop, ["pickaxe", "lantern", "crystal", "none"] as const, action === "dig" ? "pickaxe" : "none"),
      };
    });
    if (!cast.length) {
      cast.push({
        preset: inferPreset(set, ""),
        action: "idle",
        x: 0,
        z: -1.2,
        mood: "deadpan",
      });
    }
    const focus = Array.isArray(s.focus) && s.focus.length >= 3
      ? [Number(s.focus[0]), Number(s.focus[1]), Number(s.focus[2])] as [number, number, number]
      : undefined;
    const extras = Array.isArray(s.extras) ? s.extras.map(String).slice(0, 6) : [];
    scenes.push({ start, end, set, shot, transition, cast, extras, focus });
  }

  if (scenes.length < 5) {
    // Too little to direct: build the deterministic plan from the sentences.
    if (!allowFallback) {
      return {
        duration,
        scenes: [{
          start: 0,
          end: duration,
          set: "room",
          shot: "medium",
          transition: "cut",
          extras: [],
          cast: [{ preset: "worker", action: "idle", x: 0, z: -1.2, mood: "deadpan" }],
        }],
        words,
        tokens,
        title,
      };
    }
    return buildFallbackStoryboard(tokens.join(" "), duration, words, title);
  }

  scenes.sort((a, b) => a.start - b.start);
  // Close gaps and overlaps so the timeline is contiguous.
  scenes[0].start = 0;
  for (let i = 1; i < scenes.length; i++) {
    if (scenes[i].start > scenes[i - 1].end) scenes[i - 1].end = scenes[i].start;
    else if (scenes[i].start < scenes[i - 1].end) scenes[i].start = scenes[i - 1].end;
    if (scenes[i].end <= scenes[i].start + 0.3) scenes[i].end = scenes[i].start + 0.8;
  }
  scenes[scenes.length - 1].end = duration;
  // Trim any scene past the end and drop empties.
  const clean = scenes.filter((s) => s.end > s.start + 0.3 && s.start < duration)
    .map((s) => ({ ...s, start: Math.max(0, s.start), end: Math.min(duration, s.end) }));

  return { duration, scenes: clean, words, tokens, title };
}

/* ------------------------------------------------------------ LLM prompt */

export function storyboardPrompt(topic: string, script: string, duration: number, words: Word[]): string {
  const tokens = script.trim().split(/\s+/).filter(Boolean);
  const parts = sentences(tokens, words);
  const timeline = parts.map((p) => `${p.start.toFixed(1)}-${p.end.toFixed(1)}s: ${p.text}`).join("\n");
  return `You are directing a 9:16 animated stick-figure short in a stylized 3D world.

TOPIC: ${topic}
DURATION: ${duration.toFixed(1)} seconds

SCRIPT WITH TIMINGS:
${timeline}

Build a scene plan that visualizes the narration literally and cinematically. Return ONLY JSON:
{"scenes":[{"start":0,"end":4.2,"set":"mine","shot":"wide","transition":"cut","extras":["crystal"],"cast":[{"preset":"miner","action":"dig","x":0,"z":-1.2,"flip":false,"mood":"deadpan"}]}]}

Rules:
- 10 to 16 scenes, contiguous, first start 0, last end ${duration.toFixed(1)}, each 2.5-7 seconds.
- Allowed sets: mine, forest, city, room, ship, void.
- Allowed shots: wide, medium, close, low, high.
- Allowed actions: idle, walk, run, dig, point, shock, celebrate, talk, hold, shrug, sad.
- Allowed presets: miner, finder, worker, sailor, kid, narrator, woman.
- Allowed moods: grin, smile, shock, deadpan, worry, angry, laugh, gulp.
- Use 1 or 2 characters. For walking, give "from":[x,z] and "to":[x,z]; otherwise give "x" and "z".
- Use "close" for emotional beats and objects; "wide" to establish a place; "low"/"high" for drama.
- Use "focus":[x,y,z] only for an object insert (e.g. a crystal on the back wall at [-2.3,2.1,-8.55]).
- "extras" may contain "crystal" or "cobweb" for the mine set.
- Do not invent new spoken words. Do not add captions; captions come from the narration.
- Keep characters on screen: x between -4 and 4, z between -5 and 0.`;
}
