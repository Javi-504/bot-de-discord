"use client";

import React, { useState, useEffect } from "react";
import {
  Shield,
  Coins,
  Trophy,
  Ticket,
  Terminal,
  Gift,
  Music,
  Sparkles,
  ScrollText,
  UserPlus,
  Layers,
  Activity,
  Users,
  CheckCircle2,
  ArrowRight,
  Save,
  Play,
  Rocket,
} from "lucide-react";
import type { DashboardTab, HydratedGuildState } from "@/types/dashboard";
import type { ModulesConfig } from "@/db/schema";
import { BOT_COMMANDS } from "@/lib/bot-catalog";

interface OverviewViewProps {
  state: HydratedGuildState;
  onPatchGuild: (patch: Record<string, unknown>, message?: string) => Promise<void>;
  onNavigate: (tab: DashboardTab) => void;
}

const MODULE_META: Array<{
  key: keyof ModulesConfig;
  title: string;
  desc: string;
  tab: DashboardTab;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  {
    key: "moderation",
    title: "Moderación Pro",
    desc: "Warns, Timeouts, Kicks, Bans y casos persistentes.",
    tab: "moderation",
    icon: Shield,
    accent: "text-rose-400 bg-rose-500/10 border-rose-500/20",
  },
  {
    key: "automod",
    title: "AutoMod Shield IA",
    desc: "Anti-Spam, Anti-Links, palabras prohibidas y Anti-Raid.",
    tab: "moderation",
    icon: Shield,
    accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  {
    key: "economy",
    title: "Economía & Tienda",
    desc: "Billetera, banco, trabajos, juegos y roles comprables.",
    tab: "economy",
    icon: Coins,
    accent: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  },
  {
    key: "leveling",
    title: "Niveles & Rank Cards",
    desc: "XP por mensaje y voz, tablas Top y roles por nivel.",
    tab: "economy",
    icon: Trophy,
    accent: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  },
  {
    key: "customCommands",
    title: "Comandos & Embeds",
    desc: "Constructor visual 1:1 de embeds y comandos con variables.",
    tab: "commands",
    icon: Terminal,
    accent: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
  },
  {
    key: "tickets",
    title: "Tickets de Soporte",
    desc: "Paneles con botones, reclamo de Staff y transcripciones.",
    tab: "tickets",
    icon: Ticket,
    accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
  {
    key: "welcome",
    title: "Bienvenidas Visuales",
    desc: "Tarjetas personalizadas, DM automático y auto-roles.",
    tab: "community",
    icon: UserPlus,
    accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  {
    key: "reactionRoles",
    title: "Autoroles con Botones",
    desc: "Paneles interactivos para que miembros elijan sus roles.",
    tab: "community",
    icon: Layers,
    accent: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  },
  {
    key: "giveaways",
    title: "Sorteos & Encuestas",
    desc: "Giveaways justos con reroll y encuestas en vivo.",
    tab: "community",
    icon: Gift,
    accent: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  },
  {
    key: "music",
    title: "Música DJ Hi-Fi",
    desc: "Cola multi-fuente Spotify/YouTube/SoundCloud y DJ.",
    tab: "community",
    icon: Music,
    accent: "text-pink-400 bg-pink-500/10 border-pink-500/20",
  },
  {
    key: "auditLogs",
    title: "Auditoría & Logs",
    desc: "Registro total de sanciones, compras, tickets y cambios.",
    tab: "logs",
    icon: ScrollText,
    accent: "text-slate-300 bg-slate-500/10 border-slate-500/20",
  },
];

export function OverviewView({ state, onPatchGuild, onNavigate }: OverviewViewProps) {
  const { guild, modCases, tickets, customCommands, giveaways, auditLogs } = state;

  const [botNickname, setBotNickname] = useState(guild.botNickname);
  const [prefix, setPrefix] = useState(guild.prefix);
  const [botStatus, setBotStatus] = useState(guild.botStatus);
  const [botActivity, setBotActivity] = useState(guild.botActivity);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBotNickname(guild.botNickname);
    setPrefix(guild.prefix);
    setBotStatus(guild.botStatus);
    setBotActivity(guild.botActivity);
  }, [guild.id, guild.botNickname, guild.prefix, guild.botStatus, guild.botActivity]);

  const activeModulesCount = Object.values(guild.modulesConfig).filter(Boolean).length;
  const openTicketsCount = tickets.filter((t) => t.status !== "closed").length;
  const activeGiveawaysCount = giveaways.filter((g) => g.status === "active").length;

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onPatchGuild(
        { botNickname, prefix, botStatus, botActivity },
        "Identidad y presencia del bot guardadas"
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleModule = async (key: keyof ModulesConfig) => {
    const nextVal = !guild.modulesConfig[key];
    await onPatchGuild(
      { modulesConfig: { [key]: nextVal } },
      `Módulo ${nextVal ? "activado" : "desactivado"}`
    );
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#141826] via-[#10131D] to-[#0E111A] p-6">
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-[#5865F2]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <img
                src="/images/aetheria-avatar.png"
                alt="Aetheria Omni-Bot"
                className="h-16 w-16 rounded-2xl border border-[#5865F2]/40 object-cover shadow-lg shadow-[#5865F2]/20"
              />
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-[#10131D] bg-emerald-500" />
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {guild.botNickname} <span className="text-[#5865F2]">Omni-Bot v4.0</span>
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> EN LÍNEA • SHARD #0 (18ms)
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Administrando <span className="font-medium text-slate-200">{guild.name}</span> —{" "}
                <span className="text-cyan-300 font-mono text-xs">{activeModulesCount}/11 módulos</span> y{" "}
                <span className="text-indigo-300 font-mono text-xs">
                  {BOT_COMMANDS.length + customCommands.length} comandos
                </span>{" "}
                sincronizados con PostgreSQL.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate("simulator")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#5865F2]/25 transition hover:bg-[#4752C4] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Probar en Simulador Vivo
            </button>
            <button
              type="button"
              onClick={() => onNavigate("deploy")}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.08] cursor-pointer"
            >
              <Rocket className="h-4 w-4 text-cyan-400" />
              Conectar a Discord Real
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/[0.07] bg-[#121520] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Miembros del Servidor</span>
            <Users className="h-4 w-4 text-[#5865F2]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-white">
              {guild.memberCount.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-emerald-400 tabular-nums">
              ● {guild.onlineCount.toLocaleString()} online
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            {state.members.length} perfiles con XP/Economía activos en BD
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#121520] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Comandos Disponibles</span>
            <Terminal className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-white">
              {BOT_COMMANDS.length + customCommands.length}
            </span>
            <span className="text-xs font-medium text-cyan-400">
              +{customCommands.length} personalizados
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Slash Commands (`/`) + prefijo `{guild.prefix}` soportados
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#121520] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Protección AutoMod & Mod</span>
            <Shield className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-white">{modCases.length}</span>
            <span className="text-xs font-medium text-amber-400">
              {guild.automodConfig.bannedWords.length} palabras filtradas
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Anti-Raid: {guild.automodConfig.antiRaid ? "🔴 MODO PÁNICO" : "🟢 Vigilancia Normal"}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[#121520] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Soporte & Comunidad</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-white">{openTicketsCount}</span>
            <span className="text-xs font-medium text-sky-400">tickets activos</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            {activeGiveawaysCount} sorteos en curso • {state.musicQueue.filter((m) => m.status !== "played").length} pistas DJ
          </div>
        </div>
      </div>

      {/* Main Split: Modules Grid + Bot Identity / Audit */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* 11 Modules Matrix */}
        <div className="xl:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#5865F2]" />
                Matriz Maestra de Módulos (11 Sistemas Integrados)
              </h2>
              <p className="text-xs text-slate-400">
                Activa o desactiva cualquier sistema del bot con persistencia inmediata en PostgreSQL.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MODULE_META.map((mod) => {
              const Icon = mod.icon;
              const enabled = guild.modulesConfig[mod.key];
              return (
                <div
                  key={mod.key}
                  className={`group flex flex-col justify-between rounded-xl border p-4 transition ${
                    enabled
                      ? "border-white/[0.09] bg-[#131724] hover:border-[#5865F2]/40"
                      : "border-white/[0.04] bg-[#0F121A] opacity-65"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className={`rounded-lg border p-2 ${mod.accent}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleModule(mod.key)}
                        aria-label={`Alternar ${mod.title}`}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition ${
                          enabled ? "bg-[#5865F2]" : "bg-slate-700"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                            enabled ? "translate-x-4.5" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-white">{mod.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{mod.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate(mod.tab)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    Configurar módulo <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Identity Form + Recent Logs */}
        <div className="xl:col-span-4 space-y-5">
          <form
            onSubmit={handleSaveIdentity}
            className="rounded-xl border border-white/[0.08] bg-[#121520] p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Identidad & Presencia</h3>
              <span className="rounded bg-[#5865F2]/20 px-2 py-0.5 font-mono text-[10px] text-indigo-300">
                EN VIVO
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Apodo del Bot
                </label>
                <input
                  value={botNickname}
                  onChange={(e) => setBotNickname(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white focus:border-[#5865F2] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">Prefijo</label>
                <input
                  value={prefix}
                  maxLength={3}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono text-sm text-cyan-300 focus:border-[#5865F2] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Tipo de Actividad
              </label>
              <select
                value={botStatus}
                onChange={(e) => setBotStatus(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white focus:border-[#5865F2] focus:outline-none"
              >
                <option value="watching">Viendo...</option>
                <option value="playing">Jugando a...</option>
                <option value="listening">Escuchando...</option>
                <option value="competing">Compitiendo en...</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Estado Personalizado
              </label>
              <input
                value={botActivity}
                onChange={(e) => setBotActivity(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-1.5 text-sm text-white focus:border-[#5865F2] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5865F2] py-2 text-xs font-semibold text-white transition hover:bg-[#4752C4] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Guardando..." : "Guardar Identidad"}
            </button>
          </form>

          {/* Recent Audit Feed */}
          <div className="rounded-xl border border-white/[0.08] bg-[#121520] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Actividad Reciente</h3>
              <button
                type="button"
                onClick={() => onNavigate("logs")}
                className="text-xs text-indigo-400 hover:text-indigo-300 cursor-pointer"
              >
                Ver todo
              </button>
            </div>

            <div className="space-y-2.5">
              {auditLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-white/[0.05] bg-[#0D1018] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">{log.action}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                        log.severity === "danger"
                          ? "bg-rose-500/15 text-rose-300"
                          : log.severity === "warning"
                            ? "bg-amber-500/15 text-amber-300"
                            : log.severity === "success"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-indigo-500/15 text-indigo-300"
                      }`}
                    >
                      {log.category}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{log.details}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
