"use client";

import { useState, useEffect } from "react";
import LoginScreen from "@/components/LoginScreen";
import ChatInterface from "@/components/ChatInterface";

interface AuthState {
  authenticated: boolean;
  account_id: string | null;
}

export default function Home() {
  const [auth, setAuth] = useState<AuthState | null>(null);

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((data) => setAuth(data))
      .catch(() => setAuth({ authenticated: false, account_id: null }));
  }, []);

  // Loading
  if (auth === null) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div
            className="text-4xl tracking-widest select-none"
            style={{ fontFamily: "'Bebas Neue', cursive", color: "var(--amber)" }}
          >
            CODEX
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-1 h-1 rounded-full"
                style={{
                  background: "var(--ink-4)",
                  animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
                }}
              />
            ))}
          </div>
          <style>{`
            @keyframes pulse {
              0%, 100% { opacity: 0.2; transform: scale(1); }
              50% { opacity: 1; transform: scale(1.4); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  if (!auth.authenticated) {
    return (
      <LoginScreen
        onAuthenticated={() =>
          fetch("/api/auth")
            .then((r) => r.json())
            .then(setAuth)
        }
      />
    );
  }

  return (
    <ChatInterface
      accountId={auth.account_id}
      onLogout={() => setAuth({ authenticated: false, account_id: null })}
    />
  );
}
