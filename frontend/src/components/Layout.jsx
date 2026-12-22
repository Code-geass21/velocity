import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { Menu } from "lucide-react";
import Sidebar from "./Sidebar.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import { useAuth } from "../hooks/useAuth.js";

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { updatePreferences } = useAuth();

  const handleMobileTheme = async (nextTheme) => {
    try {
      await updatePreferences({ theme: nextTheme });
    } catch {
      // Applied locally even if network fails
    }
  };

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="main-area">
        <header className="mobile-topbar">
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>

          <Link to="/" className="brand-link">
            <img src="/logo.svg" alt="" width="26" height="26" />
            <span>Velocity</span>
          </Link>

          <ThemeToggle compact onSelectTheme={handleMobileTheme} />
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
