import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./hooks/useTheme.js";
import { api } from "./utils/api.js";

export default function App() {
  const { resolved, toggleTheme } = useTheme();
  const [health, setHealth] = useState({ state: "loading", data: null, error: null });

  useEffect(() => {
    let active = true;
    api
      .get("/health")
      .then((res) => {
        if (active) setHealth({ state: "ok", data: res.data, error: null });
      })
      .catch((err) => {
        if (active) {
          setHealth({
            state: "error",
            data: null,
            error: err.response?.data?.detail || err.message,
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "1.5rem",
      }}
    >
      <section className="card" style={{ width: "100%", maxWidth: "480px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "1.25rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <img src="/logo.svg" alt="Velocity" width="40" height="40" />
            <div>
              <h1 style={{ margin: 0, fontSize: "1.35rem" }}>Velocity</h1>
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                Phase 1 — Foundation
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {resolved === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            <span>{resolved === "dark" ? "Light" : "Dark"}</span>
          </button>
        </div>

        <p style={{ color: "var(--text-secondary)", lineHeight: 1.5, marginTop: 0 }}>
          Local progress tracking stack is running behind Nginx.
        </p>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
            padding: "1rem",
            borderRadius: "var(--radius-md)",
            background: "var(--bg-subtle)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
              Backend &amp; Database
            </span>
            {health.state === "loading" && (
              <span className="badge badge-neutral">Checking…</span>
            )}
            {health.state === "ok" && (
              <span className="badge badge-ok">Connected</span>
            )}
            {health.state === "error" && (
              <span className="badge badge-error">Unavailable</span>
            )}
          </div>

          {health.state === "ok" && (
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
              <span style={{ color: "var(--text-secondary)" }}>App Timezone</span>
              <strong>{health.data.timezone}</strong>
            </div>
          )}

          {health.state === "error" && (
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--danger)" }}>
              {health.error}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
