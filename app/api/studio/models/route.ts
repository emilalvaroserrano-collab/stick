import { NextResponse } from "next/server";

type OpenRouterModel = {
  id: string;
  name?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
};

export async function GET() {
  const defaultProvider = process.env.SCRIPT_PROVIDER === "openai" ? "openai" : "openrouter";
  const defaultTtsProvider = process.env.TTS_PROVIDER === "gemini" ? "gemini" : "kokoro";
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ models: [], defaultProvider, defaultTtsProvider });
  }

  try {
    const baseUrl = (process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1").replace(/\/$/, "");
    const response = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`OpenRouter returned ${response.status}`);
    }
    const payload = await response.json() as { data?: OpenRouterModel[] };
    const models = (payload.data ?? [])
      .filter((model) => model.pricing?.prompt === "0" && model.pricing?.completion === "0")
      .map((model) => ({
        id: model.id,
        name: model.name ?? model.id,
        contextLength: model.context_length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({ models, defaultProvider, defaultTtsProvider });
  } catch (error) {
    return NextResponse.json({
      models: [],
      defaultProvider,
      defaultTtsProvider,
      error: error instanceof Error ? error.message : "Could not load OpenRouter models.",
    }, { status: 502 });
  }
}
