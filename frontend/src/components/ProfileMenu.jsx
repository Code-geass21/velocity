import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronUp, LogOut, Moon, Settings, Sun } from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import { useTheme } from "../hooks/useTheme.js";

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export default function ProfileMenu({ onNavigate }) {
  const { user, avatarSrc, logout, updatePreferences } = useAuth();
  const { resolved } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  if (!user) return null;

  const nextTheme = resolved === "dark" ? "light" : "dark";

  const handleThemeSwitch = async () => {
    setOpen(false);
    try {
      await updatePreferences({ theme: nextTheme });
    } catch {
      // Theme already applied locally
    }
  };

  const handleOpenSettings = () => {
    setOpen(false);
    onNavigate?.();
    navigate("/settings");
  };

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div ref={menuRef}>
      {open && (
        <div className="profile-popover" role="menu">
          <button type="button" className="popover-item" role="menuitem" onClick={handleThemeSwitch}>
            {resolved === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            <span>{resolved === "dark" ? "Light mode" : "Dark mode"}</span>
          </button>

          <button type="button" className="popover-item" role="menuitem" onClick={handleOpenSettings}>
            <Settings size={16} />
            <span>Profile &amp; Settings</span>
          </button>

          <button type="button" className="popover-item danger" role="menuitem" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      )}

      <button
        type="button"
        className="profile-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="avatar" style={{ width: 34, height: 34, fontSize: "0.82rem" }}>
          {avatarSrc ? (
            <img src={avatarSrc} alt={user.display_name} />
          ) : (
            getInitials(user.display_name)
          )}
        </span>
        <span className="profile-meta">
          <span className="profile-name">{user.display_name}</span>
          <span className="profile-role">{user.role}</span>
        </span>
        <ChevronUp
          size={16}
          style={{
            color: "var(--text-muted)",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.15s ease",
          }}
        />
      </button>
    </div>
  );
}
