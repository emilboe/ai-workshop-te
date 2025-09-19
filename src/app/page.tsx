"use client";

import { useState, useEffect, useRef } from "react";
import { useChat } from "@/app/_components/chat/use-chat.hook";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

export default function Home() {
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [useStreaming, setUseStreaming] = useState(true);
  const { messages, isLoading, error, sendMessage, clearMessages, setError } = useChat(useStreaming);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize conversation 
  useEffect(() => {
    const initializeChat = async () => {
      try {
        const res = await fetch("/api/connect");
        const data = await res.json();
        setConversationId(data.conversationId);
        setToken(data.token);
      } catch (error) {
        console.error("Failed to initialize chat:", error);
        setError("Failed to initialize chat");
      }
    };

    initializeChat();
  }, [setError]);

  const handleSendMessage = async () => {
    if (!input.trim() || !conversationId || !token || isLoading) return;

    const messageContent = input;
    setInput("");
    
    await sendMessage(messageContent, conversationId, token);
  };

  // Auto-focus input after sending a message
  useEffect(() => {
    if (!isLoading && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isLoading]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="mx-auto bg-slate-100 max-w-4xl h-[90vh] rounded-lg my-4 flex flex-col">
      {/* Header */}
      <div className="bg-white p-4 rounded-t-lg border-b">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-semibold text-gray-800">Freaky chat 😜</h1>
            {conversationId && (
              <div>
              <p className="text-sm text-gray-600 mt-1">
                Conversation ID: {conversationId}<br/>
              </p>
              <p className="text-sm text-gray-600 mt-1" title={token || undefined}>
                token: {token?.slice(0, 10)}...
              </p>
              </div>
            )}
          </div>
          <div className="flex items-center space-x-4">
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={useStreaming}
                onChange={(e) => setUseStreaming(e.target.checked)}
                className="rounded"
              />
              <span className="text-sm text-gray-600">Streaming</span>
            </label>
            <button
              onClick={clearMessages}
              className="text-sm text-gray-500 hover:text-gray-700 px-2 py-1 rounded border"
            >
              Clear Chat
            </button>
          </div>
        </div>
        {error && (
          <div className="mt-2 p-2 bg-red-100 border border-red-300 text-red-700 rounded text-sm">
            {error}
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 mt-8">
            <p>Get freaky and send something spicy</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                  message.role === "user"
                    ? "bg-blue-500 text-white"
                    : "bg-white text-gray-800 border"
                }`}
              >
                <p className="text-sm">{message.content}</p>
                <p className="text-xs opacity-70 mt-1">
                  {message.timestamp.toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white text-gray-800 border px-4 py-2 rounded-lg">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="bg-white p-4 rounded-b-lg border-t">
        <div className="flex space-x-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your message..."
            className="flex-1 border text-black border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isLoading || !conversationId || !token}
          />
          <button
            onClick={handleSendMessage}
            disabled={isLoading || !input.trim() || !conversationId || !token}
            className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
