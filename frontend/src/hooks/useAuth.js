import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, getAuthToken, setAuthToken, UNAUTHORIZED_EVENT } from "../utils/api.js";
import { useTheme } from "./useTheme.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { setPreference } = useTheme();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()));
  const [avatarSrc, setAvatarSrc] = useState(null);

  const syncUserTheme = useCallback(
    (userData) => {
      const serverTheme = userData?.preferences?.theme;
      if (serverTheme) {
        setPreference(serverTheme);
      }
    },
    [setPreference]
  );

  const refreshUser = useCallback(async () => {
    if (!getAuthToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get("/auth/me");
      setUser(res.data);
      syncUserTheme(res.data);
      return res.data;
    } catch {
      setAuthToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [syncUserTheme]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setAvatarSrc(null);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  // Fetch authenticated avatar image as a blob so the Bearer token is included
  useEffect(() => {
    let active = true;
    let objectUrl = null;

    if (!user?.avatar_url) {
      setAvatarSrc(null);
      return undefined;
    }

    const relativePath = user.avatar_url.replace(/^\/api/, "");
    api
      .get(relativePath, { responseType: "blob" })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setAvatarSrc(objectUrl);
      })
      .catch(() => {
        if (active) setAvatarSrc(null);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [user?.avatar_url]);

  const login = useCallback(
    async (username, password) => {
      const res = await api.post("/auth/login", { username, password });
      setAuthToken(res.data.access_token);
      setUser(res.data.user);
      syncUserTheme(res.data.user);
      return res.data.user;
    },
    [syncUserTheme]
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setAvatarSrc(null);
  }, []);

  const updatePreferences = useCallback(
    async (patch) => {
      if (patch.theme) {
        setPreference(patch.theme);
      }
      const res = await api.patch("/users/me/preferences", patch);
      setUser((prev) => (prev ? { ...prev, preferences: res.data } : prev));
      return res.data;
    },
    [setPreference]
  );

  return createElement(
    AuthContext.Provider,
    {
      value: {
        user,
        loading,
        avatarSrc,
        login,
        logout,
        refreshUser,
        setUser,
        updatePreferences,
      },
    },
    children
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
