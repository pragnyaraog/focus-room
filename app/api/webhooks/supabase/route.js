import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ status: "mock_ok" });
}

export async function POST() {
  return NextResponse.json({ status: "mock_ok" });
}
