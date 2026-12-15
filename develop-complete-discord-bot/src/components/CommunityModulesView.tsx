"use client";

import React, { useState, useEffect } from "react";
import {
  UserPlus,
  Layers,
  Gift,
  Music,
  Save,
  Plus,
  Trash2,
  Play,
  Pause,
  SkipForward,
  Trophy,
  RefreshCw,
} from "lucide-react";
import type { HydratedGuildState } from "@/types/dashboard";
import type { WelcomeConfig } from "@/db/schema";

interface CommunityModulesViewProps {
  state: HydratedGuildState;
  onPatchGuild: (patch: Record<string, unknown>, msg?: string) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

function formatSec(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function CommunityModulesView({
  state,
  onPatchGuild,
  onRefresh,
  onToast,
}: CommunityModulesViewProps) {
  const { guild, reactionRolePanels, giveaways, musicQueue, members } = state;
  const [sub, setSub] = useState<"welcome" | "roles" | "giveaways" | "music">("welcome");

  // Welcome state
  const [welcome, setWelcome] = useState<WelcomeConfig>(guild.welcomeConfig);
  const [newAutoRole, setNewAutoRole] = useState("");

  // New Role Panel state
  const [panelTitle, setPanelTitle] = useState("");
  const [panelDesc, setPanelDesc] = useState("");
  const [panelRolesRaw, setPanelRolesRaw] = useState("🎨 Arte, 📸 Fotografía, 🎬 Cine");

  // New Giveaway state
  const [gwPrize, setGwPrize] = useState("");
  const [gwDesc, setGwDesc] = useState("Participa con un clic en #sorteos.");
  const [gwWinners, setGwWinners] = useState(1);
  const [gwHours, setGwHours] = useState(24);

  // Music state
  const [isPlayingVisual, setIsPlayingVisual] = useState(true);
  const [trackTitle, setTrackTitle] = useState("");
  const [trackArtist, setTrackArtist] = useState("");
  const [trackSource, setTrackSource] = useState<"Spotify" | "YouTube" | "SoundCloud">("Spotify");

  useEffect(() => {
    setWelcome(guild.welcomeConfig);
  }, [guild.id, guild.welcomeConfig]);

  const currentMember = members.find((m) => m.username === "AdminDemo") ?? members[0];

  const handleToggleReactionRole = async (panelId: number, roleId: string) => {
    const res = await fetch("/api/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ panelId, roleId, username: "AdminDemo" }),
    });
    if (res.ok) {
      const data = await res.json();
      onToast(data.added ? `Rol "${data.roleName}" asignado` : `Rol "${data.roleName}" retirado`);
      await onRefresh();
    }
  };

  const handleCreatePanel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!panelTitle.trim()) return;
    const palette = ["#5865F2", "#00D2FF", "#22C55E", "#F59E0B", "#EC4899", "#A855F7"];
    const roles = panelRolesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((item, idx) => {
        const parts = item.split(" ");
        const emoji = parts.length > 1 ? parts[0] : "⭐";
        const label = parts.length > 1 ? parts.slice(1).join(" ") : item;
        return {
          id: `rr-${Date.now()}-${idx}`,
          emoji,
          label,
          roleName: label,
          roleColor: palette[idx % palette.length],
          membersCount: 1,
        };
      });

