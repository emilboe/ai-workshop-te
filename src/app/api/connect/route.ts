import { NextResponse } from "next/server";
import { env } from "@/config";

export async function GET() {
  try {
    // First, get the Direct Line token from your Studio endpoint
    const studioRes = await fetch(env.NEXT_PUBLIC_STUDIO_ENDPOINT);
    const studioData = await studioRes.json();
    
    if (!studioData.token) {
      throw new Error("No token received from Studio endpoint");
    }
    
    // Start a Direct Line conversation
    const directLineRes = await fetch(env.NEXT_PUBLIC_DIRECT_LINE_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${studioData.token}`,
        "Content-Type": "application/json",
      },
    });
    
    if (!directLineRes.ok) {
      throw new Error(`Direct Line conversation start failed: ${directLineRes.status}`);
    }
    
    const directLineData = await directLineRes.json();
    
    console.log("Direct Line conversation started:", JSON.stringify(directLineData, null, 2));
    
    return NextResponse.json({
      conversationId: directLineData.conversationId,
      token: directLineData.token,
      expires_in: directLineData.expires_in,
      streamUrl: directLineData.streamUrl,
    });
    
  } catch (error) {
    console.error("Connect API error:", error);
    return NextResponse.json(
      { error: "Failed to start conversation" },
      { status: 500 }
    );
  }
}
