"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import type { Components } from "react-markdown";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}

// Custom dark theme matching the app palette
const codeTheme: Record<string, React.CSSProperties> = {
  'code[class*="language-"]': {
    color: "#e8e6df",
    background: "none",
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: "0.82rem",
    lineHeight: "1.7",
  },
  'pre[class*="language-"]': {
    background: "#0a0a0c",
    padding: "1rem",
    borderRadius: "8px",
    overflow: "auto",
  },
  keyword: { color: "#fbbf24" },
  string: { color: "#86efac" },
  number: { color: "#f9a8d4" },
  comment: { color: "#5c5850", fontStyle: "italic" },
  function: { color: "#93c5fd" },
  "class-name": { color: "#c4b5fd" },
  operator: { color: "#9e9a90" },
  punctuation: { color: "#9e9a90" },
  boolean: { color: "#fb923c" },
  constant: { color: "#fbbf24" },
  variable: { color: "#e8e6df" },
  property: { color: "#93c5fd" },
  builtin: { color: "#c4b5fd" },
  tag: { color: "#f87171" },
  "attr-name": { color: "#fbbf24" },
  "attr-value": { color: "#86efac" },
};

const components: Components = {
  code(props) {
    const { children, className } = props;
    const match = /language-(\w+)/.exec(className || "");
    const inline = !className;

    if (!inline && match) {
      return (
        <div className="my-3 rounded-lg overflow-hidden border" style={{ borderColor: "var(--surface-4)" }}>
          <div
            className="flex items-center justify-between px-3 py-1.5 text-xs"
            style={{
              background: "var(--surface-3)",
              color: "var(--ink-3)",
              borderBottom: "1px solid var(--surface-4)",
            }}
          >
            <span className="uppercase tracking-wider">{match[1]}</span>
          </div>
          <SyntaxHighlighter
            style={codeTheme}
            language={match[1]}
            PreTag="div"
            customStyle={{
              margin: 0,
              background: "#0a0a0c",
              padding: "1rem",
              fontSize: "0.82rem",
              lineHeight: "1.7",
            }}
          >
            {String(children).replace(/\n$/, "")}
          </SyntaxHighlighter>
        </div>
      );
    }

    return (
      <code
        className="rounded px-1 py-0.5 text-xs"
        style={{
          background: "var(--surface-3)",
          border: "1px solid var(--surface-4)",
          color: "var(--amber)",
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        {children}
      </code>
    );
  },
  pre({ children }) {
    return <>{children}</>;
  },
};

export default function MessageBubble({
  role,
  content,
  streaming,
}: MessageBubbleProps) {
  const isUser = role === "user";

  return (
    <div className={`flex gap-3 animate-fade-up ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      <div
        className="shrink-0 w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold mt-0.5"
        style={
          isUser
            ? { background: "var(--amber-glow)", color: "var(--amber)", border: "1px solid var(--amber-dim)" }
            : { background: "var(--surface-3)", color: "var(--ink-3)", border: "1px solid var(--surface-4)" }
        }
      >
        {isUser ? "U" : "⬡"}
      </div>

      {/* Bubble */}
      <div className={`max-w-[78%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
        <div
          className="text-[10px] uppercase tracking-widest mb-0.5"
          style={{ color: isUser ? "var(--amber-dim)" : "var(--ink-3)" }}
        >
          {isUser ? "you" : "codex"}
        </div>

        <div
          className="rounded-xl px-4 py-3 text-sm leading-relaxed prose-codex"
          style={
            isUser
              ? {
                  background: "var(--surface-2)",
                  border: "1px solid var(--surface-4)",
                  color: "var(--ink)",
                }
              : {
                  background: "var(--surface-1)",
                  border: "1px solid var(--surface-3)",
                  color: "var(--ink-2)",
                }
          }
        >
          {isUser ? (
            <span className="whitespace-pre-wrap">{content}</span>
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
              {content}
            </ReactMarkdown>
          )}
          {streaming && (
            <span
              className="inline-block w-[2px] h-[1em] ml-0.5 align-text-bottom animate-cursor-blink"
              style={{ background: "var(--amber)" }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
