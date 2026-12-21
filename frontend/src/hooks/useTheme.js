import { useEffect, useState } from "react";

const STORAGE_KEY = "velocity_theme";

function resolveTheme(preference) {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function useTheme() {
  const [preference, setPreference] = useState(
    () => localStorage.getItem(STORAGE_KEY) || "system"
  );
  const [resolved, setResolved] = useState(() => resolveTheme(preference));

  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(preference);
      setResolved(next);
      document.documentElement.setAttribute("data-theme", next);
    };

    apply();
    localStorage.setItem(STORAGE_KEY, preference);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [preference]);

  const toggleTheme = () => {
    setPreference((prev) => (resolveTheme(prev) === "dark" ? "light" : "dark"));
  };

  return { preference, resolved, setPreference, toggleTheme };
}
