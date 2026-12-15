"use client";

import React, { useState, useEffect } from "react";
import {
  Rocket,
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Terminal,
  Send,
  KeyRound,
} from "lucide-react";
import type { HydratedGuildState } from "@/types/dashboard";

interface DeployConnectViewProps {
  state: HydratedGuildState;
  onPatchGuild: (patch: Record<string, unknown>, msg?: string) => Promise<void>;
  onToast: (msg: string, tone?: "success" | "warning" | "error") => void;
}

export function DeployConnectView({ state, onPatchGuild, onToast }: DeployConnectViewProps) {
  const { guild } = state;
  const [clientId, setClientId] = useState(guild.discordClientId || "");
  const [botToken, setBotToken] = useState("");
  const [targetDiscordGuildId, setTargetDiscordGuildId] = useState("");
  const [code, setCode] = useState("");
  const [manifestCount, setManifestCount] = useState(35);
  const [envConfigured, setEnvConfigured] = useState({
    hasBotToken: false,
    hasPublicKey: false,
    hasClientId: false,
  });
  const [copied, setCopied] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);

  useEffect(() => {
    setClientId(guild.discordClientId || "");
    fetch(`/api/discord/export?guildId=${encodeURIComponent(guild.id)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.code) setCode(data.code);
        if (Array.isArray(data.manifest)) setManifestCount(data.manifest.length);
        if (data.envConfigured) setEnvConfigured(data.envConfigured);
      })
      .catch(() => {});
  }, [guild.id, guild.discordClientId, state.customCommands.length, state.shopItems.length]);

  const inviteUrl = clientId.trim()
    ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(clientId.trim())}&permissions=8&integration_type=0&scope=bot+applications.commands`
    : "";

  const interactionsUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/discord/interactions`
      : "/api/discord/interactions";

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    onToast("Copiado al portapapeles");
    setTimeout(() => setCopied(null), 1800);
  };

  const handleRegisterSlashCommands = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeploying(true);
    try {
      if (clientId.trim() && clientId.trim() !== guild.discordClientId) {
        await onPatchGuild({ discordClientId: clientId.trim() });
      }
      const res = await fetch("/api/discord/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guildId: guild.id,
          clientId: clientId.trim(),
          botToken: botToken.trim(),
          targetDiscordGuildId: targetDiscordGuildId.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Error registrando comandos en Discord", "error");
        return;
      }
      onToast(`✅ ${data.registeredCount} Slash Commands registrados en Discord API v10`);
      setBotToken("");
    } finally {
      setDeploying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Rocket className="h-5 w-5 text-cyan-400" />
            Conexión Real a Discord & Exportador `discord.js` v14
          </h1>
          <p className="text-xs text-slate-400">
            Conecta este proyecto a tu App oficial de Discord vía Interactions HTTP o descarga el bot Node.js completo con tu configuración real de PostgreSQL.
          </p>
        </div>

        <a
          href={`/api/discord/export?guildId=${encodeURIComponent(guild.id)}&download=1`}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500"
        >
          <Download className="h-4 w-4" />
          Descargar `aetheria-bot.mjs`
        </a>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: OAuth2 Invite + Live REST Registration */}
        <div className="xl:col-span-6 space-y-5">
          {/* OAuth2 Invite Generator */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ExternalLink className="h-4 w-4 text-[#5865F2]" />
              1. Generador de Enlace de Invitación OAuth2
            </h2>
            <p className="text-xs text-slate-400">
              Crea una aplicación en <span className="text-indigo-300">discord.com/developers/applications</span> y pega tu <strong>Application / Client ID</strong> para invitar a Aetheria a tu servidor real.
            </p>
            <div className="flex gap-2">
              <input
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="Application / Client ID (ej: 123456789012345678)"
                className="flex-1 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => onPatchGuild({ discordClientId: clientId.trim() }, "Client ID guardado")}
                className="rounded-lg bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
              >
                Guardar
              </button>
            </div>

            {inviteUrl && (
              <div className="rounded-xl border border-[#5865F2]/30 bg-[#5865F2]/10 p-3 space-y-2">
                <div className="break-all font-mono text-[11px] text-indigo-200">{inviteUrl}</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyText("invite", inviteUrl)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4] cursor-pointer"
                  >
                    {copied === "invite" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    Copiar Enlace
                  </button>
                  <a
                    href={inviteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Abrir en Discord
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Direct Slash Command Deploy to Discord REST API v10 */}
          <form
            onSubmit={handleRegisterSlashCommands}
            className="rounded-2xl border border-white/[0.08] bg-[#121520] p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-400" />
                2. Registrar {manifestCount} Slash Commands en Discord API v10
              </h2>
              {envConfigured.hasBotToken && (
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  TOKEN EN .ENV
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Registra todos los comandos nativos y personalizados directamente contra <code className="text-cyan-300">discord.com/api/v10</code>. El token solo se usa en tránsito y <strong>nunca se guarda</strong> en base de datos.
            </p>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Bot Token {envConfigured.hasBotToken ? "(opcional, ya detectado en .env)" : "(requerido)"}
              </label>
              <input
                type="password"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="MTI0..."
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                ID de Servidor Discord específico (opcional — vacío registra globalmente)
              </label>
              <input
                value={targetDiscordGuildId}
                onChange={(e) => setTargetDiscordGuildId(e.target.value)}
                placeholder="Ej: 1198240019283746501 (registro instantáneo en 1 servidor)"
                className="w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <button
              type="submit"
              disabled={deploying}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] py-2.5 text-xs font-semibold text-white hover:bg-[#4752C4] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              {deploying ? "Desplegando comandos..." : `Desplegar ${manifestCount} Slash Commands en Discord`}
            </button>
          </form>

          {/* Real HTTP Interactions Endpoint */}
          <div className="rounded-2xl border border-emerald-500/25 bg-[#121520] p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                3. Endpoint HTTP Oficial de Interacciones (Ed25519)
              </h2>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                LISTO
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Pega esta URL en <strong>Interactions Endpoint URL</strong> en tu portal de Discord y configura <code className="text-cyan-300">DISCORD_PUBLIC_KEY</code> en tus variables de entorno para recibir Slash Commands en tiempo real directo en este servidor Next.js + PostgreSQL.
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2">
              <code className="flex-1 truncate font-mono text-xs text-emerald-300">{interactionsUrl}</code>
              <button
                type="button"
                onClick={() => copyText("endpoint", interactionsUrl)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                {copied === "endpoint" ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Standalone discord.js v14 Runtime Code */}
        <div className="xl:col-span-6 flex flex-col rounded-2xl border border-white/[0.08] bg-[#121520] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#161A28] px-4 py-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-cyan-400" />
              <span className="font-mono text-xs font-semibold text-white">
                aetheria-bot-{guild.id}.mjs
              </span>
              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] text-cyan-300">
                discord.js v14
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyText("code", code)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              {copied === "code" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              Copiar Código
            </button>
          </div>
          <pre className="flex-1 max-h-[620px] overflow-auto bg-[#0A0C11] p-4 font-mono text-[11.5px] leading-relaxed text-slate-300">
            <code>{code || "Generando código standalone sincronizado con PostgreSQL..."}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
