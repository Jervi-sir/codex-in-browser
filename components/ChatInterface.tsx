"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type KeyboardEvent,
} from "react";
import {
  Send,
  ChevronDown,
  LogOut,
  Zap,
  Loader2,
  RotateCcw,
} from "lucide-react";
import MessageBubble from "./MessageBubble";
import { MODELS, type ModelId } from "@/lib/models";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface ChatInterfaceProps {
  accountId?: string | null;
  onLogout: () => void;
}

const SUGGESTIONS = [
  "Explain async generators in TypeScript",
  "Write a Bun HTTP server with streaming SSE",
  "Refactor this into a custom React hook",
  "Debug my Postgres connection pooling",
  "Compare REST vs tRPC for a Next.js app",
  "Implement a rate limiter in Node.js",
];

export default function ChatInterface({
  accountId,
  onLogout,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState<ModelId>("gpt-5.3-codex");
  const [modelOpen, setModelOpen] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Auto-scroll on new content
  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  // Auto-resize textarea
  function resizeInput() {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  }

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;

      setInput("");
      if (inputRef.current) {
        inputRef.current.style.height = "auto";
      }
      setError(null);

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: trimmed,
      };
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setStreaming(true);

      const history = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user" as const, content: trimmed },
      ];

      abortRef.current = new AbortController();

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history, model }),
          signal: abortRef.current.signal,
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: res.statusText }));
          throw new Error(err.error || `HTTP ${res.status}`);
        }

        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let fullText = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") break;
            try {
              const parsed = JSON.parse(data);
              if (parsed.error) throw new Error(parsed.error);
              if (parsed.text) {
                fullText += parsed.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsg.id
                      ? { ...m, content: fullText }
                      : m
                  )
                );
              }
            } catch (e) {
              if (e instanceof Error && e.message !== "Unexpected end of JSON input") {
                throw e;
              }
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        const msg = err instanceof Error ? err.message : "Unknown error";
        setError(msg);
        setMessages((prev) =>
          prev.filter((m) => m.id !== assistantMsg.id)
        );
      } finally {
        setStreaming(false);
        abortRef.current = null;
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    },
    [messages, model, streaming]
  );

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    onLogout();
  }

  const currentModel = MODELS.find((m) => m.id === model)!;

  return (
    <div className="h-full flex flex-col" style={{ background: "var(--surface)" }}>
      {/* Grid bg */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.025]"
        style={{
          backgroundImage:
            "linear-gradient(var(--surface-4) 1px, transparent 1px), linear-gradient(90deg, var(--surface-4) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      {/* Header */}
      <header
        className="relative z-20 flex items-center justify-between px-5 py-3 shrink-0"
        style={{
          background: "var(--surface-1)",
          borderBottom: "1px solid var(--surface-3)",
        }}
      >
        <div className="flex items-center gap-3">
          {/* Logo */}
          <div
            className="text-2xl tracking-widest select-none"
            style={{ fontFamily: "'Bebas Neue', cursive", color: "var(--amber)" }}
          >
            CODEX
          </div>
          <div
            className="hidden sm:flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full"
            style={{
              background: "var(--amber-glow)",
              color: "var(--amber-dim)",
              border: "1px solid rgba(251,191,36,0.15)",
            }}
          >
            <Zap size={10} />
            <span className="tracking-wider">∅ cost</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Model picker */}
          <div className="relative">
            <button
              onClick={() => setModelOpen((o) => !o)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all"
              style={{
                background: "var(--surface-2)",
                border: "1px solid var(--surface-4)",
                color: "var(--ink-2)",
              }}
              onMouseOver={(e) =>
                (e.currentTarget.style.borderColor = "var(--ink-4)")
              }
              onMouseOut={(e) =>
                (e.currentTarget.style.borderColor = "var(--surface-4)")
              }
            >
              <span>{currentModel.label}</span>
              {currentModel.badge && (
                <span
                  className="px-1 rounded text-[9px] uppercase tracking-wider"
                  style={{
                    background: "var(--surface-3)",
                    color: "var(--ink-3)",
                  }}
                >
                  {currentModel.badge}
                </span>
              )}
              <ChevronDown size={12} />
            </button>

            {modelOpen && (
              <div
                className="absolute right-0 top-full mt-1 w-52 rounded-xl overflow-hidden z-30"
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--surface-4)",
                  boxShadow: "0 16px 40px rgba(0,0,0,0.6)",
                }}
              >
                {MODELS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setModel(m.id);
                      setModelOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 text-xs transition-all"
                    style={{
                      color: m.id === model ? "var(--amber)" : "var(--ink-2)",
                      background:
                        m.id === model ? "var(--amber-glow)" : "transparent",
                    }}
                    onMouseOver={(e) => {
                      if (m.id !== model)
                        e.currentTarget.style.background = "var(--surface-3)";
                    }}
                    onMouseOut={(e) => {
                      if (m.id !== model)
                        e.currentTarget.style.background = "transparent";
                    }}
                  >
                    <span>{m.label}</span>
                    {m.badge && (
                      <span
                        className="px-1.5 rounded text-[9px] uppercase tracking-wider"
                        style={{
                          background: "var(--surface-4)",
                          color: "var(--ink-3)",
                        }}
                      >
                        {m.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Clear */}
          <button
            onClick={() => setMessages([])}
            className="p-2 rounded-lg transition-all"
            style={{ color: "var(--ink-3)" }}
            title="Clear chat"
            onMouseOver={(e) =>
              (e.currentTarget.style.color = "var(--ink-2)")
            }
            onMouseOut={(e) =>
              (e.currentTarget.style.color = "var(--ink-3)")
            }
          >
            <RotateCcw size={14} />
          </button>

          {/* Account + logout */}
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-all"
            style={{ color: "var(--ink-3)" }}
            title="Logout"
            onMouseOver={(e) => {
              e.currentTarget.style.color = "#f87171";
              e.currentTarget.style.background = "#160e0e";
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.color = "var(--ink-3)";
              e.currentTarget.style.background = "transparent";
            }}
          >
            <LogOut size={13} />
            <span className="hidden sm:inline">
              {accountId ? accountId.slice(0, 8) + "…" : "logout"}
            </span>
          </button>
        </div>
      </header>

      {/* Messages */}
      <div
        ref={chatRef}
        className="flex-1 overflow-y-auto relative z-10"
        onClick={() => setModelOpen(false)}
      >
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full px-6 text-center">
            <div
              className="text-5xl mb-3 select-none"
              style={{ color: "var(--surface-4)" }}
            >
              ⬡
            </div>
            <h2
              className="text-lg mb-1 tracking-wide"
              style={{
                fontFamily: "'Bebas Neue', cursive",
                color: "var(--ink-3)",
                letterSpacing: "0.1em",
              }}
            >
              Start a conversation
            </h2>
            <p className="text-xs mb-8" style={{ color: "var(--ink-4)" }}>
              Using your ChatGPT subscription
            </p>
            <div className="flex flex-wrap gap-2 justify-center max-w-lg">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="px-3 py-2 rounded-lg text-xs transition-all text-left"
                  style={{
                    background: "var(--surface-2)",
                    border: "1px solid var(--surface-3)",
                    color: "var(--ink-3)",
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.borderColor = "var(--amber-dim)";
                    e.currentTarget.style.color = "var(--amber)";
                    e.currentTarget.style.background = "var(--amber-glow)";
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.borderColor = "var(--surface-3)";
                    e.currentTarget.style.color = "var(--ink-3)";
                    e.currentTarget.style.background = "var(--surface-2)";
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto px-4 py-6 flex flex-col gap-6">
            {messages.map((msg, i) => (
              <MessageBubble
                key={msg.id}
                role={msg.role}
                content={msg.content}
                streaming={
                  streaming &&
                  i === messages.length - 1 &&
                  msg.role === "assistant"
                }
              />
            ))}
            {streaming && messages[messages.length - 1]?.content === "" && (
              <div className="flex items-center gap-2 pl-10 text-xs" style={{ color: "var(--ink-3)" }}>
                <Loader2 size={12} className="animate-spin" />
                <span>Thinking...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error bar */}
      {error && (
        <div
          className="shrink-0 px-4 py-2 text-xs text-center"
          style={{ background: "#160e0e", color: "#fca5a5", borderTop: "1px solid #3f1616" }}
        >
          {error}{" "}
          <button
            onClick={() => setError(null)}
            className="underline ml-2 opacity-70 hover:opacity-100"
          >
            dismiss
          </button>
        </div>
      )}

      {/* Input area */}
      <div
        className="relative z-20 shrink-0 px-4 py-3"
        style={{
          background: "var(--surface-1)",
          borderTop: "1px solid var(--surface-3)",
        }}
      >
        <div className="max-w-3xl mx-auto flex gap-2 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              resizeInput();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Message Codex…  (Shift+Enter for newline)"
            rows={1}
            className="flex-1 resize-none rounded-xl px-4 py-3 text-sm outline-none transition-all placeholder:text-ink-3"
            style={{
              background: "var(--surface-2)",
              border: "1px solid var(--surface-3)",
              color: "var(--ink)",
              minHeight: "48px",
              maxHeight: "180px",
              fontFamily: "'JetBrains Mono', monospace",
              lineHeight: "1.6",
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = "var(--amber-dim)";
              e.currentTarget.style.boxShadow =
                "0 0 0 3px var(--amber-glow)";
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = "var(--surface-3)";
              e.currentTarget.style.boxShadow = "none";
            }}
            disabled={streaming}
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || streaming}
            className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center transition-all"
            style={{
              background: input.trim() && !streaming
                ? "var(--amber)"
                : "var(--surface-3)",
              color: input.trim() && !streaming ? "#0e0e10" : "var(--ink-4)",
              cursor: input.trim() && !streaming ? "pointer" : "not-allowed",
            }}
          >
            {streaming ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
          </button>
        </div>
        <div
          className="max-w-3xl mx-auto mt-2 text-center text-[10px] tracking-wider"
          style={{ color: "var(--ink-4)" }}
        >
          ∅ API COST · CHATGPT PRO/PLUS SUBSCRIPTION
        </div>
      </div>
    </div>
  );
}
