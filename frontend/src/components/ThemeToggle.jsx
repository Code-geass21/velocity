import { Moon, Sun } from "lucide-react";
import { useTheme } from "../hooks/useTheme.js";

export default function ThemeToggle({ onSelectTheme, compact = false }) {
    const { resolved, setPreference } = useTheme();
    const nextTheme = resolved === "dark" ? "light" : "dark";

    const handleClick = () => {
        if (onSelectTheme) {
            onSelectTheme(nextTheme);
        } else {
            setPreference(nextTheme);
        }
    };

    return (
        <button
        type="button"
        className={compact ? "btn btn-icon" : "btn"}
        onClick={handleClick}
        aria-label={`Switch to ${nextTheme} mode`}
        title={`Switch to ${nextTheme} mode`}
        >
        {resolved === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        {!compact && <span>{resolved === "dark" ? "Light mode" : "Dark mode"}</span>}
        </button>
    );
}
