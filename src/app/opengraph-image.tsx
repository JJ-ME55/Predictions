import { ImageResponse } from "next/og";

export const alt = "Evens — pick a side on any live game";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(105deg, #0f1620 58%, #141d2a 58%)",
          color: "#e8ecf2",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="76" height="76" viewBox="0 0 25 24" fill="#e8ecf2">
            <path d="M3 10L6 4h15.5c1.5 0 2.5-.4 3.1-1-1.4 3.2-4.2 6.2-8.1 7z" />
            <path d="M1 20l3-6h15.5c1.5 0 2.5-.4 3.1-1-1.4 3.2-4.2 6.2-8.1 7z" />
          </svg>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 800, letterSpacing: "0.04em" }}>EVENS</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", fontSize: 112, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.01em" }}>Pick a side.</div>
          <div style={{ fontSize: 40, color: "#8a97ab", marginTop: 12 }}>Every live game, one swipe, your own wallet.</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#55637a" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 12, height: 12, borderRadius: 6, background: "#ff8c1a" }} />
            LIVE · ON SOLANA
          </span>
          <span>Built on Jupiter Prediction</span>
        </div>
      </div>
    ),
    size,
  );
}
