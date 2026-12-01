import { ImageResponse } from "next/og";

export const alt = "Game Day — your prediction positions, live";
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
          background: "linear-gradient(180deg, #121922 0%, #0a0d12 100%)",
          color: "#e8edf2",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#8b98a8" }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: "#c6ff3e" }} />
          LIVE · ON SOLANA
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", fontSize: 128, fontWeight: 700, lineHeight: 1 }}>
            Game&nbsp;<span style={{ color: "#c6ff3e" }}>Day</span>
          </div>
          <div style={{ fontSize: 40, color: "#8b98a8", marginTop: 12 }}>
            Every sports prediction position you hold, next to the score.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#5c6876" }}>
          <span>Buy · sell · claim from the card</span>
          <span>Built on Jupiter Prediction</span>
        </div>
      </div>
    ),
    size,
  );
}
