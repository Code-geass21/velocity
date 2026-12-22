import { useEffect, useRef, useState } from "react";
import { KeyRound, Trash2, Upload, UserPlus } from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import { api, extractErrorMessage } from "../utils/api.js";

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export default function Settings() {
  const { user, avatarSrc, setUser, updatePreferences } = useAuth();
  const fileInputRef = useRef(null);

  // Profile & preferences state
  const [displayName, setDisplayName] = useState(user?.display_name || "");
  const [theme, setTheme] = useState(user?.preferences?.theme || "system");
  const [timezone, setTimezone] = useState(user?.preferences?.timezone || "Asia/Kolkata");
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Change password state
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [pwMsg, setPwMsg] = useState({ type: "", text: "" });
  const [savingPw, setSavingPw] = useState(false);

  // Admin accounts state
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [adminMsg, setAdminMsg] = useState({ type: "", text: "" });
  const [newUser, setNewUser] = useState({
    username: "",
    email: "",
    display_name: "",
    password: "",
    role: "user",
  });
  const [creatingUser, setCreatingUser] = useState(false);
  const [resetTargetId, setResetTargetId] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || "");
      setTheme(user.preferences?.theme || "system");
      setTimezone(user.preferences?.timezone || "Asia/Kolkata");
    }
  }, [user]);

  const fetchAccounts = async () => {
    if (user?.role !== "admin") return;
    setLoadingAccounts(true);
    try {
      const res = await api.get("/users");
      setAccounts(res.data);
    } catch (err) {
      setAdminMsg({ type: "error", text: extractErrorMessage(err, "Failed to load accounts.") });
    } finally {
      setLoadingAccounts(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  const handleSaveProfileAndPrefs = async (event) => {
    event.preventDefault();
    setProfileMsg({ type: "", text: "" });
    setSavingProfile(true);
    try {
      const profRes = await api.patch("/users/me/profile", { display_name: displayName });
      setUser(profRes.data);
      await updatePreferences({ theme, timezone });
      setProfileMsg({ type: "success", text: "Profile and preferences saved." });
    } catch (err) {
      setProfileMsg({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProfileMsg({ type: "", text: "" });
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/users/me/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setUser(res.data);
      setProfileMsg({ type: "success", text: "Profile picture updated." });
    } catch (err) {
      setProfileMsg({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  };

  const handleRemoveAvatar = async () => {
    setProfileMsg({ type: "", text: "" });
    setUploadingAvatar(true);
    try {
      const res = await api.delete("/users/me/avatar");
      setUser(res.data);
      setProfileMsg({ type: "success", text: "Profile picture removed." });
    } catch (err) {
      setProfileMsg({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setPwMsg({ type: "", text: "" });

    if (pwForm.next !== pwForm.confirm) {
      setPwMsg({ type: "error", text: "New passwords do not match." });
      return;
    }

    setSavingPw(true);
    try {
      await api.post("/auth/change-password", {
        current_password: pwForm.current,
        new_password: pwForm.next,
      });
      setPwForm({ current: "", next: "", confirm: "" });
      setPwMsg({ type: "success", text: "Password updated." });
    } catch (err) {
      setPwMsg({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setSavingPw(false);
    }
  };

  const handleCreateUser = async (event) => {
    event.preventDefault();
    setAdminMsg({ type: "", text: "" });
    setCreatingUser(true);
    try {
      await api.post("/users", newUser);
      setNewUser({ username: "", email: "", display_name: "", password: "", role: "user" });
      setAdminMsg({ type: "success", text: "Account created." });
      await fetchAccounts();
    } catch (err) {
      setAdminMsg({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleActive = async (acct) => {
    setAdminMsg({ type: "", text: "" });
    try {
      await api.patch(`/users/${acct.id}`, { is_active: !acct.is_active });
      setAdminMsg({
        type: "success",
        text: `${acct.username} is now ${acct.is_active ? "disabled" : "active"}.`,
      });
      await fetchAccounts();
    } catch (err) {
      setAdminMsg({ type: "error", text: extractErrorMessage(err) });
    }
  };

  const handleRoleChange = async (acct, nextRole) => {
    setAdminMsg({ type: "", text: "" });
    try {
      await api.patch(`/users/${acct.id}`, { role: nextRole });
      setAdminMsg({ type: "success", text: `Updated ${acct.username} role to ${nextRole}.` });
      await fetchAccounts();
    } catch (err) {
      setAdminMsg({ type: "error", text: extractErrorMessage(err) });
    }
  };

  const handleResetPassword = async (acct) => {
    if (resetPasswordValue.length < 8) {
      setAdminMsg({ type: "error", text: "New password must be at least 8 characters." });
      return;
    }
    setAdminMsg({ type: "", text: "" });
    try {
      await api.post(`/users/${acct.id}/reset-password`, {
        new_password: resetPasswordValue,
      });
      setResetTargetId(null);
      setResetPasswordValue("");
      setAdminMsg({ type: "success", text: `Password reset for ${acct.username}.` });
    } catch (err) {
      setAdminMsg({ type: "error", text: extractErrorMessage(err) });
    }
  };

  const handleDeleteUser = async (acct) => {
    const confirmed = window.confirm(
      `Delete account "${acct.username}" and permanently remove all of their goals, entries, and backups?`
    );
    if (!confirmed) return;

    setAdminMsg({ type: "", text: "" });
    try {
      await api.delete(`/users/${acct.id}`);
      setAdminMsg({ type: "success", text: `Deleted account ${acct.username}.` });
      await fetchAccounts();
    } catch (err) {
      setAdminMsg({ type: "error", text: extractErrorMessage(err) });
    }
  };

  const timezoneOptions = COMMON_TIMEZONES.includes(timezone)
    ? COMMON_TIMEZONES
    : [timezone, ...COMMON_TIMEZONES];

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings &amp; Profile</h1>
          <p className="page-description">
            Manage your profile, appearance, password{user?.role === "admin" ? ", and user accounts" : ""}.
          </p>
        </div>
      </div>

      {/* Profile & Preferences */}
      <section className="card">
        <h2 className="card-title">Profile &amp; Preferences</h2>
        <p className="card-subtitle">
          Signed in as <strong>{user?.username}</strong> ({user?.email})
        </p>

        {profileMsg.text && (
          <div className={`alert ${profileMsg.type === "error" ? "alert-error" : "alert-success"}`}>
            {profileMsg.text}
          </div>
        )}

        <div className="row-wrap" style={{ marginBottom: "1.25rem" }}>
          <span className="avatar" style={{ width: 64, height: 64, fontSize: "1.25rem" }}>
            {avatarSrc ? (
              <img src={avatarSrc} alt={user?.display_name} />
            ) : (
              getInitials(user?.display_name)
            )}
          </span>

          <div className="row-wrap">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              style={{ display: "none" }}
              onChange={handleAvatarSelected}
            />
            <button
              type="button"
              className="btn"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              <span>{uploadingAvatar ? "Uploading…" : "Upload picture"}</span>
            </button>

            {user?.avatar_url && (
              <button
                type="button"
                className="btn btn-danger"
                disabled={uploadingAvatar}
                onClick={handleRemoveAvatar}
              >
                <Trash2 size={15} />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        <form className="form-stack" onSubmit={handleSaveProfileAndPrefs}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pref-display-name">Display name</label>
              <input
                id="pref-display-name"
                className="input"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="pref-theme">Theme</label>
              <select
                id="pref-theme"
                className="select"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
              >
                <option value="system">System default</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="pref-timezone">Time zone</label>
              <select
                id="pref-timezone"
                className="select"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      {/* Change Password */}
      <section className="card">
        <h2 className="card-title">Change password</h2>
        <p className="card-subtitle">Use at least 8 characters.</p>

        {pwMsg.text && (
          <div className={`alert ${pwMsg.type === "error" ? "alert-error" : "alert-success"}`}>
            {pwMsg.text}
          </div>
        )}

        <form className="form-stack" onSubmit={handleChangePassword}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pw-current">Current password</label>
              <input
                id="pw-current"
                className="input"
                type="password"
                autoComplete="current-password"
                required
                value={pwForm.current}
                onChange={(e) => setPwForm((p) => ({ ...p, current: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="pw-new">New password</label>
              <input
                id="pw-new"
                className="input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={pwForm.next}
                onChange={(e) => setPwForm((p) => ({ ...p, next: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="pw-confirm">Confirm new password</label>
              <input
                id="pw-confirm"
                className="input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={pwForm.confirm}
                onChange={(e) => setPwForm((p) => ({ ...p, confirm: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={savingPw}>
              <KeyRound size={15} />
              <span>{savingPw ? "Updating…" : "Update password"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Admin: Account Management */}
      {user?.role === "admin" && (
        <section className="card">
          <h2 className="card-title">User accounts (Admin)</h2>
          <p className="card-subtitle">
            Create accounts, reset passwords, disable access, or remove users.
          </p>

          {adminMsg.text && (
            <div className={`alert ${adminMsg.type === "error" ? "alert-error" : "alert-success"}`}>
              {adminMsg.text}
            </div>
          )}

          <form
            className="form-stack"
            onSubmit={handleCreateUser}
            style={{
              padding: "1rem",
              borderRadius: "var(--radius-md)",
              background: "var(--bg-subtle)",
              marginBottom: "1.25rem",
            }}
          >
            <strong style={{ fontSize: "0.92rem" }}>Create new account</strong>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="new-username">Username</label>
                <input
                  id="new-username"
                  className="input"
                  type="text"
                  required
                  pattern="[a-zA-Z0-9._-]{2,64}"
                  title="2–64 characters: letters, numbers, dots, underscores, or hyphens"
                  value={newUser.username}
                  onChange={(e) => setNewUser((u) => ({ ...u, username: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="new-display-name">Display name</label>
                <input
                  id="new-display-name"
                  className="input"
                  type="text"
                  required
                  value={newUser.display_name}
                  onChange={(e) => setNewUser((u) => ({ ...u, display_name: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="new-email">Email</label>
                <input
                  id="new-email"
                  className="input"
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="new-password">Temporary password</label>
                <input
                  id="new-password"
                  className="input"
                  type="password"
                  minLength={8}
                  required
                  value={newUser.password}
                  onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="new-role">Role</label>
                <select
                  id="new-role"
                  className="select"
                  value={newUser.role}
                  onChange={(e) => setNewUser((u) => ({ ...u, role: e.target.value }))}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={creatingUser}>
                <UserPlus size={15} />
                <span>{creatingUser ? "Creating…" : "Create account"}</span>
              </button>
            </div>
          </form>

          {loadingAccounts ? (
            <p style={{ color: "var(--text-muted)" }}>Loading accounts…</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acct) => {
                    const isSelf = acct.id === user.id;
                    const isResetting = resetTargetId === acct.id;

                    return (
                      <tr key={acct.id}>
                        <td>
                          <strong>{acct.display_name}</strong>{" "}
                          {isSelf && <span className="badge badge-accent">You</span>}
                          <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                            @{acct.username} · {acct.email}
                          </div>
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ width: "auto", padding: "0.3rem 0.5rem" }}
                            value={acct.role}
                            onChange={(e) => handleRoleChange(acct, e.target.value)}
                            aria-label={`Role for ${acct.username}`}
                          >
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td>
                          <span className={`badge ${acct.is_active ? "badge-ok" : "badge-error"}`}>
                            {acct.is_active ? "Active" : "Disabled"}
                          </span>
                        </td>
                        <td>
                          <div className="row-wrap" style={{ gap: "0.4rem" }}>
                            {!isSelf && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => handleToggleActive(acct)}
                              >
                                {acct.is_active ? "Disable" : "Enable"}
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                setResetTargetId(isResetting ? null : acct.id);
                                setResetPasswordValue("");
                              }}
                            >
                              Reset password
                            </button>

                            {!isSelf && (
                              <button
                                type="button"
                                className="btn btn-sm btn-danger"
                                onClick={() => handleDeleteUser(acct)}
                              >
                                Delete
                              </button>
                            )}
                          </div>

                          {isResetting && (
                            <div className="row-wrap" style={{ marginTop: "0.5rem" }}>
                              <input
                                className="input"
                                style={{ maxWidth: 210, padding: "0.35rem 0.6rem" }}
                                type="password"
                                minLength={8}
                                placeholder="New password (8+ chars)"
                                value={resetPasswordValue}
                                onChange={(e) => setResetPasswordValue(e.target.value)}
                              />
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() => handleResetPassword(acct)}
                              >
                                Save
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
