import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0d1517" }}>
        <svg width="128" height="128" viewBox="0 0 32 32">
          <path d="M7 3.5h18v24.5l-3-2.2-3 2.2-3-2.2-3 2.2-3-2.2-3 2.2z" fill="none" stroke="#e9f1ef" strokeWidth="2" strokeLinejoin="round" />
          <rect x="10.4" y="8.6" width="11.2" height="3.4" rx="1" fill="#ff5c93" />
          <path d="M11.2 17.6l3 3 6.2-6.6" fill="none" stroke="#e9f1ef" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    size,
  );
}
