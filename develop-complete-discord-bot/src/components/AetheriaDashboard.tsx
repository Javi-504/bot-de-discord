"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  LayoutDashboard,
  MessageSquareCode,
  Shield,
  Coins,
  Terminal,
  Ticket,
  Sparkles,
  ScrollText,
  Rocket,
  Plus,
  Menu,
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
} from "lucide-react";
import type { DashboardTab, GuildRecord, HydratedGuildState } from "@/types/dashboard";
import { OverviewView } from "./OverviewView";
import { SimulatorView } from "./SimulatorView";
import { ModerationView } from "./ModerationView";
import { EconomyLevelingView } from "./EconomyLevelingView";
import { CommandsEmbedView } from "./CommandsEmbedView";
import { TicketsView } from "./TicketsView";
import { CommunityModulesView } from "./CommunityModulesView";
import { AuditLogsView } from "./AuditLogsView";
import { DeployConnectView } from "./DeployConnectView";

interface ToastItem {
  id: number;
  msg: string;
  tone: "success" | "warning" | "error";
}

export function AetheriaDashboard() {
  const [guilds, setGuilds] = useState<GuildRecord[]>([]);
  const [activeGuildId, setActiveGuildId] = useState<string>("");
  const [state, setState] = useState<HydratedGuildState | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [simulatorInitialCmd, setSimulatorInitialCmd] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // New Guild Modal
  const [showNewGuild, setShowNewGuild] = useState(false);
  const [newGuildName, setNewGuildName] = useState("");
  const [newGuildEmoji, setNewGuildEmoji] = useState("🚀");

  const pushToast = useCallback(
    (msg: string, tone: "success" | "warning" | "error" = "success") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-3), { id, msg, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const fetchGuildState = useCallback(async (guildId: string) => {
    const res = await fetch(`/api/guilds/${encodeURIComponent(guildId)}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Error cargando servidor");
    const data: HydratedGuildState = await res.json();
    setState(data);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/guilds", { cache: "no-store" });
      const data = await res.json();
      const list: GuildRecord[] = data.guilds ?? [];
      setGuilds(list);
      if (list[0]) {
        setActiveGuildId(list[0].id);
        await fetchGuildState(list[0].id);
      }
    } catch {
      pushToast("Error inicializando conexión con PostgreSQL", "error");
    } finally {
      setLoading(false);
    }
  }, [fetchGuildState, pushToast]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const handleSelectGuild = async (id: string) => {
    setActiveGuildId(id);
    setMobileMenu(false);
    await fetchGuildState(id);
  };

  const handleRefresh = useCallback(async () => {
    if (!activeGuildId) return;
    await fetchGuildState(activeGuildId);
  }, [activeGuildId, fetchGuildState]);

  const handlePatchGuild = useCallback(
    async (patch: Record<string, unknown>, message?: string) => {
      if (!activeGuildId) return;
      const res = await fetch(`/api/guilds/${encodeURIComponent(activeGuildId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        pushToast("No se pudieron guardar los cambios", "error");
        return;
      }
      if (message) pushToast(message);
      await fetchGuildState(activeGuildId);
    },
    [activeGuildId, fetchGuildState, pushToast]
  );

  const handleCreateGuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuildName.trim()) return;
    const res = await fetch("/api/guilds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newGuildName.trim(), iconEmoji: newGuildEmoji || "🚀" }),
    });
    if (res.ok) {
      const data = await res.json();
      setGuilds((prev) => [...prev, data.guild]);
      setNewGuildName("");
      setShowNewGuild(false);
      await handleSelectGuild(data.guild.id);
      pushToast(`Servidor "${data.guild.name}" añadido a Aetheria`);
    }
  };

  const handleTestCommand = (cmd: string) => {
    setSimulatorInitialCmd(cmd);
    setActiveTab("simulator");
  };

  const openTickets = state?.tickets.filter((t) => t.status !== "closed").length ?? 0;

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    highlight?: boolean;
  }> = [
    { id: "overview", label: "Centro de Mando", icon: LayoutDashboard },
    { id: "simulator", label: "Simulador Vivo", icon: MessageSquareCode, badge: "LIVE", highlight: true },
    { id: "moderation", label: "Moderación & AutoMod", icon: Shield, badge: state?.modCases.length },
    { id: "economy", label: "Economía & Niveles", icon: Coins },
    { id: "commands", label: "Comandos & Embeds", icon: Terminal, badge: state?.customCommands.length },
    { id: "tickets", label: "Tickets Soporte", icon: Ticket, badge: openTickets || undefined },
    { id: "community", label: "Comunidad & Música", icon: Sparkles },
    { id: "logs", label: "Auditoría & Logs", icon: ScrollText },
    { id: "deploy", label: "Conectar a Discord", icon: Rocket },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#0E1119] border-r border-white/[0.07]">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-4">
        <img
          src="/images/aetheria-avatar.png"
          alt="Aetheria"
          className="h-9 w-9 rounded-xl border border-[#5865F2]/40 object-cover"
        />
        <div className="min-w-0">
          <div className="text-sm font-extrabold tracking-tight text-white">
            AETHERIA <span className="text-[#5865F2]">BOT</span>
          </div>
          <div className="text-[10px] font-mono text-emerald-400">● OMNI-ENGINE v4.0</div>
        </div>
      </div>

      {/* Guild Switcher */}
      <div className="border-b border-white/[0.07] p-3 space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Servidores ({guilds.length})
          </span>
          <button
            type="button"
            onClick={() => setShowNewGuild(true)}
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
          >
            <Plus className="h-3 w-3" /> Nuevo
          </button>
        </div>

        <div className="space-y-1">
          {guilds.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => handleSelectGuild(g.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer ${
                g.id === activeGuildId
                  ? "bg-[#5865F2]/20 text-white border border-[#5865F2]/40"
                  : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200 border border-transparent"
              }`}
            >
              <span className="text-base">{g.iconEmoji}</span>
              <span className="truncate flex-1">{g.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenu(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                active
                  ? "bg-[#5865F2] text-white shadow-md shadow-[#5865F2]/25"
                  : item.highlight
                    ? "bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 border border-indigo-500/20"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                    active
                      ? "bg-white/20 text-white"
                      : item.badge === "LIVE"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-white/[0.06] text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Status */}
      <div className="border-t border-white/[0.07] p-3">
        <div className="rounded-xl bg-[#141826] p-2.5 text-[11px] text-slate-400">
          <div className="flex items-center justify-between text-slate-200 font-medium">
            <span>Base de Datos</span>
            <span className="text-emerald-400 font-mono text-[10px]">PostgreSQL OK</span>
          </div>
          <div className="mt-1 text-[10px] text-slate-500">
            11 tablas • API REST + Interactions Ed25519
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0D12] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw] h-full">{SidebarContent}</div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenu(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0B0D12]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="rounded-lg border border-white/10 p-1.5 text-slate-300 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg">{state?.guild.iconEmoji || "⚡"}</span>
              <span className="truncate text-sm font-bold text-white">
                {state?.guild.name || "Cargando servidor..."}
              </span>
              {state && (
                <span className="hidden rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
                  ID: {state.guild.id}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeTab !== "simulator" && (
              <button
                type="button"
                onClick={() => setActiveTab("simulator")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#5865F2]/40 bg-[#5865F2]/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-[#5865F2]/25 cursor-pointer"
              >
                <MessageSquareCode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Simulador Discord</span>
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6">
          {loading || !state ? (
            <div className="flex h-[65vh] flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="h-8 w-8 animate-spin text-[#5865F2]" />
              <div className="text-sm font-medium">Inicializando Aetheria Omni-Bot y PostgreSQL...</div>
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <OverviewView
                  state={state}
                  onPatchGuild={handlePatchGuild}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === "simulator" && (
                <SimulatorView
                  state={state}
                  initialCommand={simulatorInitialCmd}
                  onRefresh={handleRefresh}
                  onToast={pushToast}
                />
              )}
              {activeTab === "moderation" && (
                <ModerationView
                  state={state}
                  onPatchGuild={handlePatchGuild}
                  onRefresh={handleRefresh}
                  onToast={pushToast}
                />
              )}
              {activeTab === "economy" && (
                <EconomyLevelingView
                  state={state}
                  onPatchGuild={handlePatchGuild}
                  onRefresh={handleRefresh}
                  onToast={pushToast}
                />
              )}
              {activeTab === "commands" && (
                <CommandsEmbedView
                  state={state}
                  onRefresh={handleRefresh}
                  onTestCommand={handleTestCommand}
                  onToast={pushToast}
                />
              )}
              {activeTab === "tickets" && (
                <TicketsView state={state} onRefresh={handleRefresh} onToast={pushToast} />
              )}
              {activeTab === "community" && (
                <CommunityModulesView
                  state={state}
                  onPatchGuild={handlePatchGuild}
                  onRefresh={handleRefresh}
                  onToast={pushToast}
                />
              )}
              {activeTab === "logs" && (
                <AuditLogsView state={state} onRefresh={handleRefresh} onToast={pushToast} />
              )}
              {activeTab === "deploy" && (
                <DeployConnectView
                  state={state}
                  onPatchGuild={handlePatchGuild}
                  onToast={pushToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Create New Guild Modal */}
      {showNewGuild && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateGuild}
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121520] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Añadir Servidor a Aetheria</h3>
              <button
                type="button"
                onClick={() => setShowNewGuild(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Icono</label>
                <input
                  value={newGuildEmoji}
                  onChange={(e) => setNewGuildEmoji(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-2 py-2 text-center text-base"
                />
              </div>
              <div className="col-span-3">
                <label className="mb-1 block text-[11px] text-slate-400">Nombre del Servidor</label>
                <input
                  value={newGuildName}
                  onChange={(e) => setNewGuildName(e.target.value)}
                  required
                  placeholder="Ej: Mi Comunidad Gaming"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewGuild(false)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#5865F2] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
              >
                Crear Instancia
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
              t.tone === "error"
                ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
                : t.tone === "warning"
                  ? "border-amber-500/40 bg-amber-950/90 text-amber-100"
                  : "border-emerald-500/40 bg-[#121926]/95 text-emerald-100"
            }`}
          >
            {t.tone === "error" ? (
              <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
            ) : t.tone === "warning" ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
