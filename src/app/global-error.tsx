"use client";

/** Last resort: the root layout itself failed, so global styles aren't available. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f5f1e8", color: "#242a25", fontFamily: "system-ui, sans-serif" }}>
        <title>Something went wrong · Sagely</title>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
          <div>
            <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Something went wrong</h1>
            <p style={{ margin: "0 0 24px", color: "#60625a" }}>Your saved drafts are safe. Please try again.</p>
            <button
              type="button"
              onClick={() => retry()}
              style={{ background: "#355b45", color: "#fbfaf5", border: 0, borderRadius: 12, padding: "12px 20px", fontSize: 15, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
