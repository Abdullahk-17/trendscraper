import { NextRequest } from "next/server";

// Same-origin image proxy: lets WebGL use brand product photos as textures (no CORS issues),
// caches them, and falls back to a drawn garment swatch when a brand's image is unreachable.
import { SWATCH as COLORS } from "@/lib/colors";

function swatch(color: string | null, label: string | null) {
  const key = (color ?? "").toLowerCase();
  const fill = Object.entries(COLORS).find(([k]) => key.includes(k))?.[1] ?? "#8792a6";
  const text = (label ?? "").slice(0, 28).replace(/[<&>]/g, "");
  const dark = parseInt(fill.slice(1, 3), 16) * 0.3 + parseInt(fill.slice(3, 5), 16) * 0.59 + parseInt(fill.slice(5, 7), 16) * 0.11 < 140;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
  <rect width="600" height="800" fill="#dfe3ea"/>
  <path d="M215 120 L300 150 L385 120 L495 190 L455 300 L415 280 L420 690 L180 690 L185 280 L145 300 L105 190 Z"
        fill="${fill}" stroke="rgba(0,0,0,.18)" stroke-width="3"/>
  <path d="M255 132 Q300 185 345 132" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="3"/>
  <text x="300" y="750" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" fill="${dark ? "#4b5568" : "#4b5568"}">${text}</text>
</svg>`;
}

export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u");
  const color = req.nextUrl.searchParams.get("c");
  const label = req.nextUrl.searchParams.get("l");
  if (u && /^https?:\/\//.test(u)) {
    try {
      const r = await fetch(u, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36",
          Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
          Referer: new URL(u).origin + "/",
        },
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 60 * 60 * 24 },
      });
      const type = r.headers.get("content-type") ?? "";
      if (r.ok && type.startsWith("image/")) {
        return new Response(r.body, {
          headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
        });
      }
    } catch {
      /* fall through to swatch */
    }
  }
  return new Response(swatch(color, label), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" },
  });
}
