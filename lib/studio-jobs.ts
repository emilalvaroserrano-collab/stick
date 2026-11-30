import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const generationStages = [
  "queued",
  "script",
  "narration",
  "captions",
  "render",
  "verification",
  "complete",
] as const;

export type GenerationStage = (typeof generationStages)[number] | "failed";
export type GenerationResult = {
  title: string;
  script: string;
  description: string;
  hashtags: string[];
  duration: number;
  ttsProvider: string;
  videoUrl: string;
  audioUrl: string;
  captionsUrl: string;
};

export type GenerationJob = {
  id: string;
  status: "queued" | "running" | "completed" | "failed";
  stage: GenerationStage;
  progress: number;
  message: string;
  createdAt: string;
  updatedAt: string;
  result?: GenerationResult;
  error?: string;
};

const jobsDirectory = path.join(process.cwd(), ".data", "studio-jobs");

function jobPath(id: string) {
  if (!/^[\w-]{1,100}$/.test(id)) throw new Error("Invalid generation job ID.");
  return path.join(jobsDirectory, `${id}.json`);
}

async function saveJob(job: GenerationJob) {
  await mkdir(jobsDirectory, { recursive: true });
  const filePath = jobPath(job.id);
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(job), "utf8");
  await rename(temporaryPath, filePath);
}

export async function createGenerationJob(): Promise<GenerationJob> {
  const now = new Date().toISOString();
  const job: GenerationJob = {
    id: randomUUID(),
    status: "queued",
    stage: "queued",
    progress: 0,
    message: "Waiting for a generation worker.",
    createdAt: now,
    updatedAt: now,
  };
  await saveJob(job);
  return job;
}

export async function getGenerationJob(id: string): Promise<GenerationJob | null> {
  try {
    return JSON.parse(await readFile(jobPath(id), "utf8")) as GenerationJob;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function updateGenerationJob(
  id: string,
  update: Partial<Omit<GenerationJob, "id" | "createdAt">>,
): Promise<GenerationJob> {
  const current = await getGenerationJob(id);
  if (!current) throw new Error("Generation job was not found.");
  const updated: GenerationJob = {
    ...current,
    ...update,
    updatedAt: new Date().toISOString(),
  };
  await saveJob(updated);
  return updated;
}
