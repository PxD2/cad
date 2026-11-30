import { createServerFn } from "@tanstack/react-start";
import { SYSTEM, parsePartCard } from "./part-card";

/** Grok (paid, server only). Used only when the Grok button is pressed; Ask runs on Lemonade. */
export const askPart = createServerFn({ method: "POST" })
  .validator((input: { prompt: string }) => input)
  .handler(async ({ data }) => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) return { ok: false as const, error: "Grok is not available in this environment." };
    const prompt = data.prompt.trim().slice(0, 800);
    if (!prompt) return { ok: false as const, error: "Empty ask." };

    const res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        max_tokens: 900,
        temperature: 0.2,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) return { ok: false as const, error: `xAI error ${res.status}` };
    const body = (await res.json()) as { choices: { message: { content: string } }[] };
    return parsePartCard(body.choices[0]?.message.content ?? "", "Grok");
  });
