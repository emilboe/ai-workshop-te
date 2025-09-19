import { NextRequest, NextResponse } from "next/server";
import { env } from "@/config";

// Store processed message IDs to avoid duplicates
const processedMessageIds = new Set<string>();

export async function POST(req: NextRequest) {
  try {
    const { messages, conversationId, token, stream } = await req.json();
    
    if (!conversationId || !token) {
      return NextResponse.json(
        { error: "Missing conversationId or token" },
        { status: 400 }
      );
    }

    // Get the last message from the user
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || lastMessage.role !== "user") {
      return NextResponse.json(
        { error: "No user message found" },
        { status: 400 }
      );
    }

    // Prepare the request body for Direct Line message
    const requestBody = {
      type: "message",
      from: { id: "user" },
      text: lastMessage.content,
    };
    
    // Use the correct Direct Line endpoint for sending messages
    const messageEndpoint = `${env.NEXT_PUBLIC_DIRECT_LINE_ENDPOINT}${conversationId}/activities`;
    
    console.log("Sending to Direct Line:", JSON.stringify(requestBody, null, 2));
    console.log("Direct Line Message Endpoint:", messageEndpoint);
    
    // Send message to Copilot Studio via Direct Line
    const directLineResponse = await fetch(messageEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify(requestBody),
    });

    if (!directLineResponse.ok) {
      throw new Error(`Direct Line API error: ${directLineResponse.status}`);
    }

    const directLineData = await directLineResponse.json();
    
    // Debug logging
    console.log("Direct Line Message Response:", JSON.stringify(directLineData, null, 2));
    
    // After sending a message, we need to poll for the bot's response
    // Poll multiple times with increasing delays to wait for bot response
    let messageText = "No response from Copilot Studio";
    let attempts = 0;
    const maxAttempts = 10;
    let watermark = "0"; // Start with no watermark to get all activities
    
    while (attempts < maxAttempts) {
      // Wait before polling (increasing delay - start with 2 seconds)
      await new Promise(resolve => setTimeout(resolve, 2000 + (attempts * 1000)));
      
      // Poll for activities (bot responses) with watermark to get only new activities
      const activitiesEndpoint = `${env.NEXT_PUBLIC_DIRECT_LINE_ENDPOINT}${conversationId}/activities?watermark=${watermark}`;
      const activitiesResponse = await fetch(activitiesEndpoint, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      });
      
      if (!activitiesResponse.ok) {
        throw new Error(`Direct Line Activities API error: ${activitiesResponse.status}`);
      }
      
      const activitiesData = await activitiesResponse.json();
      console.log(`Polling attempt ${attempts + 1} (watermark: ${watermark}):`, JSON.stringify(activitiesData, null, 2));
      
      // Update watermark for next poll
      if (activitiesData.watermark) {
        watermark = activitiesData.watermark;
      }
      
      // Find bot messages (look for activities from the bot)
      if (activitiesData.activities && activitiesData.activities.length > 0) {
        const botActivities = activitiesData.activities.filter((activity: any) => 
          activity.type === 'message' && 
          activity.from && 
          activity.from.role === 'bot' && // Look for bot role specifically
          !processedMessageIds.has(activity.id) // Only new messages we haven't seen
        );
        
        if (botActivities.length > 0) {
          const latestBotMessage = botActivities[botActivities.length - 1];
          
          // Only process responses that have actual text content
          if (latestBotMessage.text && latestBotMessage.text.trim()) {
            messageText = latestBotMessage.text;
            processedMessageIds.add(latestBotMessage.id); // Mark as processed
            console.log("Found NEW bot response with text:", messageText);
            console.log("Bot message ID:", latestBotMessage.id);
            break; // Found response, exit polling loop
          } else {
            // Mark as processed but continue waiting for a response with text
            processedMessageIds.add(latestBotMessage.id);
            console.log("Bot responded but no text content, continuing to wait...");
            console.log("Bot message details:", JSON.stringify(latestBotMessage, null, 2));
          }
        }
      }
      
      attempts++;
    }
    
    if (attempts >= maxAttempts) {
      console.log("Max polling attempts reached, no bot response found");
    }
    
    // If streaming is requested, return a streaming response
    if (stream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          const message = messageText;
          
          // Simulate streaming by sending chunks
          const words = message.split(' ');
          let index = 0;
          
          const sendChunk = () => {
            if (index < words.length) {
              const chunk = words[index] + (index < words.length - 1 ? ' ' : '');
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: chunk })}\n\n`));
              index++;
              setTimeout(sendChunk, 50); // 50ms delay between words
            } else {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, conversationId: directLineData.conversationId })}\n\n`));
              controller.close();
            }
          };
          
          sendChunk();
        }
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }
    
    // Return the response from Copilot Studio (non-streaming)
    return NextResponse.json({
      message: messageText,
      conversationId: directLineData.conversationId || conversationId,
    });

  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Failed to process chat message" },
      { status: 500 }
    );
  }
}