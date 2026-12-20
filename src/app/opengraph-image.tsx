import { ImageResponse } from "next/og";

// The link preview for chats and socials. Drawn at build time, no files to keep in sync.
export const alt = "Trace & Shield: a stealth game about Zcash's shielded pool. The Watcher sees every move at the surface.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #05070f 0%, #0f1630 62%, #0c1f36 100%)", color: "#f2f0ea", position: "relative" }}>
        {/* the tower's eye */}
        <div style={{ position: "absolute", right: 110, top: 96, width: 300, height: 190, borderRadius: 36, background: "#0b1020", border: "4px solid #2a3354", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="230" height="120" viewBox="-115 -60 230 120">
            <path d="M-105 0 Q0 -88 105 0 Q0 88 -105 0 Z" fill="#f2ead6" />
            <circle r="40" fill="#e3a21a" />
            <circle r="18" fill="#140a02" />
            <circle cx="-12" cy="-13" r="7" fill="#fff6dc" />
          </svg>
        </div>
        <div style={{ position: "absolute", right: 252, top: 286, width: 16, height: 190, background: "#141b33" }} />
        {/* the river */}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 130, background: "linear-gradient(180deg, #123a5a 0%, #081a2c 100%)", borderTop: "4px solid #2c6d8f" }} />
        <div style={{ position: "absolute", left: 800, bottom: 30, width: 120, height: 66, borderRadius: "18px 18px 8px 8px", background: "#5a3d16", border: "4px solid #c48a12", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 22, height: 22, borderRadius: 4, background: "#f4b72a" }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", padding: "86px 0 0 80px" }}>
          <div style={{ display: "flex", fontSize: 100, letterSpacing: -3, lineHeight: 1 }}>
            Trace <span style={{ color: "#f4b72a", margin: "0 22px" }}>&amp;</span> Shield
          </div>
          <div style={{ display: "flex", marginTop: 30, fontSize: 36, color: "#b9bfd6", maxWidth: 640, lineHeight: 1.3 }}>
            Sink your coins into the river. Surface them where he can&apos;t see.
          </div>
          <div style={{ display: "flex", marginTop: 26, fontSize: 26, color: "#e5484d" }}>The Eye · The Scale · The Lamp</div>
        </div>
        <div style={{ position: "absolute", left: 80, bottom: 46, display: "flex", fontSize: 24, color: "#9fd3ff" }}>A stealth game about Zcash&apos;s shielded pool</div>
      </div>
    ),
    size,
  );
}
