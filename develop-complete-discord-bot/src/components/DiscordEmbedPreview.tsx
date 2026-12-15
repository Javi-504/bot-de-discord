"use client";

import React from "react";
import type { DiscordEmbedData, EmbedButton, MessageReaction } from "@/db/schema";

export function renderDiscordMarkdown(text: string): React.ReactNode[] {
  if (!text) return [];
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {tokens.map((tok, i) => {
          if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
            return (
              <strong key={i} className="font-semibold text-white">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
            return (
              <code
                key={i}
                className="rounded bg-[#1E1F22] px-1.5 py-0.5 font-mono text-[12px] text-cyan-300 border border-white/[0.06]"
              >
                {tok.slice(1, -1)}
              </code>
            );
          }
          if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
            return (
              <em key={i} className="italic text-slate-300">
                {tok.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={i}>{tok}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

const BUTTON_STYLES: Record<EmbedButton["style"], string> = {
  primary: "bg-[#5865F2] hover:bg-[#4752C4] text-white",
  secondary: "bg-[#4E5058] hover:bg-[#6D6F78] text-white",
  success: "bg-[#248046] hover:bg-[#1A6334] text-white",
  danger: "bg-[#DA373C] hover:bg-[#A12828] text-white",
};

interface DiscordEmbedPreviewProps {
  embed?: DiscordEmbedData | null;
  components?: EmbedButton[];
  reactions?: MessageReaction[];
  onButtonClick?: (btn: EmbedButton) => void;
  onReactionClick?: (emoji: string) => void;
  disabled?: boolean;
}

export function DiscordEmbedPreview({
  embed,
  components = [],
  reactions = [],
  onButtonClick,
  onReactionClick,
  disabled = false,
}: DiscordEmbedPreviewProps) {
  return (
    <div className="space-y-2 max-w-[540px]">
      {embed && (
        <div
          className="rounded-[4px] bg-[#2B2D31] border border-white/[0.05] overflow-hidden shadow-sm"
          style={{ borderLeft: `4px solid ${embed.color || "#5865F2"}` }}
        >
          <div className="p-3.5 space-y-2">
            {embed.author && (
              <div className="text-[12px] font-medium text-slate-300 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#5865F2]" />
                {embed.author}
              </div>
            )}

            {embed.title && (
              <div className="text-[15px] font-semibold text-white leading-snug">
                {renderDiscordMarkdown(embed.title)}
              </div>
            )}

            {embed.description && (
              <div className="text-[13.5px] leading-relaxed text-[#DBDEE1]">
                {renderDiscordMarkdown(embed.description)}
              </div>
            )}

            {embed.fields && embed.fields.length > 0 && (
              <div className="grid grid-cols-12 gap-2.5 pt-1">
                {embed.fields.map((field, idx) => (
                  <div
                    key={idx}
                    className={field.inline ? "col-span-12 sm:col-span-4" : "col-span-12"}
                  >
                    <div className="text-[12px] font-semibold text-white mb-0.5">
                      {renderDiscordMarkdown(field.name)}
                    </div>
                    <div className="text-[12.5px] text-[#DBDEE1] leading-snug">
                      {renderDiscordMarkdown(field.value)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {embed.imageUrl && (
              <div className="pt-1.5">
                <img
                  src={embed.imageUrl}
                  alt="Embed visual"
                  className="w-full max-h-44 object-cover rounded border border-white/10"
                />
              </div>
            )}

            {(embed.footer || embed.timestamp) && (
              <div className="pt-1 text-[11px] text-[#949BA4] flex items-center gap-1.5">
                {embed.footer && <span>{embed.footer}</span>}
                {embed.footer && embed.timestamp && <span>•</span>}
                {embed.timestamp && <span>Hoy</span>}
              </div>
            )}
          </div>
        </div>
      )}

      {components.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {components.map((btn) => (
            <button
              key={btn.id}
              type="button"
              disabled={disabled}
              onClick={() => onButtonClick?.(btn)}
              className={`inline-flex items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 text-[13px] font-medium transition cursor-pointer disabled:opacity-50 ${BUTTON_STYLES[btn.style] || BUTTON_STYLES.primary}`}
            >
              {btn.emoji && <span>{btn.emoji}</span>}
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      )}

      {reactions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {reactions.map((rx) => (
            <button
              key={rx.emoji}
              type="button"
              onClick={() => onReactionClick?.(rx.emoji)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium border transition cursor-pointer ${
                rx.reacted
                  ? "bg-[#5865F2]/25 border-[#5865F2] text-[#C9D1FF]"
                  : "bg-[#2B2D31] border-white/[0.08] text-slate-300 hover:border-white/20"
              }`}
            >
              <span>{rx.emoji}</span>
              <span className="tabular-nums">{rx.count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