    const res = await fetch("/api/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guildId: guild.id,
        title: panelTitle.trim(),
        description: panelDesc.trim() || "Selecciona los roles que mejor te representen.",
        channelName: "autoroles",
        color: "#5865F2",
        roles,
      }),
    });
    if (res.ok) {
      setPanelTitle("");
      setPanelDesc("");
      onToast("Panel de Autoroles publicado");
      await onRefresh();
    }
  };

  const handleCreateGiveaway = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gwPrize.trim()) return;
    const res = await fetch("/api/giveaways", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guildId: guild.id,
        prize: gwPrize.trim(),
        description: gwDesc.trim() || "Sorteo oficial del servidor.",
        winnersCount: Number(gwWinners) || 1,
        durationHours: Number(gwHours) || 24,
      }),
    });
    if (res.ok) {
      setGwPrize("");
      onToast("Sorteo publicado en #sorteos");
      await onRefresh();
    }
  };

  const handleGiveawayAction = async (id: number, action: "join" | "end" | "reroll") => {
    const res = await fetch("/api/giveaways", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, username: "AdminDemo" }),
    });
    if (res.ok) {
      onToast(
        action === "join"
          ? "¡Participación registrada!"
          : action === "end"
            ? "Sorteo finalizado — ¡Ganador elegido!"
            : "Nuevo ganador seleccionado (Reroll)"
      );
      await onRefresh();
    }
  };

  const handleAddTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackTitle.trim()) return;
    const res = await fetch("/api/music", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guildId: guild.id,
        title: trackTitle.trim(),
        artist: trackArtist.trim() || "Aetheria Audio",
        source: trackSource,
      }),
    });
    if (res.ok) {
      setTrackTitle("");
      setTrackArtist("");
      onToast("Pista añadida a la cola DJ");
      await onRefresh();
    }
  };

  const handleMusicAction = async (action: "skip" | "play" | "clear", trackId?: number) => {
    await fetch("/api/music", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guildId: guild.id, action, trackId }),
    });
    await onRefresh();
  };

  const activeTracks = musicQueue.filter((t) => t.status !== "played");
  const nowPlaying = activeTracks.find((t) => t.status === "playing") ?? activeTracks[0] ?? null;
  const queuedTracks = activeTracks.filter((t) => t.id !== nowPlaying?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">
            Comunidad, Bienvenidas, Autoroles, Sorteos & Música DJ
          </h1>
          <p className="text-xs text-slate-400">
            Cuatro suites completas para mantener tu servidor de Discord vivo, organizado y divertido.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#121520] p-1">
          {[
            { id: "welcome", label: "Bienvenidas", icon: UserPlus },
            { id: "roles", label: `Autoroles (${reactionRolePanels.length})`, icon: Layers },
            { id: "giveaways", label: `Sorteos (${giveaways.length})`, icon: Gift },
            { id: "music", label: `Música DJ (${activeTracks.length})`, icon: Music },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSub(tab.id as typeof sub)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  sub === tab.id ? "bg-[#5865F2] text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. WELCOME */}
      {sub === "welcome" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-6 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Configuración de Bienvenidas</h2>
              <button
                type="button"
                onClick={() => onPatchGuild({ welcomeConfig: welcome }, "Bienvenidas guardadas")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Guardar
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Canal Destino</label>
                <input
                  value={welcome.channelName}
                  onChange={(e) => setWelcome({ ...welcome, channelName: e.target.value })}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Color de Acento</label>
                <input
                  type="color"
                  value={welcome.cardAccentColor}
                  onChange={(e) => setWelcome({ ...welcome, cardAccentColor: e.target.value })}
                  className="h-8 w-full rounded-lg border border-white/10 bg-[#0B0D12] p-0.5 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Título de Bienvenida</label>
              <input
                value={welcome.title}
                onChange={(e) => setWelcome({ ...welcome, title: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Mensaje (`{`{user}`}`, `{`{server}`}`, `{`{memberCount}`}`)</label>
              <textarea
                rows={3}
                value={welcome.message}
                onChange={(e) => setWelcome({ ...welcome, message: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-2.5 text-xs text-white"
              />
            </div>

            <div className="space-y-2 border-t border-white/[0.06] pt-3">
              <label className="block text-xs font-semibold text-white">Auto-Roles al Entrar</label>
              <div className="flex flex-wrap gap-1.5">
                {welcome.autoRoles.map((r) => (
                  <span
                    key={r}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs text-emerald-300"
                  >
                    {r}
                    <button
                      type="button"
                      onClick={() =>
                        setWelcome({ ...welcome, autoRoles: welcome.autoRoles.filter((x) => x !== r) })
                      }
                      className="hover:text-white cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newAutoRole}
                  onChange={(e) => setNewAutoRole(e.target.value)}
                  placeholder="Añadir auto-rol..."
                  className="flex-1 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newAutoRole.trim()) {
                      setWelcome({ ...welcome, autoRoles: [...welcome.autoRoles, newAutoRole.trim()] });
                      setNewAutoRole("");
                    }
                  }}
                  className="rounded-lg bg-white/10 px-3 text-xs text-white hover:bg-white/15 cursor-pointer"
                >
                  + Añadir
                </button>
              </div>
            </div>
          </div>

          {/* Live Welcome Banner Preview */}
          <div className="xl:col-span-6 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Vista Previa de Tarjeta de Bienvenida</h2>
            <div
              className="relative overflow-hidden rounded-2xl border-2 bg-[#0B0D12] shadow-2xl"
              style={{ borderColor: welcome.cardAccentColor }}
            >
              <img
                src="/images/welcome-banner.png"
                alt="Welcome Banner"
                className="h-56 w-full object-cover opacity-70"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12] via-[#0B0D12]/65 to-transparent flex flex-col items-center justify-center p-6 text-center">
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-full border-2 text-xl font-bold text-white shadow-xl"
                  style={{ backgroundColor: welcome.cardAccentColor, borderColor: "#FFFFFF" }}
                >
                  AD
                </div>
                <h3 className="mt-3 text-lg font-extrabold text-white">
                  {welcome.title.replaceAll("{server}", guild.name).replaceAll("{user}", "@AdminDemo")}
                </h3>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-200">
                  {welcome.message
                    .replaceAll("{server}", guild.name)
                    .replaceAll("{user}", "@AdminDemo")
                    .replaceAll("{memberCount}", String(guild.memberCount + 1))}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {welcome.autoRoles.map((r) => (
                    <span
                      key={r}
                      className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur"
                    >
                      + {r}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. REACTION ROLES */}
      {sub === "roles" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleCreatePanel}
            className="xl:col-span-5 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-3.5"
          >
            <h2 className="text-sm font-semibold text-white">Crear Nuevo Panel de Autoroles</h2>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Título del Panel</label>
              <input
                value={panelTitle}
                onChange={(e) => setPanelTitle(e.target.value)}
                required
                placeholder="Ej: 🎨 Intereses Creativos"
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Descripción</label>
              <input
                value={panelDesc}
                onChange={(e) => setPanelDesc(e.target.value)}
                placeholder="Pulsa los botones para recibir tus roles"
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Roles separados por coma (`Emoji Nombre`)
              </label>
              <input
                value={panelRolesRaw}
                onChange={(e) => setPanelRolesRaw(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#5865F2] py-2 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Publicar Panel en #autoroles
            </button>
          </form>

          <div className="xl:col-span-7 space-y-4">
            {reactionRolePanels.map((panel) => (
              <div
                key={panel.id}
                className="rounded-2xl border border-white/[0.08] bg-[#2B2D31] p-4"
                style={{ borderLeft: `4px solid ${panel.color}` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">{panel.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-300">{panel.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/roles?id=${panel.id}`, { method: "DELETE" });
                      onToast("Panel eliminado");
                      await onRefresh();
                    }}
                    className="rounded p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {panel.roles.map((r) => {
                    const owned = currentMember?.roles.includes(r.roleName);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleToggleReactionRole(panel.id, r.id)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                          owned
                            ? "border-emerald-500/60 bg-emerald-500/20 text-white"
                            : "border-white/10 bg-[#383A40] text-slate-200 hover:bg-[#43464E]"
                        }`}
                      >
                        <span>{r.emoji}</span>
                        <span>{r.label}</span>
                        <span className="rounded bg-black/25 px-1.5 py-0.2 font-mono text-[10px] text-slate-300">
                          {r.membersCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. GIVEAWAYS */}
      {sub === "giveaways" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <form
            onSubmit={handleCreateGiveaway}
            className="xl:col-span-4 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-3.5"
          >
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Gift className="h-4 w-4 text-amber-400" /> Lanzar Nuevo Sorteo
            </h2>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Premio</label>
              <input
                value={gwPrize}
                onChange={(e) => setGwPrize(e.target.value)}
                required
                placeholder="Ej: Discord Nitro 1 Año"
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Descripción</label>
              <textarea
                rows={2}
                value={gwDesc}
                onChange={(e) => setGwDesc(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-2.5 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Ganadores</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={gwWinners}
                  onChange={(e) => setGwWinners(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Duración (h)</label>
                <input
                  type="number"
                  min={1}
                  value={gwHours}
                  onChange={(e) => setGwHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-xs text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-bold text-black hover:bg-amber-400 cursor-pointer"
            >
              <Gift className="h-3.5 w-3.5" /> Iniciar Sorteo
            </button>
          </form>

          <div className="xl:col-span-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {giveaways.map((gw) => (
              <div
                key={gw.id}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121520] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        gw.status === "active"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {gw.status === "active" ? "🟢 ACTIVO" : "🏁 FINALIZADO"}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/giveaways?id=${gw.id}`, { method: "DELETE" });
                        onToast("Sorteo eliminado");
                        await onRefresh();
                      }}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-white">🎁 {gw.prize}</h3>
                  <p className="mt-1 text-xs text-slate-400">{gw.description}</p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-slate-300">
                    <span>👥 {gw.participants.length} participantes</span>
                    <span>•</span>
                    <span>🏆 {gw.winnersCount} ganador(es)</span>
                  </div>
                  {gw.winners.length > 0 && (
                    <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
                      Ganador(es): <strong>{gw.winners.map((w) => `@${w}`).join(", ")}</strong>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
                  {gw.status === "active" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleGiveawayAction(gw.id, "join")}
                        className="flex-1 rounded-lg bg-[#5865F2] py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
                      >
                        🎉 Participar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGiveawayAction(gw.id, "end")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        Sortear Ahora
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleGiveawayAction(gw.id, "reroll")}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Reroll Ganador
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. MUSIC DJ */}
      {sub === "music" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Now Playing Deck */}
          <div className="xl:col-span-5 space-y-4">
            <div className="rounded-2xl border border-pink-500/25 bg-gradient-to-br from-[#1B1325] via-[#131524] to-[#0E111B] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-pink-400">
                  🎧 Aetheria Audio Engine Hi-Fi
                </span>
                {nowPlaying && isPlayingVisual && (
                  <div className="flex h-4 items-end gap-0.5">
                    <span className="w-1 h-full bg-pink-400 rounded-full animate-eq-1" />
                    <span className="w-1 h-full bg-cyan-400 rounded-full animate-eq-2" />
                    <span className="w-1 h-full bg-indigo-400 rounded-full animate-eq-3" />
                    <span className="w-1 h-full bg-pink-400 rounded-full animate-eq-4" />
                  </div>
                )}
              </div>

              {nowPlaying ? (
                <>
                  <div>
                    <h3 className="text-lg font-bold text-white">{nowPlaying.title}</h3>
                    <p className="text-xs text-slate-300">
                      {nowPlaying.artist} • <span className="text-pink-300">{nowPlaying.source}</span>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Solicitada por @{nowPlaying.requestedBy} • {formatSec(nowPlaying.durationSec)}
                    </p>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-pink-500 to-cyan-400" />
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPlayingVisual(!isPlayingVisual)}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-pink-500 text-white shadow-lg shadow-pink-500/30 hover:bg-pink-400 cursor-pointer"
                    >
                      {isPlayingVisual ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMusicAction("skip")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                    >
                      <SkipForward className="h-4 w-4" /> Siguiente
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  La cola DJ está vacía. Añade una pista para iniciar la reproducción.
                </div>
              )}
            </div>

            <form
              onSubmit={handleAddTrack}
              className="rounded-2xl border border-white/[0.08] bg-[#121520] p-4 space-y-3"
            >
              <h3 className="text-xs font-semibold text-white">Añadir Pista (`/play`)</h3>
              <input
                value={trackTitle}
                onChange={(e) => setTrackTitle(e.target.value)}
                required
                placeholder="Nombre de la canción..."
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={trackArtist}
                  onChange={(e) => setTrackArtist(e.target.value)}
                  placeholder="Artista"
                  className="rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-xs text-white"
                />
                <select
                  value={trackSource}
                  onChange={(e) => setTrackSource(e.target.value as typeof trackSource)}
                  className="rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="Spotify">Spotify</option>
                  <option value="YouTube">YouTube</option>
                  <option value="SoundCloud">SoundCloud</option>
                </select>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#5865F2] py-2 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Añadir a la Cola
              </button>
            </form>
          </div>

          {/* Queue List */}
          <div className="xl:col-span-7 rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Siguientes en Cola ({queuedTracks.length})
              </h2>
              {activeTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleMusicAction("clear")}
                  className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Vaciar cola
                </button>
              )}
            </div>

            <div className="space-y-2">
              {queuedTracks.map((t, idx) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-[#0D1018] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-slate-500">#{idx + 1}</span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{t.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {t.artist} • {t.source} • por @{t.requestedBy}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatSec(t.durationSec)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMusicAction("play", t.id)}
                      className="rounded bg-white/10 p-1.5 text-white hover:bg-pink-500 cursor-pointer"
                      title="Reproducir ahora"
                    >
                      <Play className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/music?id=${t.id}`, { method: "DELETE" });
                        await onRefresh();
                      }}
                      className="rounded p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {queuedTracks.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-500">
                  No hay pistas en espera. Añade canciones aquí o usando `/play` en el Simulador.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
