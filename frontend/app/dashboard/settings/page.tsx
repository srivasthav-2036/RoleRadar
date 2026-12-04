"use client";

import { useCallback, useState } from "react";
import {
  Settings,
  User,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Bell,
  BellOff,
  SlidersHorizontal,
  Briefcase,
  GraduationCap,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { PipelineStatusBanner } from "@/components/pipeline-status-banner";
import { useNavigationLoading } from "@/lib/navigation-context";
import { authApi, ApiError } from "@/lib/api";

const POPULAR_ROLES = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Machine Learning Engineer",
  "Data Scientist",
  "AI Engineer",
  "DevOps Engineer",
  "Product Manager",
];

const EXPERIENCE_LEVELS = [
  { id: "all", label: "All Levels", desc: "No level filter" },
  { id: "fresher", label: "Fresher / Entry-Level", desc: "0-1 years" },
  { id: "junior", label: "Junior", desc: "1-3 years" },
  { id: "mid", label: "Mid-Level", desc: "3-5 years" },
  { id: "senior", label: "Senior", desc: "5-8 years" },
  { id: "lead", label: "Lead / Principal", desc: "8+ years" },
];

export default function SettingsPage() {
  const { startLoading } = useNavigationLoading();
  const { user, logout, refreshUser } = useAuth();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);

  // Email notification preference
  const [notifEnabled, setNotifEnabled] = useState<boolean>(
    user?.email_notifications ?? true
  );
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  // Job search & recommendation preferences
  const [targetRole, setTargetRole] = useState(user?.preferences?.target_role ?? "");
  const [expLevel, setExpLevel] = useState(user?.preferences?.experience_level ?? "all");
  const [minExp, setMinExp] = useState<string>(
    user?.preferences?.min_experience_years !== null && user?.preferences?.min_experience_years !== undefined
      ? String(user?.preferences?.min_experience_years)
      : ""
  );
  const [maxExp, setMaxExp] = useState<string>(
    user?.preferences?.max_experience_years !== null && user?.preferences?.max_experience_years !== undefined
      ? String(user?.preferences?.max_experience_years)
      : ""
  );
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefMsg, setPrefMsg] = useState<string | null>(null);
  const [prefError, setPrefError] = useState<string | null>(null);

  const syncPreferencesFromUser = useCallback(() => {
    if (user?.preferences) {
      setTargetRole(user.preferences.target_role ?? "");
      setExpLevel(user.preferences.experience_level ?? "all");
      setMinExp(
        user.preferences.min_experience_years !== null && user.preferences.min_experience_years !== undefined
          ? String(user.preferences.min_experience_years)
          : ""
      );
      setMaxExp(
        user.preferences.max_experience_years !== null && user.preferences.max_experience_years !== undefined
          ? String(user.preferences.max_experience_years)
          : ""
      );
    }
  }, [user?.preferences]);

  // Sync when user object changes
  useState(() => {
    syncPreferencesFromUser();
  });

  function handleLogout() {
    setLoggingOut(true);
    startLoading();
    logout();
    router.push("/login");
  }

  const handleRefreshProfile = useCallback(async () => {
    setRefreshing(true);
    setRefreshMsg(null);
    try {
      await refreshUser();
      setRefreshMsg("Profile refreshed successfully.");
    } catch {
      setRefreshMsg("Could not refresh profile.");
    } finally {
      setRefreshing(false);
      setTimeout(() => setRefreshMsg(null), 3000);
    }
  }, [refreshUser]);

  const handleToggleNotifications = useCallback(async () => {
    const newValue = !notifEnabled;
    setNotifSaving(true);
    setNotifMsg(null);
    setNotifError(null);
    try {
      await authApi.setNotifications(newValue);
      setNotifEnabled(newValue);
      // Sync user object so preference is reflected everywhere
      await refreshUser();
      setNotifMsg(
        newValue
          ? "Recommendation emails turned on."
          : "Recommendation emails turned off."
      );
      setTimeout(() => setNotifMsg(null), 3000);
    } catch (err) {
      setNotifError(
        err instanceof ApiError ? err.detail : "Could not save preference."
      );
    } finally {
      setNotifSaving(false);
    }
  }, [notifEnabled, refreshUser]);

  const handleSavePreferences = useCallback(async () => {
    setPrefSaving(true);
    setPrefMsg(null);
    setPrefError(null);
    try {
      const minYearsNum = minExp.trim() === "" ? null : Number(minExp);
      const maxYearsNum = maxExp.trim() === "" ? null : Number(maxExp);

      await authApi.setPreferences({
        target_role: targetRole.trim(),
        experience_level: expLevel,
        min_experience_years: isNaN(minYearsNum as number) ? null : minYearsNum,
        max_experience_years: isNaN(maxYearsNum as number) ? null : maxYearsNum,
      });
      await refreshUser();
      setPrefMsg("Preferences saved successfully! Your matches are now filtered by these criteria.");
      setTimeout(() => setPrefMsg(null), 5000);
    } catch (err) {
      setPrefError(
        err instanceof ApiError ? err.detail : "Could not save preferences."
      );
    } finally {
      setPrefSaving(false);
    }
  }, [targetRole, expLevel, minExp, maxExp, refreshUser]);

  const handleResetPreferences = useCallback(async () => {
    setPrefSaving(true);
    setPrefMsg(null);
    setPrefError(null);
    try {
      await authApi.setPreferences({
        target_role: "",
        experience_level: "all",
        min_experience_years: null,
        max_experience_years: null,
      });
      setTargetRole("");
      setExpLevel("all");
      setMinExp("");
      setMaxExp("");
      await refreshUser();
      setPrefMsg("Preferences reset to show all opportunities.");
      setTimeout(() => setPrefMsg(null), 4000);
    } catch (err) {
      setPrefError(
        err instanceof ApiError ? err.detail : "Could not reset preferences."
      );
    } finally {
      setPrefSaving(false);
    }
  }, [refreshUser]);

  return (
    <div className="h-screen overflow-y-auto px-6 py-8 md:px-10 md:py-10">
      <div className="mx-auto max-w-2xl">
        <PipelineStatusBanner />
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2.5 pl-10 md:pl-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
              <Settings className="h-4 w-4 text-muted dark:text-muted-dark" />
            </div>
            <h1 className="font-display text-[1.4rem] font-medium tracking-tight text-ink dark:text-ink-dark">
              Settings
            </h1>
          </div>
          <p className="mt-2 text-[13.5px] text-muted dark:text-muted-dark">
            Account preferences and session management.
          </p>
        </div>

        <div className="space-y-4">
          {/* Profile */}
          <div className="rounded-xl border border-line bg-surface p-6 dark:border-line-dark dark:bg-surface-dark">
            <div className="mb-4 flex items-center gap-2">
              <User className="h-4 w-4 text-muted dark:text-muted-dark" />
              <p className="font-display text-[14px] font-medium text-ink dark:text-ink-dark">
                Profile
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted dark:text-muted-dark">
                    Email
                  </p>
                  <p className="mt-0.5 text-[13.5px] text-ink dark:text-ink-dark">
                    {user?.email ?? "—"}
                  </p>
                </div>
              </div>

              {user?.name && (
                <div className="flex items-center justify-between rounded-lg border border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted dark:text-muted-dark">
                      Name
                    </p>
                    <p className="mt-0.5 text-[13.5px] text-ink dark:text-ink-dark">
                      {user.name}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted dark:text-muted-dark">
                    User ID
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] text-muted dark:text-muted-dark">
                    {user?.user_id ?? "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Refresh */}
            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={handleRefreshProfile}
                disabled={refreshing}
                className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12.5px] text-muted transition-colors hover:border-ink/30 hover:text-ink disabled:opacity-50 dark:border-line-dark dark:text-muted-dark"
              >
                {refreshing ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                Refresh profile
              </button>
              {refreshMsg && (
                <span className="flex items-center gap-1 text-[12.5px] text-signal">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {refreshMsg}
                </span>
              )}
            </div>
          </div>

          {/* Job Search Preferences & Filters */}
          <div className="rounded-xl border border-line bg-surface p-6 dark:border-line-dark dark:bg-surface-dark">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-signal" />
                <p className="font-display text-[14px] font-medium text-ink dark:text-ink-dark">
                  Job Search Preferences & Filters
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetPreferences}
                disabled={prefSaving}
                className="flex items-center gap-1 text-[11.5px] text-muted transition-colors hover:text-ink disabled:opacity-50 dark:text-muted-dark dark:hover:text-ink-dark"
              >
                <RotateCcw className="h-3 w-3" />
                Reset to default
              </button>
            </div>
            <p className="mb-5 text-[12.5px] text-muted dark:text-muted-dark">
              Customize target roles, seniority level, and years of experience to personalize your job recommendations.
            </p>

            <div className="space-y-4">
              {/* Target Role input */}
              <div className="rounded-lg border border-line bg-paper p-4 dark:border-line-dark dark:bg-paper-dark">
                <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
                  <Briefcase className="h-3 w-3 text-signal" />
                  Target Role / Domain
                </label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Software Engineer, Machine Learning, Full Stack…"
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-muted focus:border-ink/40 focus:outline-none dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-muted-dark"
                />
                {/* Popular role suggestions chips */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[9.5px] uppercase tracking-wider text-muted dark:text-muted-dark">
                    Quick select:
                  </span>
                  {POPULAR_ROLES.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setTargetRole(role)}
                      className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                        targetRole.toLowerCase() === role.toLowerCase()
                          ? "border-signal bg-signal-soft text-signal dark:bg-signal-soft-dark dark:text-signal-dark"
                          : "border-line text-muted hover:border-ink/30 hover:text-ink dark:border-line-dark dark:text-muted-dark"
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              {/* Experience Level Segmented Pills */}
              <div className="rounded-lg border border-line bg-paper p-4 dark:border-line-dark dark:bg-paper-dark">
                <label className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
                  <GraduationCap className="h-3 w-3 text-signal" />
                  Experience Level / Seniority
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {EXPERIENCE_LEVELS.map((lvl) => {
                    const active = expLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setExpLevel(lvl.id)}
                        className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-colors ${
                          active
                            ? "border-signal bg-signal-soft/70 shadow-sm dark:bg-signal-soft-dark/50"
                            : "border-line bg-surface hover:border-ink/20 dark:border-line-dark dark:bg-surface-dark"
                        }`}
                      >
                        <span
                          className={`text-[12.5px] font-medium ${
                            active
                              ? "font-semibold text-signal dark:text-signal-dark"
                              : "text-ink dark:text-ink-dark"
                          }`}
                        >
                          {lvl.label}
                        </span>
                        <span className="mt-0.5 font-mono text-[10px] text-muted dark:text-muted-dark">
                          {lvl.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Experience in Years (Range) */}
              <div className="rounded-lg border border-line bg-paper p-4 dark:border-line-dark dark:bg-paper-dark">
                <label className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
                  <Sparkles className="h-3 w-3 text-signal" />
                  Experience Range (Years)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="mb-1 block text-[11.5px] text-muted dark:text-muted-dark">
                      Minimum Years
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={minExp}
                      onChange={(e) => setMinExp(e.target.value)}
                      placeholder="e.g. 0 (Fresher)"
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-muted focus:border-ink/40 focus:outline-none dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-muted-dark"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-[11.5px] text-muted dark:text-muted-dark">
                      Maximum Years
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={maxExp}
                      onChange={(e) => setMaxExp(e.target.value)}
                      placeholder="e.g. 2 or leave blank"
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-muted focus:border-ink/40 focus:outline-none dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-muted-dark"
                    />
                  </div>
                </div>
                <p className="mt-2 text-[11.5px] text-muted dark:text-muted-dark">
                  Set 0 min and 1-2 max to target fresh graduate roles, or higher for experienced positions.
                </p>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSavePreferences}
                  disabled={prefSaving}
                  className="flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13px] font-medium text-paper transition-colors hover:bg-ink/85 disabled:opacity-50 dark:bg-ink-dark dark:text-paper-dark"
                >
                  {prefSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Save preferences
                </button>
                {prefMsg && (
                  <span className="flex items-center gap-1 text-[12.5px] text-signal">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {prefMsg}
                  </span>
                )}
                {prefError && (
                  <span className="flex items-center gap-1 text-[12.5px] text-danger">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {prefError}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Notifications */}
          <div className="rounded-xl border border-line bg-surface p-6 dark:border-line-dark dark:bg-surface-dark">
            <div className="mb-4 flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted dark:text-muted-dark" />
              <p className="font-display text-[14px] font-medium text-ink dark:text-ink-dark">
                Notifications
              </p>
            </div>

            <div className="rounded-lg border border-line bg-paper px-4 py-4 dark:border-line-dark dark:bg-paper-dark">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {notifEnabled ? (
                      <Bell className="h-3.5 w-3.5 text-signal" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5 text-muted dark:text-muted-dark" />
                    )}
                    <p className="text-[13.5px] font-medium text-ink dark:text-ink-dark">
                      Recommendation emails
                    </p>
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted dark:text-muted-dark">
                    {notifEnabled
                      ? "You will receive an email when new job matches are found."
                      : "You will not receive recommendation emails. Jobs are still matched and stored for you."}
                  </p>
                </div>

                {/* Toggle switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifEnabled}
                  id="notifications-toggle"
                  disabled={notifSaving}
                  onClick={handleToggleNotifications}
                  className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus:outline-none disabled:opacity-50 ${
                    notifEnabled
                      ? "bg-signal"
                      : "bg-line dark:bg-line-dark"
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      notifEnabled ? "translate-x-[22px]" : "translate-x-[2px]"
                    }`}
                  />
                  {notifSaving && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <Loader2 className="h-3 w-3 animate-spin text-white/70" />
                    </span>
                  )}
                </button>
              </div>
            </div>

            {notifMsg && (
              <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-signal">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {notifMsg}
              </p>
            )}
            {notifError && (
              <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-danger">
                <AlertCircle className="h-3.5 w-3.5" />
                {notifError}
              </p>
            )}
          </div>

          {/* Danger zone */}
          <div className="rounded-xl border border-danger/15 bg-danger/3 p-6 dark:bg-danger/5">
            <div className="mb-4 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-danger/60" />
              <p className="font-display text-[14px] font-medium text-ink dark:text-ink-dark">
                Session
              </p>
            </div>
            <p className="mb-4 text-[13px] text-muted dark:text-muted-dark">
              Signing out will clear your local session. Your data remains on the server.
            </p>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-1.5 rounded-lg border border-danger/20 bg-danger/5 px-4 py-2 text-[13px] font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
