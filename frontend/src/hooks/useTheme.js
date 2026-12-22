import { createContext, createElement, useCallback, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "velocity_theme";
const ThemeContext = createContext(null);

function resolveTheme(preference) {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
  ? "dark"
  : "light";
}

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(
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

  const setPreference = useCallback((next) => {
    if (next === "light" || next === "dark" || next === "system") {
      setPreferenceState(next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    let nextValue = "dark";
    setPreferenceState((prev) => {
      nextValue = resolveTheme(prev) === "dark" ? "light" : "dark";
      return nextValue;
    });
    return nextValue;
  }, []);

  return createElement(
    ThemeContext.Provider,
    { value: { preference, resolved, setPreference, toggleTheme } },
    children
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
