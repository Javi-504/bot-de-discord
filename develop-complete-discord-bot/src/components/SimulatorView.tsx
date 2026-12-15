"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Hash,
  Send,
  Trash2,
  ShieldAlert,
  Sparkles,
  Users,
  Volume2,
  Check,
  Bot,
} from "lucide-react";
import type { HydratedGuildState } from "@/types/dashboard";
import type { EmbedButton } from "@/db/schema";
import { BOT_COMMANDS } from "@/lib/bot-catalog";
import { DiscordEmbedPreview, renderDiscordMarkdown } from "./DiscordEmbedPreview";

const CHANNELS = [
  { name: "general", label: "general", topic: "Chat principal — AutoMod y XP activos en vivo" },
  { name: "comandos", label: "comandos", topic: "Prueba los 35+ Slash Commands y comandos custom" },
  { name: "moderacion", label: "moderacion", topic: "Sanciones /warn, /timeout, /kick, /ban, /modlogs" },
  { name: "economia", label: "economia", topic: "/daily, /work, /crime, /shop, /buy, /slots, /coinflip" },
  { name: "soporte-tickets", label: "soporte-tickets", topic: "Panel interactivo de Tickets de soporte" },
  { name: "sorteos", label: "sorteos", topic: "Giveaways activos y botones de participación" },
  { name: "musica", label: "musica", topic: "Cola DJ Hi-Fi: /play, /queue, /skip, /nowplaying" },
  { name: "bienvenidas", label: "bienvenidas", topic: "Previsualiza /welcome y paneles /roles" },
];

const QUICK_TESTS = [
  { label: "📚 /help", cmd: "/help" },
  { label: "🛡️ Probar AutoMod", cmd: "Hola entren por nitrogratis aqui!" },
  { label: "✦ /daily", cmd: "/daily" },
  { label: "💼 /work", cmd: "/work" },
  { label: "🎰 /slots 200", cmd: "/slots 200" },
  { label: "🛒 /shop", cmd: "/shop" },
  { label: "🏆 /rank", cmd: "/rank" },
  { label: "📊 /poll", cmd: "/poll ¿Mejor módulo? | AutoMod | Economía | Tickets" },
  { label: "🎧 /play", cmd: "/play Daft Punk - Instant Crush" },
  { label: "👋 /welcome", cmd: "/welcome" },
];

