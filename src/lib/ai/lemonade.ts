/**
 * Lemonade — AMD's open-source local AI server (OpenAI-compatible; ROCm, Vulkan or Ryzen AI NPU).
 * Runs in the browser against the shop's own machine, so it works on the GitHub Pages build too.
 * Server: `lemonade-server serve` (default http://localhost:13305/api/v1). Override with
 * localStorage "pxd2.lemonade" = {"url": "...", "model": "..."}.
 */
import { SYSTEM, parsePartCard, type PartCard, type PartFail } from "./part-card";

export const LEMONADE_DEFAULT = "http://localhost:13305/api/v1";
const NOT_CHAT = /embed|whisper|kokoro|tts|stt|rerank|sd-|stable-diffusion|flux/i;

type Cfg = { url: string; model: string };
function cfg(): Cfg {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem("pxd2.lemonade") : null;
    return { url: LEMONADE_DEFAULT, model: "", ...(raw ? (JSON.parse(raw) as Partial<Cfg>) : {}) };
  } catch {
    return { url: LEMONADE_DEFAULT, model: "" };
  }
}
const base = (u: string) => u.replace(/\/+$/, "");

/** Chat models the local Lemonade server has, or [] when it is not running. */
export async function lemonadeModels(): Promise<string[]> {
  try {
    const r = await fetch(base(cfg().url) + "/models", { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return [];
    const j = (await r.json()) as { data?: { id: string }[] };
    return (j.data ?? []).map((m) => m.id).filter((id) => !NOT_CHAT.test(id));
  } catch {
    return [];
  }
}

export async function askPartLemonade(
  prompt: string,
): Promise<(PartCard & { model: string }) | PartFail> {
  const c = cfg();
  const model = c.model || (await lemonadeModels())[0];
  if (!model)
    return {
      ok: false,
      error: "Lemonade is not running on this computer (lemonade-server serve).",
    };
  const q = prompt.trim().slice(0, 800);
  if (!q) return { ok: false, error: "Empty ask." };
  try {
    const r = await fetch(base(c.url) + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        max_tokens: 900,
        temperature: 0.2,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: q },
        ],
      }),
      signal: AbortSignal.timeout(120000),
    });
    if (!r.ok) return { ok: false, error: `Lemonade error ${r.status}` };
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const card = parsePartCard(j.choices?.[0]?.message?.content ?? "", "Lemonade");
    return card.ok ? { ...card, model } : card;
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? `Lemonade: ${e.message}` : "Lemonade call failed.",
    };
  }
}
