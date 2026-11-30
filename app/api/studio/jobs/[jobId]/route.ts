import { getGenerationJob } from "@/lib/studio-jobs";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  try {
    const { jobId } = await params;
    const job = await getGenerationJob(jobId);
    if (!job) return NextResponse.json({ error: "Generation job was not found." }, { status: 404 });
    return NextResponse.json(job);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not read generation status." }, { status: 500 });
  }
}
