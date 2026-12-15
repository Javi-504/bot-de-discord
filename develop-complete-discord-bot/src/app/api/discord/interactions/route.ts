import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { db } from "@/db";
import { guilds } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { processSimulatorMessage } from "@/lib/bot-engine";

export const dynamic = "force-dynamic";

function verifyDiscordSignature(
  rawBody: string,
  signatureHex: string,
  timestamp: string,
  publicKeyHex: string
): boolean {
  try {
    // Wrap raw 32-byte Ed25519 public key into SPKI DER header (12-byte prefix)
    const spkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
    const pubKeyDer = Buffer.concat([spkiPrefix, Buffer.from(publicKeyHex, "hex")]);
    const keyObject = crypto.createPublicKey({ key: pubKeyDer, format: "der", type: "spki" });
    return crypto.verify(
      null,
      Buffer.from(timestamp + rawBody),
      keyObject,
      Buffer.from(signatureHex, "hex")
    );
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const publicKey = process.env.DISCORD_PUBLIC_KEY;

    if (publicKey) {
      const signature = request.headers.get("x-signature-ed25519") || "";
      const timestamp = request.headers.get("x-signature-timestamp") || "";
      if (!signature || !timestamp || !verifyDiscordSignature(rawBody, signature, timestamp, publicKey)) {
        return new NextResponse("Invalid request signature", { status: 401 });
      }
    }

    const interaction = JSON.parse(rawBody);

    // Type 1: Discord PING verification
    if (interaction.type === 1) {
      return NextResponse.json({ type: 1 });
    }

    // Type 2: Slash Command Application Command
    if (interaction.type === 2 && interaction.data?.name) {
      await ensureSeeded();
      const [firstGuild] = await db.select().from(guilds).limit(1);
      if (!firstGuild) {
        return NextResponse.json({
          type: 4,
          data: { content: "Aetheria Bot inicializando base de datos..." },
        });
      }

      const cmdName = String(interaction.data.name);
      const opts = Array.isArray(interaction.data.options)
        ? interaction.data.options.map((o: { value?: unknown }) => String(o.value ?? "")).join(" ")
        : "";
      const username =
        interaction.member?.user?.username ||
        interaction.user?.username ||
        "DiscordUser";

      const result = await processSimulatorMessage({
        guildId: firstGuild.id,
        channelName: "general",
        authorUsername: username,
        rawInput: `/${cmdName}${opts ? ` ${opts}` : ""}`,
      });

      const botReply = result.botMessages[0];
      const discordEmbeds = botReply?.embed
        ? [
            {
              title: botReply.embed.title,
              description: botReply.embed.description,
              color: botReply.embed.color
                ? parseInt(botReply.embed.color.replace("#", ""), 16)
                : 0x5865f2,
              fields: (botReply.embed.fields ?? []).map((f) => ({
                name: f.name,
                value: f.value,
                inline: Boolean(f.inline),
              })),
              footer: botReply.embed.footer ? { text: botReply.embed.footer } : undefined,
            },
          ]
        : [];

      return NextResponse.json({
        type: 4,
        data: {
          content: botReply?.content || undefined,
          embeds: discordEmbeds.length > 0 ? discordEmbeds : undefined,
        },
      });
    }

    return NextResponse.json({
      type: 4,
      data: { content: "⚡ Interacción procesada por Aetheria Omni-Bot." },
    });
  } catch (err) {
    console.error("POST /api/discord/interactions error:", err);
    return NextResponse.json({ error: "Error procesando interacción" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/discord/interactions",
    ed25519Configured: Boolean(process.env.DISCORD_PUBLIC_KEY),
    description: "Endpoint oficial HTTP de Interacciones de Discord para Aetheria Omni-Bot.",
  });
}
