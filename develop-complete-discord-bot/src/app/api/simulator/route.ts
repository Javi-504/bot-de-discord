import { NextResponse } from "next/server";
import { db } from "@/db";
import { simMessages } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { processInteractiveButton, processSimulatorMessage } from "@/lib/bot-engine";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const postSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("message"),
    guildId: z.string().min(1),
    channelName: z.string().min(1),
    authorUsername: z.string().min(1).default("AdminDemo"),
    input: z.string().min(1).max(2000),
  }),
  z.object({
    mode: z.literal("button"),
    guildId: z.string().min(1),
    channelName: z.string().min(1),
    actorUsername: z.string().min(1).default("AdminDemo"),
    messageId: z.number().int(),
    action: z.string().min(1),
    payload: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  }),
  z.object({
    mode: z.literal("reaction"),
    messageId: z.number().int(),
    emoji: z.string().min(1),
  }),
]);

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Solicitud inválida", details: parsed.error.issues }, { status: 400 });
    }

    if (parsed.data.mode === "reaction") {
      const targetEmoji = parsed.data.emoji;
      const [msg] = await db
        .select()
        .from(simMessages)
        .where(eq(simMessages.id, parsed.data.messageId))
        .limit(1);
      if (!msg) return NextResponse.json({ error: "Mensaje no encontrado" }, { status: 404 });

      const nextReactions = [...msg.reactions];
      const idx = nextReactions.findIndex((r) => r.emoji === targetEmoji);
      if (idx >= 0) {
        const cur = nextReactions[idx];
        const toggled = !cur.reacted;
        nextReactions[idx] = {
          ...cur,
          reacted: toggled,
          count: Math.max(0, cur.count + (toggled ? 1 : -1)),
        };
      } else {
        nextReactions.push({ emoji: targetEmoji, count: 1, reacted: true });
      }
      const [updated] = await db
        .update(simMessages)
        .set({ reactions: nextReactions })
        .where(eq(simMessages.id, msg.id))
        .returning();
      return NextResponse.json({ message: updated });
    }

    if (parsed.data.mode === "button") {
      const result = await processInteractiveButton({
        guildId: parsed.data.guildId,
        channelName: parsed.data.channelName,
        actorUsername: parsed.data.actorUsername,
        messageId: parsed.data.messageId,
        action: parsed.data.action,
        payload: parsed.data.payload,
      });
      return NextResponse.json(result);
    }

    const result = await processSimulatorMessage({
      guildId: parsed.data.guildId,
      channelName: parsed.data.channelName,
      authorUsername: parsed.data.authorUsername,
      rawInput: parsed.data.input,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/simulator error:", err);
    return NextResponse.json({ error: "Error ejecutando acción en el simulador" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const guildId = searchParams.get("guildId");
    const channelName = searchParams.get("channelName");
    if (!guildId || !channelName) {
      return NextResponse.json({ error: "Faltan guildId y channelName" }, { status: 400 });
    }
    await db
      .delete(simMessages)
      .where(and(eq(simMessages.guildId, guildId), eq(simMessages.channelName, channelName)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/simulator error:", err);
    return NextResponse.json({ error: "Error limpiando canal" }, { status: 500 });
  }
}
