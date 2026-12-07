import { ImageResponse } from "next/og";

export function renderAppIcon(size: number) {
  const pad = Math.round(size * 0.22);
  const ring = Math.max(2, Math.round(size * 0.035));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4d0e12",
        }}
      >
        <div
          style={{
            width: size - pad * 2,
            height: size - pad * 2,
            display: "flex",
            flexDirection: "column",
            border: `${ring}px solid #f5efc6`,
            borderRadius: Math.round(size * 0.06),
          }}
        >
          <div style={{ height: Math.round(size * 0.12), background: "#f5efc6", display: "flex" }} />
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div
              style={{
                width: Math.round(size * 0.14),
                height: Math.round(size * 0.14),
                borderRadius: 9999,
                background: "#a5bcd6",
              }}
            />
          </div>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
