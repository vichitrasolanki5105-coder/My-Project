import { useState, useEffect } from "react";
import {
  Bot,
  ArrowRight,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
];

/**
 * Responsive sticky SaaS navbar with brand logo, section links,
 * Dashboard shortcut, and authenticated session controls.
 */
export default function Navbar({
  user,
  authChecking = false,
  onOpenPractice,
  onOpenRoadmap,
  onOpenLeaderboard,
  onOpenAdmin,
  onOpenDashboard,
  onOpenLogin,
  onOpenSignup,
  onLogout,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLinkClick = () => {
    setMobileOpen(false);
  };

  return (
    <header className={`navbar-wrapper ${scrolled ? "navbar-scrolled" : ""}`}>
      <nav className="navbar" aria-label="Main navigation">
        <a href="#home" className="logo" onClick={handleLinkClick}>
          <div className="logo-icon">
            <Bot size={22} />
          </div>
          <span>
            AI <span className="logo-highlight">Interviewer</span>
          </span>
        </a>

        <div className="nav-links">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="nav-link">
              {item.label}
            </a>
          ))}
          {onOpenPractice && (
            <button
              type="button"
              className="nav-link"
              style={{ background: "none", border: "none", cursor: "pointer" }}
              onClick={onOpenPractice}
            >
              Practice
            </button>
          )}
          {onOpenRoadmap && (
            <button
              type="button"
              className="nav-link"
              style={{ background: "none", border: "none", cursor: "pointer" }}
              onClick={onOpenRoadmap}
            >
              Learning Roadmap
            </button>
          )}
          {onOpenLeaderboard && (
            <button
              type="button"
              className="nav-link"
              style={{ background: "none", border: "none", cursor: "pointer" }}
              onClick={onOpenLeaderboard}
            >
              Leaderboard
            </button>
          )}
        </div>

        <div className="nav-buttons">
          <button
            type="button"
            className="nav-dashboard-btn"
            onClick={onOpenDashboard}
          >
            <LayoutDashboard size={16} />
            <span>Dashboard</span>
          </button>

          {!authChecking &&
            user?.role === "admin" &&
            user?.isAdmin === true &&
            onOpenAdmin && (
              <button
                type="button"
                className="nav-dashboard-btn"
                style={{
                  borderColor: "rgba(167, 139, 250, 0.55)",
                  background: "rgba(124, 58, 237, 0.2)",
                  color: "#f3e8ff",
                }}
                onClick={onOpenAdmin}
              >
                <ShieldCheck size={16} />
                <span>Admin Panel</span>
              </button>
            )}

          {user ? (
            <button
              type="button"
              className="login-btn"
              onClick={onLogout}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="login-btn"
                onClick={onOpenLogin}
              >
                Login
              </button>

              <button
                type="button"
                className="get-started-btn"
                onClick={onOpenSignup}
              >
                <span>Get Started</span>
                <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {mobileOpen && (
        <div className="mobile-drawer" role="dialog" aria-label="Mobile menu">
          <div className="mobile-nav-links">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="mobile-nav-link"
                onClick={handleLinkClick}
              >
                {item.label}
              </a>
            ))}
            {onOpenPractice && (
              <button
                type="button"
                className="mobile-nav-link"
                style={{ background: "none", border: "none", textAlign: "left", cursor: "pointer" }}
                onClick={() => {
                  setMobileOpen(false);
                  onOpenPractice();
                }}
              >
                Practice
              </button>
            )}
            {onOpenRoadmap && (
              <button
                type="button"
                className="mobile-nav-link"
                style={{ background: "none", border: "none", textAlign: "left", cursor: "pointer" }}
                onClick={() => {
                  setMobileOpen(false);
                  onOpenRoadmap();
                }}
              >
                Learning Roadmap
              </button>
            )}
            {onOpenLeaderboard && (
              <button
                type="button"
                className="mobile-nav-link"
                style={{ background: "none", border: "none", textAlign: "left", cursor: "pointer" }}
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLeaderboard();
                }}
              >
                Leaderboard
              </button>
            )}
          </div>

          <div className="mobile-nav-actions">
            <button
              type="button"
              className="nav-dashboard-btn mobile-full-btn"
              onClick={() => {
                setMobileOpen(false);
                onOpenDashboard();
              }}
            >
              <LayoutDashboard size={16} />
              <span>Dashboard</span>
            </button>

            {!authChecking &&
              user?.role === "admin" &&
              user?.isAdmin === true &&
              onOpenAdmin && (
                <button
                  type="button"
                  className="nav-dashboard-btn mobile-full-btn"
                  style={{
                    borderColor: "rgba(167, 139, 250, 0.55)",
                    background: "rgba(124, 58, 237, 0.2)",
                    color: "#f3e8ff",
                  }}
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAdmin();
                  }}
                >
                  <ShieldCheck size={16} />
                  <span>Admin Panel</span>
                </button>
              )}

            {user ? (
              <button
                type="button"
                className="login-btn mobile-full-btn"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
              >
                <LogOut size={15} />
                <span>Logout ({user.name})</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="login-btn mobile-full-btn"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenLogin();
                  }}
                >
                  Login
                </button>

                <button
                  type="button"
                  className="get-started-btn mobile-full-btn"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenSignup();
                  }}
                >
                  <span>Get Started</span>
                  <ArrowRight size={16} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
