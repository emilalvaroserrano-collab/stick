// Renderer bridge: sends the storyboard to the Stick3D Remotion engine,
// renders a silent 720x1280/30fps master, then muxes the narration.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Storyboard } from "./story-director";

type RenderOptions = {
  projectDir: string;
  storyboard: Storyboard;
  narrationPath: string;
  onProgress?: (fraction: number) => void;
};

function run(command: string, args: string[], cwd: string, onLine?: (line: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: {
        ...process.env,
        CI: "1",
        ...(process.env.REMOTION_BROWSER_EXECUTABLE
          ? { REMOTION_BROWSER_EXECUTABLE: process.env.REMOTION_BROWSER_EXECUTABLE }
          : {}),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    const handle = (chunk: Buffer, isError: boolean) => {
      const text = chunk.toString();
      if (isError) stderr = (stderr + text).slice(-8000);
      for (const line of text.split(/\r?\n/)) if (line.trim()) onLine?.(line.trim());
    };
    child.stdout.on("data", (chunk) => handle(chunk, false));
    child.stderr.on("data", (chunk) => handle(chunk, true));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command failed (${code}): ${path.basename(command)} ${args.join(" ")}\n${stderr}`));
    });
  });
}

export async function renderStory({ projectDir, storyboard, narrationPath, onProgress }: RenderOptions): Promise<string> {
  const engineDir = path.join(process.cwd(), "stick3d-studio", "engine");
  const remotion = path.join(engineDir, "node_modules", ".bin", "remotion");
  if (!existsSync(remotion)) {
    throw new Error("Stick3D engine dependencies are missing. Run: npm --prefix stick3d-studio/engine install");
  }

  await mkdir(projectDir, { recursive: true });
  const propsPath = path.join(projectDir, "storyboard.json");
  await writeFile(propsPath, JSON.stringify(storyboard, null, 2), "utf8");

  const silentPath = path.join(projectDir, "silent.mp4");
  await run(remotion, [
    "render",
    "Story",
    silentPath,
    `--props=${propsPath}`,
    "--gl=swangle",
    "--concurrency=4",
    "--muted",
    "--timeout=60000",
    "--codec=h264",
    "--crf=20",
    "--overwrite",
    "--log=error",
  ], engineDir, (line) => {
    const match = line.match(/Rendered\s+(\d+)\/(\d+)/);
    if (match && Number(match[2]) > 0) onProgress?.(Number(match[1]) / Number(match[2]));
  });

  if (!existsSync(silentPath)) throw new Error("The Stick3D renderer did not produce a video.");

  const ffmpeg = (await import("ffmpeg-static")).default;
  if (!ffmpeg) throw new Error("ffmpeg-static is not available.");

  const finalPath = path.join(projectDir, "final.mp4");
  const duration = Math.max(0.5, storyboard.duration);
  const fadeOutStart = Math.max(0, duration - 0.55);
  await run(ffmpeg, [
    "-y",
    "-i", silentPath,
    "-i", narrationPath,
    "-filter_complex",
    `[0:v]fade=t=in:st=0:d=0.35,fade=t=out:st=${fadeOutStart.toFixed(3)}:d=0.55,format=yuv420p[v];` +
    `[1:a]afade=t=in:st=0:d=0.2,afade=t=out:st=${fadeOutStart.toFixed(3)}:d=0.55[a]`,
    "-map", "[v]",
    "-map", "[a]",
    "-t", duration.toFixed(3),
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "20",
    "-r", "30",
    "-c:a", "aac",
    "-ar", "48000",
    "-b:a", "192k",
    "-movflags", "+faststart",
    "-shortest",
    finalPath,
  ], engineDir);

  return finalPath;
}