interface SimulatorViewProps {
  state: HydratedGuildState;
  initialCommand?: string;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

export function SimulatorView({
  state,
  initialCommand,
  onRefresh,
  onToast,
}: SimulatorViewProps) {
  const { guild, members, simMessages, customCommands } = state;
  const [channel, setChannel] = useState("general");
  const [input, setInput] = useState(initialCommand || "");
  const [sending, setSending] = useState(false);
  const [activeUser, setActiveUser] = useState(members[0]?.username || "AdminDemo");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialCommand) {
      setInput(initialCommand);
    }
  }, [initialCommand]);

  useEffect(() => {
    if (!members.some((m) => m.username === activeUser) && members[0]) {
      setActiveUser(members[0].username);
    }
  }, [members, activeUser]);

  const channelMessages = useMemo(
    () => simMessages.filter((m) => m.channelName === channel),
    [simMessages, channel]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [channelMessages.length, channel]);

  const autocompleteItems = useMemo(() => {
    if (!input.startsWith("/")) return [];
    const q = input.slice(1).split(" ")[0].toLowerCase();
    if (input.includes(" ")) return [];
    const builtIns = BOT_COMMANDS.map((c) => ({
      name: c.name,
      usage: c.usage,
      description: c.description,
      category: c.category as string,
      example: c.example,
    }));
    const customs = customCommands
      .filter((c) => c.enabled)
      .map((c) => ({
        name: c.trigger,
        usage: `/${c.trigger}`,
        description: c.description,
        category: "Personalizado",
        example: `/${c.trigger}`,
      }));
    return [...customs, ...builtIns]
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [input, customCommands]);

  const sendRawInput = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInput("");
    try {
      const res = await fetch("/api/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "message",
          guildId: guild.id,
          channelName: channel,
          authorUsername: activeUser,
          input: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Error en simulador", "error");
      } else if (data.blockedByAutomod) {
        onToast(data.systemNotice || "Mensaje bloqueado por AutoMod", "warning");
      }
      await onRefresh();
    } catch {
      onToast("Error de conexión con el motor del bot", "error");
    } finally {
      setSending(false);
    }
  };

  const handleButtonClick = async (messageId: number, btn: EmbedButton) => {
    if (sending) return;
    setSending(true);
    try {
      await fetch("/api/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "button",
          guildId: guild.id,
          channelName: channel,
          actorUsername: activeUser,
          messageId,
          action: btn.action || "run_command",
          payload: btn.payload,
        }),
      });
      await onRefresh();
    } finally {
      setSending(false);
    }
  };

  const handleReactionClick = async (messageId: number, emoji: string) => {
    await fetch("/api/simulator", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "reaction", messageId, emoji }),
    });
    await onRefresh();
  };

  const handleClearChannel = async () => {
    await fetch(
      `/api/simulator?guildId=${encodeURIComponent(guild.id)}&channelName=${encodeURIComponent(channel)}`,
      { method: "DELETE" }
    );
    onToast(`Canal #${channel} limpiado`);
    await onRefresh();
  };

  const currentTopic = CHANNELS.find((c) => c.name === channel)?.topic ?? "";

  return (
    <div className="flex h-[calc(100vh-118px)] min-h-[620px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#313338] shadow-2xl">
      {/* Top Quick Test Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/30 bg-[#1E1F22] px-4 py-2.5">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#5865F2]/20 px-2 py-1 text-[11px] font-semibold text-indigo-300">
            <Sparkles className="h-3 w-3" /> Pruebas 1-Clic:
          </span>
          {QUICK_TESTS.map((qt) => (
            <button
              key={qt.label}
              type="button"
              disabled={sending}
              onClick={() => sendRawInput(qt.cmd)}
              className="shrink-0 rounded-md border border-white/[0.07] bg-[#2B2D31] px-2.5 py-1 text-[11.5px] font-medium text-slate-200 transition hover:border-[#5865F2]/50 hover:bg-[#383A40] cursor-pointer disabled:opacity-50"
            >
              {qt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-slate-400">Chatear como:</span>
          <select
            value={activeUser}
            onChange={(e) => setActiveUser(e.target.value)}
            className="rounded-md border border-white/10 bg-[#2B2D31] px-2 py-1 text-xs font-medium text-white focus:border-[#5865F2] focus:outline-none"
          >
            {members.map((m) => (
              <option key={m.id} value={m.username}>
                @{m.username} (Nv.{m.level})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Discord 3-Column Layout */}
      <div className="flex min-h-0 flex-1">
        {/* Channels Sidebar */}
        <aside className="hidden w-56 shrink-0 flex-col border-r border-black/25 bg-[#2B2D31] md:flex">
          <div className="border-b border-black/25 px-4 py-3">
            <div className="flex items-center gap-2 font-semibold text-white text-sm truncate">
              <span>{guild.iconEmoji}</span>
              <span className="truncate">{guild.name}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Simulador Live • PostgreSQL
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Canales de Texto
            </div>
            {CHANNELS.map((ch) => {
              const count = simMessages.filter((m) => m.channelName === ch.name).length;
              const active = channel === ch.name;
              return (
                <button
                  key={ch.name}
                  type="button"
                  onClick={() => setChannel(ch.name)}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-sm transition cursor-pointer ${
                    active
                      ? "bg-[#404249] font-medium text-white"
                      : "text-[#949BA4] hover:bg-[#35373C] hover:text-slate-200"
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Hash className="h-4 w-4 shrink-0 text-[#80848E]" />
                    <span className="truncate">{ch.label}</span>
                  </span>
                  {count > 0 && (
                    <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="mt-4 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Canal de Voz DJ
            </div>
            <div className="rounded-md bg-[#232428] px-2.5 py-2 text-xs text-slate-300">
              <div className="flex items-center gap-1.5 font-medium text-emerald-400">
                <Volume2 className="h-3.5 w-3.5" />
                Sala Hi-Fi Aetheria
              </div>
              <div className="mt-1 truncate text-[11px] text-slate-400">
                {state.musicQueue.find((t) => t.status === "playing")?.title || "Sin música activa"}
              </div>
            </div>
          </div>

          <div className="border-t border-black/25 bg-[#232428] p-2.5 flex items-center gap-2.5">
            <img
              src="/images/aetheria-avatar.png"
              alt="Bot"
              className="h-8 w-8 rounded-full object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">{guild.botNickname}</div>
              <div className="truncate text-[10px] text-emerald-400">● Motor Activo</div>
            </div>
          </div>
        </aside>

        {/* Main Chat Area */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#313338]">
          {/* Channel Header */}
          <div className="flex items-center justify-between border-b border-black/25 px-4 py-2.5 shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Hash className="h-5 w-5 text-[#80848E] shrink-0" />
              <span className="font-semibold text-white text-sm">{channel}</span>
              <span className="hidden text-xs text-[#949BA4] truncate border-l border-white/10 pl-2 sm:inline">
                {currentTopic}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="rounded bg-[#1E1F22] px-2 py-1 text-xs text-white md:hidden"
              >
                {CHANNELS.map((c) => (
                  <option key={c.name} value={c.name}>
                    #{c.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleClearChannel}
                title="Limpiar mensajes del canal"
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-400 hover:bg-white/5 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Limpiar</span>
              </button>
            </div>
          </div>

          {/* Message Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {channelMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center py-12">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#404249] text-white mb-3">
                  <Hash className="h-7 w-7" />
                </div>
                <h3 className="text-lg font-bold text-white">¡Te damos la bienvenida a #{channel}!</h3>
                <p className="mt-1 max-w-md text-xs text-[#949BA4]">
                  Escribe <code className="rounded bg-[#1E1F22] px-1.5 py-0.5 text-cyan-300">/help</code> o usa los botones de pruebas rápidas arriba para ver a {guild.botNickname} responder en tiempo real.
                </p>
              </div>
            ) : (
              channelMessages.map((msg) => (
                <div key={msg.id} className="group flex items-start gap-3.5 hover:bg-black/[0.08] -mx-2 px-2 py-1 rounded">
                  {msg.isBot ? (
                    <img
                      src="/images/aetheria-avatar.png"
                      alt="Aetheria"
                      className="mt-0.5 h-10 w-10 shrink-0 rounded-full object-cover border border-[#5865F2]/40"
                    />
                  ) : (
                    <div
                      className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold text-sm text-white"
                      style={{ backgroundColor: msg.authorRoleColor || "#5865F2" }}
                    >
                      {msg.authorUsername.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-sm font-semibold"
                        style={{ color: msg.isBot ? "#FFFFFF" : msg.authorRoleColor || "#FFFFFF" }}
                      >
                        {msg.authorUsername}
                      </span>
                      {msg.isBot && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#5865F2] px-1.5 py-0.2 text-[10px] font-bold text-white">
                          <Check className="h-2.5 w-2.5 stroke-[3]" /> APP
                        </span>
                      )}
                      <span className="text-[11px] text-[#949BA4]">
                        {new Date(msg.createdAt).toLocaleTimeString("es-ES", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    {msg.content && (
                      <div className="text-[14px] leading-relaxed text-[#DBDEE1] break-words">
                        {renderDiscordMarkdown(msg.content)}
                      </div>
                    )}

                    {(msg.embed || msg.components.length > 0 || msg.reactions.length > 0) && (
                      <DiscordEmbedPreview
                        embed={msg.embed}
                        components={msg.components}
                        reactions={msg.reactions}
                        disabled={sending}
                        onButtonClick={(btn) => handleButtonClick(msg.id, btn)}
                        onReactionClick={(emoji) => handleReactionClick(msg.id, emoji)}
                      />
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input & Slash Autocomplete */}
          <div className="relative px-4 pb-4 pt-1">
            {autocompleteItems.length > 0 && (
              <div className="absolute bottom-full left-4 right-4 mb-2 max-h-72 overflow-y-auto rounded-xl border border-white/10 bg-[#2B2D31] p-1.5 shadow-2xl">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Bot className="h-3.5 w-3.5 text-[#5865F2]" /> Slash Commands de {guild.botNickname}
                </div>
                {autocompleteItems.map((cmd) => (
                  <button
                    key={cmd.name}
                    type="button"
                    onClick={() => setInput(cmd.example)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#404249] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-white">
                          /{cmd.name}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate">{cmd.usage}</span>
                      </div>
                      <div className="text-[11.5px] text-[#B5BAC1] truncate">{cmd.description}</div>
                    </div>
                    <span className="shrink-0 rounded bg-[#1E1F22] px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                      {cmd.category}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendRawInput(input);
              }}
              className="flex items-center gap-2 rounded-xl bg-[#383A40] px-3.5 py-2.5 border border-white/[0.06] focus-within:border-[#5865F2]/70"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Enviar mensaje o comando (/help, ${guild.prefix}daily...) en #${channel}`}
                className="flex-1 bg-transparent text-sm text-white placeholder-[#949BA4] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4752C4] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? "..." : "Enviar"}
              </button>
            </form>
          </div>
        </div>

        {/* Right Members List */}
        <aside className="hidden w-60 shrink-0 flex-col border-l border-black/25 bg-[#2B2D31] xl:flex">
          <div className="border-b border-black/25 px-3.5 py-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#949BA4] flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> Miembros — {members.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {/* Bot Entry */}
            <div className="flex items-center gap-2.5 rounded-lg bg-[#232428] px-2.5 py-2">
              <div className="relative">
                <img
                  src="/images/aetheria-avatar.png"
                  alt="Bot"
                  className="h-8 w-8 rounded-full object-cover"
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#232428] bg-emerald-500" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-semibold text-white">{guild.botNickname}</span>
                  <span className="rounded bg-[#5865F2] px-1 text-[9px] font-bold text-white">APP</span>
                </div>
                <div className="truncate text-[10px] text-[#949BA4]">{guild.botActivity}</div>
              </div>
            </div>

            {members.map((m) => (
              <div
                key={m.id}
                onClick={() => setActiveUser(m.username)}
                className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition cursor-pointer ${
                  activeUser === m.username ? "bg-[#404249]" : "hover:bg-[#35373C]"
                }`}
              >
                <div className="relative shrink-0">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {m.username.slice(0, 2).toUpperCase()}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#2B2D31] ${
                      m.status === "online"
                        ? "bg-emerald-500"
                        : m.status === "idle"
                          ? "bg-amber-400"
                          : m.status === "dnd"
                            ? "bg-rose-500"
                            : "bg-slate-500"
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold" style={{ color: m.roleColor }}>
                      {m.displayName}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">Nv.{m.level}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-[#949BA4]">
                    <span className="tabular-nums">
                      {m.wallet.toLocaleString()} {guild.economyConfig.currencySymbol}
                    </span>
                    {m.warningsCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-amber-400">
                        <ShieldAlert className="h-2.5 w-2.5" /> {m.warningsCount}w
                      </span>
                    )}
                    {m.isMuted && <span className="text-rose-400">🔇</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
