import { NextRequest, NextResponse } from "next/server";
import { benchmarkRequestSchema, getAggregatedBenchmarks } from "@/lib/benchmarks";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = benchmarkRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid benchmark request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await getAggregatedBenchmarks(parsed.data);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[Benchmarks API] Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to compute benchmarks" },
      { status: 500 }
    );
  }
}
