"use client";

import { useState } from "react";
import { Monitor, Terminal, Loader2, AlertCircle } from "lucide-react";

interface LoginScreenProps {
  onAuthenticated: () => void;
}

export default function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [mode, setMode] = useState<"idle" | "browser" | "device" | "loading">("idle");
  const [deviceData, setDeviceData] = useState<{
    user_code: string;
    verification_uri: string;
    device_auth_id: string;
    interval: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loginBrowser() {
    setMode("loading");
    setError(null);
    try {
      const res = await fetch("/api/auth", { method: "POST" });
      const { url } = await res.json();
      window.open(url, "_blank", "width=520,height=640");
      setMode("browser");
      // Poll until authenticated
      const interval = setInterval(async () => {
        const check = await fetch("/api/auth");
        const data = await check.json();
        if (data.authenticated) {
          clearInterval(interval);
          onAuthenticated();
        }
      }, 2000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Login failed");
      setMode("idle");
    }
  }

  async function loginDevice() {
    setMode("loading");
    setError(null);
    try {
      const res = await fetch("/api/login/device", { method: "POST" });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setDeviceData(data);
      setMode("device");

      // Poll for token
      const poll = setInterval(async () => {
        const r = await fetch("/api/login/device", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            device_auth_id: data.device_auth_id,
            user_code: data.user_code,
          }),
        });
        const result = await r.json();
        if (result.ok) {
          clearInterval(poll);
          onAuthenticated();
        } else if (result.error) {
          clearInterval(poll);
          setError(result.error);
          setMode("idle");
        }
      }, data.interval);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Login failed");
      setMode("idle");
    }
  }

  return (
    <div className="h-full flex items-center justify-center p-6">
      {/* Grid background */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(var(--surface-4) 1px, transparent 1px), linear-gradient(90deg, var(--surface-4) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="mb-10 text-center">
          <div
            className="text-6xl font-display tracking-widest text-amber-400 mb-2 select-none"
            style={{ fontFamily: "'Bebas Neue', cursive" }}
          >
            CODEX
          </div>
          <div className="text-xs text-ink-3 tracking-[0.2em] uppercase">
            ChatGPT subscription · zero API cost
          </div>
        </div>

        {/* Card */}
        <div
          className="rounded-xl border p-6"
          style={{
            background: "var(--surface-1)",
            borderColor: "var(--surface-4)",
          }}
        >
          {mode === "idle" && (
            <>
              <p className="text-xs text-ink-3 mb-5 leading-relaxed">
                Sign in with your ChatGPT Pro or Plus account to use Codex models
                at no additional cost.
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={loginBrowser}
                  className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm font-medium transition-all duration-150 group"
                  style={{
                    background: "var(--amber)",
                    color: "#0e0e10",
                  }}
                  onMouseOver={(e) =>
                    (e.currentTarget.style.opacity = "0.9")
                  }
                  onMouseOut={(e) =>
                    (e.currentTarget.style.opacity = "1")
                  }
                >
                  <Monitor size={16} />
                  <span>Continue with browser</span>
                  <span className="ml-auto text-xs opacity-60">recommended</span>
                </button>

                <button
                  onClick={loginDevice}
                  className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm transition-all duration-150 border"
                  style={{
                    background: "var(--surface-2)",
                    borderColor: "var(--surface-4)",
                    color: "var(--ink-2)",
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.borderColor = "var(--ink-4)";
                    e.currentTarget.style.color = "var(--ink)";
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.borderColor = "var(--surface-4)";
                    e.currentTarget.style.color = "var(--ink-2)";
                  }}
                >
                  <Terminal size={16} />
                  <span>Device code (headless)</span>
                </button>
              </div>
            </>
          )}

          {mode === "loading" && (
            <div className="flex items-center justify-center gap-3 py-6 text-sm text-ink-3">
              <Loader2 size={16} className="animate-spin" />
              <span>Initializing...</span>
            </div>
          )}

          {mode === "browser" && (
            <div className="text-center py-4">
              <div className="flex items-center justify-center gap-2 mb-3">
                <Loader2 size={14} className="animate-spin text-amber-400" />
                <span className="text-sm text-ink-2">
                  Waiting for browser authorization...
                </span>
              </div>
              <p className="text-xs text-ink-3">
                A browser window should have opened. Complete the login there.
              </p>
              <button
                onClick={() => setMode("idle")}
                className="mt-4 text-xs text-ink-3 underline hover:text-ink-2"
              >
                Cancel
              </button>
            </div>
          )}

          {mode === "device" && deviceData && (
            <div className="text-center py-2">
              <p className="text-xs text-ink-3 mb-4">
                Visit the URL below and enter the code:
              </p>
              <a
                href={deviceData.verification_uri}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-amber-400 hover:opacity-80 break-all"
              >
                {deviceData.verification_uri}
              </a>
              <div
                className="mt-4 rounded-lg py-3 px-6 text-center"
                style={{ background: "var(--surface-3)" }}
              >
                <div
                  className="text-3xl tracking-[0.4em] font-mono font-bold"
                  style={{ color: "var(--amber)" }}
                >
                  {deviceData.user_code}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-ink-3">
                <Loader2 size={12} className="animate-spin" />
                <span>Polling for authorization...</span>
              </div>
            </div>
          )}

          {error && (
            <div
              className="mt-4 flex items-start gap-2 rounded-lg p-3 text-xs"
              style={{ background: "#160e0e", color: "#fca5a5" }}
            >
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-ink-4">
          Tokens saved to ~/.codex-chat/tokens.json
        </p>
      </div>
    </div>
  );
}
