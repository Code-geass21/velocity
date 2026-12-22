import { Link, NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Clock,
  HardDrive,
  HelpCircle,
  LayoutDashboard,
  PlusCircle,
  Settings,
  Target,
  X,
} from "lucide-react";
import ProfileMenu from "./ProfileMenu.jsx";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/goals", label: "Goals", icon: Target },
  { to: "/log", label: "Log entry", icon: PlusCircle },
  { to: "/history", label: "History", icon: Clock },
  { to: "/insights", label: "Insights", icon: BarChart3 },
  { to: "/backups", label: "Backups", icon: HardDrive },
  { to: "/activity", label: "Activity log", icon: Activity },
  { to: "/help", label: "Help", icon: HelpCircle },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${open ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-header">
          <Link to="/" className="brand-link" onClick={onClose}>
            <img src="/logo.svg" alt="" width="30" height="30" />
            <span>Velocity</span>
          </Link>
          <button
            type="button"
            className="btn btn-icon sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <ProfileMenu onNavigate={onClose} />
        </div>
      </aside>
    </>
  );
}
