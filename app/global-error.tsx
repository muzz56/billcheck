"use client";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0d1517",
          color: "#e9f1ef",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <title>Something went wrong · BillCheck</title>
        <div>
          <h1 style={{ fontSize: 32, margin: "0 0 12px" }}>BillCheck hit an error</h1>
          <p style={{ color: "#b0c3bf", margin: "0 0 24px" }}>Your bill wasn&rsquo;t sent or saved. Please try again.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ minHeight: 48, padding: "0 24px", borderRadius: 8, border: 0, background: "#ff5c93", color: "#23040f", fontWeight: 600, fontSize: 16, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
