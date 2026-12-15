import { NextResponse } from "next/server";
import { db } from "@/db";
import { musicQueue, auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const addTrackSchema = z.object({
  guildId: z.string().min(1),
  title: z.string().min(1).max(120),
  artist: z.string().min(1).max(100).default("Artista Verificado"),
  source: z.enum(["Spotify", "YouTube", "SoundCloud"]).default("Spotify"),
  requestedBy: z.string().default("AdminDemo"),
  durationSec: z.number().int().min(30).max(3600).default(215),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = addTrackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Pista inválida", details: parsed.error.issues }, { status: 400 });
    }
    const existing = await db
      .select()
      .from(musicQueue)
      .where(eq(musicQueue.guildId, parsed.data.guildId))
      .orderBy(asc(musicQueue.position));
    const hasPlaying = existing.some((t) => t.status === "playing");
    const nextPos = (existing[existing.length - 1]?.position ?? 0) + 1;

    const [track] = await db
      .insert(musicQueue)
      .values({
        ...parsed.data,
        status: hasPlaying ? "queued" : "playing",
        position: nextPos,
      })
      .returning();

    await db.insert(auditLogs).values({
      guildId: parsed.data.guildId,
      category: "MUSIC",
      action: "Pista añadida a la cola DJ",
      actor: parsed.data.requestedBy,
      details: `${track.title} — ${track.artist} (${track.source})`,
      severity: "info",
    });

    return NextResponse.json({ track }, { status: 201 });
  } catch (err) {
    console.error("POST /api/music error:", err);
    return NextResponse.json({ error: "Error añadiendo pista" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const guildId = String(body.guildId || "");
    const action = String(body.action || "");
    const trackId = Number(body.trackId || 0);

    const tracks = await db
      .select()
      .from(musicQueue)
      .where(eq(musicQueue.guildId, guildId))
      .orderBy(asc(musicQueue.position));

    if (action === "skip") {
      const current = tracks.find((t) => t.status === "playing");
      const next = tracks.find((t) => t.status === "queued");
      if (current) {
        await db.update(musicQueue).set({ status: "played" }).where(eq(musicQueue.id, current.id));
      }
      if (next) {
        await db.update(musicQueue).set({ status: "playing" }).where(eq(musicQueue.id, next.id));
      }
      return NextResponse.json({ ok: true, nowPlaying: next ?? null });
    }

    if (action === "play" && trackId) {
      for (const t of tracks) {
        if (t.status === "playing") {
          await db.update(musicQueue).set({ status: "queued" }).where(eq(musicQueue.id, t.id));
        }
      }
      await db.update(musicQueue).set({ status: "playing" }).where(eq(musicQueue.id, trackId));
      return NextResponse.json({ ok: true });
    }

    if (action === "clear") {
      await db.delete(musicQueue).where(eq(musicQueue.guildId, guildId));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/music error:", err);
    return NextResponse.json({ error: "Error controlando reproductor" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    await db.delete(musicQueue).where(eq(musicQueue.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/music error:", err);
    return NextResponse.json({ error: "Error eliminando pista" }, { status: 500 });
  }
}
