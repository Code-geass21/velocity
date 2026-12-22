import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";

export default function Dashboard() {
  const { user } = useAuth();
  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.display_name}</h1>
          <p className="page-description">
            Overview of your goals, streaks, and baselines.
          </p>
        </div>
        <Link to="/settings" className="btn">
          Account settings
        </Link>
      </div>
      <section className="card">
        <h2 className="card-title">Ready for Phase 3</h2>
        <p style={{ margin: 0, color: "var(--text-secondary)" }}>
          Your account, theme, and navigation shell are active. Goals, parameters, baselines, and entry logging arrive in Phase 3, followed by charts in Phase 4.
        </p>
      </section>
    </div>
  );
}
