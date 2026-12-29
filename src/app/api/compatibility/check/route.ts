import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { storage } from "@/lib/storage";
import { checkBuildCompatibility } from "@/lib/compatibility";

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const { partIds } = await req.json();
    if (!Array.isArray(partIds) || partIds.length === 0) {
      return NextResponse.json({ error: "partIds must be a non-empty array" }, { status: 400 });
    }

    const parts = await storage.getPartsByIds(partIds);
    const result = checkBuildCompatibility(parts);

    return NextResponse.json({
      ...result,
      checkedParts: parts.map((p) => ({ id: p._id, name: p.name, type: p.type })),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
