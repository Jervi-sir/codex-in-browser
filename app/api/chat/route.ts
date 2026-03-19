import { NextRequest } from "next/server";
import { createChatStream } from "@/lib/codex";
import type { Message } from "@/lib/codex";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      messages: Message[];
      model?: string;
    };

    if (!body.messages?.length) {
      return new Response("Missing messages", { status: 400 });
    }

    const stream = await createChatStream(body.messages, body.model);

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";

    if (message === "NOT_AUTHENTICATED") {
      return new Response(
        JSON.stringify({ error: "not_authenticated" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    console.error("[chat]", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
