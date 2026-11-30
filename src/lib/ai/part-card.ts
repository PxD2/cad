/** Part card: the shared prompt and parser for every model that writes a part (Lemonade, Grok, any OpenAI-style server). */
export const SYSTEM = `You are PXD2, a first-principles CAD kernel. The user asks for a mechanical part in plain language.
Return ONLY compact JSON (no markdown) with:
{
  "name": string,
  "width": number,
  "height": number,
  "thick": number,
  "holes": [{"x": number, "y": number, "d": number}],
  "scad": string
}
Rules:
- Millimeters in the JSON. Origin at part center. Plate in XY, thickness Z.
- Accept inches and centimeters from the user: 1 in = 25.4 mm, 1 cm = 10 mm. Convert before returning. Fractions like 1/4" or 1-1/2 in are inches.
- Prefer ISO clearance drills: M3=3.4 M4=4.5 M5=5.5 M6=6.6 M8=9.0 M10=11 M12=13.5 unless they specify otherwise.
- OpenSCAD in "scad" must compile: variables w,h,t and a difference() of a centered cube and cylinders (center=true).
- Keep parts printable. No organic sculpture. No commentary.`;

export type PartCard = {
  ok: true;
  name: string;
  width: number;
  height: number;
  thick: number;
  holes: { x: number; y: number; d: number }[];
  scad: string;
};
export type PartFail = { ok: false; error: string };

export function parsePartCard(raw: string, who: string): PartCard | PartFail {
  const jsonText = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = jsonText.indexOf("{");
  const end = jsonText.lastIndexOf("}");
  if (start < 0 || end < 0) return { ok: false, error: `${who} did not return a part card.` };
  try {
    const p = JSON.parse(jsonText.slice(start, end + 1)) as Partial<Omit<PartCard, "ok">>;
    if (!p.width || !p.height || !p.thick) return { ok: false, error: "Incomplete part card." };
    return {
      ok: true,
      name: p.name || "part",
      width: Number(p.width),
      height: Number(p.height),
      thick: Number(p.thick),
      holes: Array.isArray(p.holes) ? p.holes : [],
      scad: p.scad || "",
    };
  } catch {
    return { ok: false, error: "Could not parse part card." };
  }
}
