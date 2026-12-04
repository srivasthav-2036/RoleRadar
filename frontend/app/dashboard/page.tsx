"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  BarChart2,
  FileText,
  Mail,
  RefreshCw,
  Search,
  SlidersHorizontal,
  AlertCircle,
  X,
  MapPin,
  Briefcase,
  GraduationCap,
  Sparkles as SparklesIcon,
  RotateCcw,
  Sunrise,
  Sun,
  MoonStar,
  Building2,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { dashboardApi, recommendationsApi, ApiError } from "@/lib/api";
import { StatCard } from "@/components/stat-card";
import { JobCard } from "@/components/job-card";
import { savedJobsApi } from "@/lib/api";
import { JobDrawer } from "@/components/job-drawer";
import { ActivityTimeline } from "@/components/activity-timeline";
import { SkillGalaxy } from "@/components/skill-galaxy";
import { SchedulerWidget } from "@/components/scheduler-widget";
import { ResumeInsightsPanel } from "@/components/resume-insights-panel";
import { SkeletonJobCard, SkeletonStatCard } from "@/components/skeleton";
import { DashboardFooter } from "@/components/dashboard-footer";
import { PipelineStatusBanner } from "@/components/pipeline-status-banner";
import { usePipelineStatus } from "@/lib/pipeline-status-context";
import type {
  DashboardStats,
  Recommendation,
  ActivityEvent,
  SkillFrequency,
} from "@/lib/types";

// ─── Greeting helpers (Lucide icons, no emoji) ───────────────────────────────

type GreetingPeriod = "morning" | "afternoon" | "evening" | "night";

function getGreetingPeriod(h: number): GreetingPeriod {
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}

function getGreetingText(period: GreetingPeriod): string {
  return {
    morning: "Good morning",
    afternoon: "Good afternoon",
    evening: "Good evening",
    night: "Good night",
  }[period];
}

// function GreetingIcon({ period }: { period: GreetingPeriod }) {
//   const cls = "h-5 w-5 shrink-0";
//   if (period === "morning")
//     return <Sunrise className={`${cls} text-amber-500`} strokeWidth={1.8} />;
//   if (period === "afternoon")
//     return <Sun className={`${cls} text-amber-500`} strokeWidth={1.8} />;
//   if (period === "evening")
//     return <MoonStar className={`${cls} text-violet-400`} strokeWidth={1.8} />;
//   return <Sparkles className={`${cls} text-signal`} strokeWidth={1.8} />;
// }
function GreetingIcon({ period }: { period: GreetingPeriod }) {
  const cls = "h-6 w-6 shrink-0";

  if (period === "morning")
    return (
      <Sunrise
        className={`${cls} text-amber-500 animate-bounce`}
        strokeWidth={2.5}
      />
    );

  if (period === "afternoon")
    return (
      <Sun
        className={`${cls} text-yellow-400 animate-[spin_8s_linear_infinite]`}
        strokeWidth={2.5}
      />
      

    );

  if (period === "evening")
    return (
      <MoonStar
        className={`${cls} text-violet-400 animate-pulse`}
        strokeWidth={2.2}
      />
    );

  return (
    <Sparkles
      className={`${cls} text-signal animate-pulse`}
      strokeWidth={2.5}
    />
  );
}

function formatTimeBadge(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

// ─── Filter types ─────────────────────────────────────────────────────────────

type QuickFilter = "all" | "fresher" | "senior" | "excellent" | "remote";

const QUICK_FILTERS: { id: QuickFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fresher", label: "Fresher" },
  { id: "senior", label: "Senior" },
  { id: "excellent", label: "90%+" },
  { id: "remote", label: "Remote" },
];

const LEVEL_OPTIONS = [
  { id: "all", label: "All Levels" },
  { id: "fresher", label: "Fresher (0-1y)" },
  { id: "junior", label: "Junior (1-3y)" },
  { id: "mid", label: "Mid (3-5y)" },
  { id: "senior", label: "Senior (5-8y)" },
  { id: "lead", label: "Lead (8+y)" },
];

// Employment type options matching backend values
const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Freelance"];

interface MoreFilters {
  role: string;
  level: string;
  minExp: string;
  maxExp: string;
  employmentType: string;
  location: string;
}

// ─── More Filters Dropdown ────────────────────────────────────────────────────

function MoreFiltersDropdown({
  open,
  onClose,
  filters,
  onChange,
  onApplySavedPreferences,
  hasSavedPreferences,
}: {
  open: boolean;
  onClose: () => void;
  filters: MoreFilters;
  onChange: (f: MoreFilters) => void;
  onApplySavedPreferences?: () => void;
  hasSavedPreferences?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const hasActive =
    filters.role !== "" ||
    filters.level !== "all" ||
    filters.minExp !== "" ||
    filters.maxExp !== "" ||
    filters.employmentType !== "" ||
    filters.location !== "";

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full z-30 mt-2 w-80 max-h-[85vh] overflow-y-auto rounded-xl border border-line bg-surface p-4 shadow-card-hover dark:border-line-dark dark:bg-surface-dark sm:w-96"
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="font-display text-[13.5px] font-medium text-ink dark:text-ink-dark">
          Advanced Filters
        </p>
        <div className="flex items-center gap-2">
          {hasSavedPreferences && onApplySavedPreferences && (
            <button
              onClick={onApplySavedPreferences}
              className="flex items-center gap-1 rounded bg-signal-soft px-2 py-0.5 text-[11px] font-medium text-signal hover:bg-signal-soft/80 dark:bg-signal-soft-dark dark:text-signal-dark"
            >
              <SparklesIcon className="h-2.5 w-2.5" />
              Use saved
            </button>
          )}
          {hasActive && (
            <button
              onClick={() =>
                onChange({
                  role: "",
                  level: "all",
                  minExp: "",
                  maxExp: "",
                  employmentType: "",
                  location: "",
                })
              }
              className="text-[11.5px] text-muted underline-offset-2 hover:text-danger hover:underline dark:text-muted-dark"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Role filter */}
      <div className="mb-3">
        <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
          <Briefcase className="h-3 w-3" />
          Target Role / Keyword
        </label>
        <input
          type="text"
          placeholder="e.g. Machine Learning, Frontend, Data…"
          value={filters.role}
          onChange={(e) => onChange({ ...filters, role: e.target.value })}
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[12.5px] text-ink placeholder:text-muted focus:border-ink/30 focus:outline-none dark:border-line-dark dark:bg-paper-dark dark:text-ink-dark dark:placeholder:text-muted-dark"
        />
      </div>

      {/* Experience Level */}
      <div className="mb-3">
        <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
          <GraduationCap className="h-3 w-3" />
          Seniority Level
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {LEVEL_OPTIONS.map((lvl) => (
            <button
              key={lvl.id}
              onClick={() => onChange({ ...filters, level: lvl.id })}
              className={`rounded-lg border px-2 py-1 text-center text-[11px] font-medium transition-colors ${
                filters.level === lvl.id
                  ? "border-signal bg-signal-soft text-signal dark:bg-signal-soft-dark dark:text-signal-dark"
                  : "border-line text-muted hover:border-ink/30 hover:text-ink dark:border-line-dark dark:text-muted-dark"
              }`}
            >
              {lvl.label}
            </button>
          ))}
        </div>
      </div>

      {/* Experience in Years (Min / Max) */}
      <div className="mb-3">
        <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
          <SparklesIcon className="h-3 w-3" />
          Experience in Years
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="mb-1 block text-[10.5px] text-muted dark:text-muted-dark">
              Min Years
            </span>
            <input
              type="number"
              min="0"
              max="30"
              placeholder="0 (Fresher)"
              value={filters.minExp}
              onChange={(e) => onChange({ ...filters, minExp: e.target.value })}
              className="w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted focus:border-ink/30 focus:outline-none dark:border-line-dark dark:bg-paper-dark dark:text-ink-dark dark:placeholder:text-muted-dark"
            />
          </div>
          <div>
            <span className="mb-1 block text-[10.5px] text-muted dark:text-muted-dark">
              Max Years
            </span>
            <input
              type="number"
              min="0"
              max="30"
              placeholder="e.g. 2"
              value={filters.maxExp}
              onChange={(e) => onChange({ ...filters, maxExp: e.target.value })}
              className="w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted focus:border-ink/30 focus:outline-none dark:border-line-dark dark:bg-paper-dark dark:text-ink-dark dark:placeholder:text-muted-dark"
            />
          </div>
        </div>
      </div>

      {/* Location filter */}
      <div className="mb-3">
        <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
          <MapPin className="h-3 w-3" />
          Location keyword
        </label>
        <input
          type="text"
          placeholder="e.g. London, Bangalore, Remote…"
          value={filters.location}
          onChange={(e) => onChange({ ...filters, location: e.target.value })}
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[12.5px] text-ink placeholder:text-muted focus:border-ink/30 focus:outline-none dark:border-line-dark dark:bg-paper-dark dark:text-ink-dark dark:placeholder:text-muted-dark"
        />
      </div>

      {/* Employment type filter */}
      <div>
        <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted dark:text-muted-dark">
          <Briefcase className="h-3 w-3" />
          Employment type
        </label>
        <div className="flex flex-wrap gap-1.5">
          {EMPLOYMENT_TYPES.map((type) => (
            <button
              key={type}
              onClick={() =>
                onChange({
                  ...filters,
                  employmentType: filters.employmentType === type ? "" : type,
                })
              }
              className={`rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${
                filters.employmentType === type
                  ? "border-ink bg-ink text-paper dark:border-ink-dark dark:bg-ink-dark dark:text-paper-dark"
                  : "border-line text-muted hover:border-ink/30 hover:text-ink dark:border-line-dark dark:text-muted-dark"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth();
  const { triggerRefresh } = usePipelineStatus();
  const [savedIds, setSavedIds] = useState<Set<string>>();
  const [savedJobsError, setSavedJobsError] = useState(false);

  useEffect(() => {
    let active = true;
    savedJobsApi.list().then(({ jobs }) => {
      if (active) setSavedIds(new Set(jobs.map(({ job_id }) => job_id)));
    }).catch(() => {
      if (active) setSavedJobsError(true);
    });
    return () => { active = false; };
  }, []);

  async function setJobSaved(jobId: string, saved: boolean) {
    await savedJobsApi.setSaved(jobId, saved);
    setSavedIds((current) => {
      const next = new Set(current);
      if (saved) next.add(jobId);
      else next.delete(jobId);
      return next;
    });
  }

  // Stats
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Recommendations
  const [jobs, setJobs] = useState<Recommendation[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<string | null>(null);

  // Activity + Skills
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [skills, setSkills] = useState<SkillFrequency[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);

  // UI state
  const [selectedJob, setSelectedJob] = useState<Recommendation | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<QuickFilter>("all");
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [moreFilters, setMoreFilters] = useState<MoreFilters>({
    role: "",
    level: "all",
    minExp: "",
    maxExp: "",
    employmentType: "",
    location: "",
  });

  const hasSavedPreferences = Boolean(
    user?.preferences &&
      (user.preferences.target_role ||
        user.preferences.experience_level !== "all" ||
        user.preferences.min_experience_years !== null ||
        user.preferences.max_experience_years !== null)
  );

  const handleApplySavedPreferences = useCallback(() => {
    if (user?.preferences) {
      setMoreFilters((prev) => ({
        ...prev,
        role: user.preferences?.target_role ?? "",
        level: user.preferences?.experience_level ?? "all",
        minExp:
          user.preferences?.min_experience_years !== null &&
          user.preferences?.min_experience_years !== undefined
            ? String(user.preferences.min_experience_years)
            : "",
        maxExp:
          user.preferences?.max_experience_years !== null &&
          user.preferences?.max_experience_years !== undefined
            ? String(user.preferences.max_experience_years)
            : "",
      }));
    }
  }, [user?.preferences]);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await dashboardApi.stats();
      setStats(data);
    } catch (err) {
      setStatsError(err instanceof ApiError ? err.detail : "Failed to load stats.");
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchJobs = useCallback(async () => {
    setJobsLoading(true);
    setJobsError(null);
    try {
      const { recommendations } = await recommendationsApi.list();
      setJobs(recommendations);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setJobs([]);
      } else {
        setJobsError(err instanceof ApiError ? err.detail : "Failed to load recommendations.");
      }
    } finally {
      setJobsLoading(false);
    }
  }, []);

  const fetchActivity = useCallback(async () => {
    setActivityLoading(true);
    setActivityError(null);
    try {
      const { events } = await dashboardApi.activity();
      setActivity(events);
    } catch (err) {
      setActivityError(err instanceof ApiError ? err.detail : "Failed to load activity.");
      setActivity([]);
    } finally {
      setActivityLoading(false);
    }
  }, []);

  const fetchSkills = useCallback(async () => {
    setSkillsLoading(true);
    try {
      const { skills: data } = await dashboardApi.skillFrequency();
      setSkills(data);
    } catch {
      setSkills([]);
    } finally {
      setSkillsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    fetchJobs();
    fetchActivity();
    fetchSkills();
  }, [fetchStats, fetchJobs, fetchActivity, fetchSkills]);

  // Called when the background pipeline finishes — refreshes all data
  const handlePipelineComplete = useCallback(async () => {
    await Promise.all([fetchJobs(), fetchStats(), fetchActivity(), fetchSkills()]);
  }, [fetchJobs, fetchStats, fetchActivity, fetchSkills]);

  async function handleRefresh() {
    setRefreshing(true);
    setRefreshStatus("This may take some time... We are finding the best recommendations for you...");
    try {
      await recommendationsApi.refresh();
      triggerRefresh();
      await Promise.all([fetchJobs(), fetchStats()]);
      setRefreshStatus("Done! Your matches have been updated.");
      setTimeout(() => setRefreshStatus(null), 3000);
    } catch {
      setRefreshStatus(null);
    } finally {
      setRefreshing(false);
    }
  }

  // Filter + search
  const filteredJobs = jobs.filter((job) => {
    const titleLow = job.title.toLowerCase();
    const companyLow = job.company.toLowerCase();
    const levelLow = (job.standard_level ?? job.job_level ?? "").toLowerCase();
    const skillsLow = (job.matched_skills ?? []).join(" ").toLowerCase();

    // 1. Search Query: title, company, skills
    const matchesSearch =
      !searchQuery ||
      titleLow.includes(searchQuery.toLowerCase()) ||
      companyLow.includes(searchQuery.toLowerCase()) ||
      skillsLow.includes(searchQuery.toLowerCase());

    // 2. Quick Filters: all, fresher, senior, excellent (90%+), remote
    const matchesQuickFilter =
      activeFilter === "all" ||
      (activeFilter === "fresher" &&
        (levelLow.includes("fresher") ||
          levelLow.includes("intern") ||
          levelLow.includes("junior") ||
          job.experience_years_min === 0)) ||
      (activeFilter === "senior" &&
        (levelLow.includes("senior") ||
          levelLow.includes("lead") ||
          (job.experience_years_min !== null &&
            job.experience_years_min !== undefined &&
            job.experience_years_min >= 4))) ||
      (activeFilter === "excellent" &&
        (job.overall_match === "Excellent Match" || job.score >= 85)) ||
      (activeFilter === "remote" &&
        job.location?.toLowerCase().includes("remote"));

    // 3. More Filters: Target Role
    const matchesRole =
      !moreFilters.role.trim() ||
      moreFilters.role
        .toLowerCase()
        .split(" ")
        .filter((tok) => tok.length >= 2)
        .some(
          (tok) =>
            titleLow.includes(tok) ||
            levelLow.includes(tok) ||
            skillsLow.includes(tok) ||
            companyLow.includes(tok)
        );

    // 4. More Filters: Experience Level
    let matchesLevel = true;
    if (moreFilters.level && moreFilters.level !== "all") {
      const targetLvl = moreFilters.level.toLowerCase();
      const stdLvl = (job.standard_level ?? "").toLowerCase();
      const minYears = job.experience_years_min;

      if (targetLvl === "fresher") {
        matchesLevel =
          stdLvl === "fresher" ||
          (minYears !== null && minYears !== undefined && minYears <= 1) ||
          stdLvl === "junior";
      } else if (targetLvl === "junior") {
        matchesLevel =
          stdLvl === "junior" ||
          stdLvl === "fresher" ||
          (minYears !== null && minYears !== undefined && minYears <= 2);
      } else if (targetLvl === "mid") {
        matchesLevel =
          stdLvl === "mid" ||
          (minYears !== null &&
            minYears !== undefined &&
            minYears >= 2 &&
            minYears <= 6);
      } else if (targetLvl === "senior") {
        matchesLevel =
          stdLvl === "senior" ||
          stdLvl === "lead" ||
          (minYears !== null && minYears !== undefined && minYears >= 4);
      } else if (targetLvl === "lead") {
        matchesLevel =
          stdLvl === "lead" ||
          (minYears !== null && minYears !== undefined && minYears >= 7);
      }
    }

    // 5. More Filters: Experience in Years (Min & Max)
    let matchesMinExp = true;
    if (moreFilters.minExp.trim() !== "") {
      const minYearsReq = Number(moreFilters.minExp);
      if (!isNaN(minYearsReq)) {
        if (
          job.experience_years_max !== null &&
          job.experience_years_max !== undefined &&
          job.experience_years_max < minYearsReq
        ) {
          matchesMinExp = false;
        }
      }
    }

    let matchesMaxExp = true;
    if (moreFilters.maxExp.trim() !== "") {
      const maxYearsReq = Number(moreFilters.maxExp);
      if (!isNaN(maxYearsReq)) {
        if (
          job.experience_years_min !== null &&
          job.experience_years_min !== undefined &&
          job.experience_years_min > maxYearsReq
        ) {
          matchesMaxExp = false;
        }
      }
    }

    // 6. More Filters: Employment type
    const matchesEmployment =
      !moreFilters.employmentType ||
      job.employment_type
        ?.toLowerCase()
        .includes(moreFilters.employmentType.toLowerCase());

    // 7. More Filters: Location
    const matchesLocation =
      !moreFilters.location ||
      job.location?.toLowerCase().includes(moreFilters.location.toLowerCase());

    return (
      matchesSearch &&
      matchesQuickFilter &&
      matchesRole &&
      matchesLevel &&
      matchesMinExp &&
      matchesMaxExp &&
      matchesEmployment &&
      matchesLocation
    );
  });

  const hasMoreFiltersActive =
    moreFilters.role !== "" ||
    moreFilters.level !== "all" ||
    moreFilters.minExp !== "" ||
    moreFilters.maxExp !== "" ||
    moreFilters.employmentType !== "" ||
    moreFilters.location !== "";

  // Live clock — updates every minute
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const period = getGreetingPeriod(now.getHours());
  const displayName = user?.name ?? user?.email?.split("@")[0] ?? "";

  return (
    <div className="h-screen overflow-y-auto px-6 py-8 md:px-10 md:py-10">
      <div className="mx-auto max-w-6xl">
        {/* ── Greeting ── */}
        <div className="mb-8 flex items-end justify-between">
          <div className="pl-10 md:pl-0">
            {/* Time badge */}
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 dark:border-line-dark dark:bg-surface-dark">
              <span className="h-1.5 w-1.5 rounded-full bg-signal" />
              <span className="font-mono text-[11px] tabular-nums text-muted dark:text-muted-dark">
                {formatTimeBadge(now)}
              </span>
            </div>
            {/* Icon + greeting */}
            <div className="flex items-center gap-2">
              <GreetingIcon period={period} />
              <h1 className="font-display text-[1.6rem] font-medium tracking-tight text-ink dark:text-ink-dark">
                {getGreetingText(period)},{" "}
                <span className="text-signal">{displayName}</span>
              </h1>
            </div>
            <p className="mt-1 text-[13.5px] text-muted dark:text-muted-dark">
              Ready to discover your next opportunity?
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[12.5px] text-muted transition-colors hover:border-ink/30 hover:text-ink disabled:opacity-50 dark:border-line-dark dark:text-muted-dark dark:hover:border-ink-dark/30 dark:hover:text-ink-dark md:px-4 md:py-2 md:text-[13px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{refreshing ? "Scanning..." : "Refresh matches"}</span>
              <span className="sm:hidden">{refreshing ? "..." : "Refresh"}</span>
            </button>
            {/* Refresh status message */}
            {refreshStatus && (
              <p
                className={`text-right text-[11.5px] transition-all duration-300 md:text-[12px] ${
                  refreshStatus.startsWith("Done")
                    ? "text-signal"
                    : "animate-pulse text-muted dark:text-muted-dark"
                }`}
              >
                {refreshStatus}
              </p>
            )}
          </div>
        </div>

        {/* ── Pipeline status banner (shows after upload, auto-refreshes on done) ── */}
        <PipelineStatusBanner onComplete={handlePipelineComplete} />

        {/* ── Stat cards — 2 cols on mobile, 4 on md+ ── */}
        <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {statsLoading ? (
            <>
              <SkeletonStatCard />
              <SkeletonStatCard />
              <SkeletonStatCard />
              <SkeletonStatCard />
            </>
          ) : (
            <>
              <StatCard
                label="New matches today"
                value={stats?.new_matches_today}
                icon={Sparkles}
                iconColor="text-signal"
              />
              <StatCard
                label="Avg match score"
                value={stats?.avg_match_score}
                suffix="%"
                icon={BarChart2}
              />
              <StatCard
                label="Resume strength"
                value={stats?.resume_strength}
                suffix="%"
                icon={FileText}
              />
              <StatCard
                label="Emails sent"
                value={stats?.emails_sent}
                icon={Mail}
              />
            </>
          )}
        </div>

        {/* ── Stats error ── */}
        {statsError && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-danger/20 bg-danger/5 px-4 py-3 text-[13px] text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {statsError}
          </div>
        )}

        {/* ── Company Portals Scanner Banner ── */}
        <div className="mb-8 relative overflow-hidden rounded-2xl border border-accent/25 bg-gradient-to-r from-accent/[0.08] via-surface to-surface p-5 dark:border-accent/30 dark:from-accent/[0.12] dark:via-surface-dark dark:to-surface-dark shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-md shadow-accent/25">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-ink dark:text-ink-dark">
                    Scan Specific Company Portals
                  </h3>
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">
                    New Feature
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted dark:text-muted-dark max-w-xl">
                  Target 30 leading company career portals directly — including Google, Anthropic, Nvidia, Microsoft, Amazon, OpenAI, TCS, and JPMC.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/portals"
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-accent/90"
            >
              <span>Explore 30 Portals</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* ── Main grid: jobs + right panel ── */}
        {/* On mobile: right panel widgets appear ABOVE job list; on lg+: side by side */}
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[1fr_296px]">
          {/* ── Right panel — shown first on mobile (above jobs) ── */}
          <div className="order-first space-y-6 lg:order-last lg:pt-11">
            {/* Scheduler widget */}
            <SchedulerWidget stats={stats} loading={statsLoading} />

            {/* Activity timeline */}
            <div className="rounded-xl2 border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark">
              <p className="mb-4 font-display text-[14px] font-medium text-ink dark:text-ink-dark">
                Activity
              </p>
              <ActivityTimeline
                events={activity}
                loading={activityLoading}
                error={activityError}
              />
            </div>

            {/* Skill Galaxy */}
            <div>
              <p className="mb-3 font-display text-[14px] font-medium text-ink dark:text-ink-dark">
                Skill Galaxy
              </p>
              <p className="mb-3 text-[12.5px] text-muted dark:text-muted-dark">
                Skills matched across your recommendations — larger = more frequent.
              </p>
              <SkillGalaxy skills={skills} loading={skillsLoading} />
            </div>

            {/* Resume Insights */}
            <ResumeInsightsPanel skills={skills} loading={skillsLoading} />
          </div>

          {/* ── Left: Filters + Job cards ── */}
          <div className="order-last lg:order-first">
            {/* Filter bar */}
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-muted dark:text-muted-dark" />
                <input
                  type="text"
                  placeholder="Search by title or company"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-[13.5px] text-ink placeholder:text-muted focus:border-ink/30 focus:outline-none dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-muted-dark dark:focus:border-ink-dark/30"
                />
              </div>

              <div className="flex items-center gap-2">
                {QUICK_FILTERS.map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => setActiveFilter(id)}
                    className={`rounded-full border px-3 py-1.5 text-[12.5px] transition-colors ${
                      activeFilter === id
                        ? "border-ink bg-ink text-paper dark:border-ink-dark dark:bg-ink-dark dark:text-paper-dark"
                        : "border-line text-muted hover:border-ink/30 hover:text-ink dark:border-line-dark dark:text-muted-dark dark:hover:border-ink-dark/30 dark:hover:text-ink-dark"
                    }`}
                  >
                    {label}
                  </button>
                ))}

                {/* More button with dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setMoreFiltersOpen((v) => !v)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] transition-colors ${
                      hasMoreFiltersActive
                        ? "border-ink bg-ink text-paper dark:border-ink-dark dark:bg-ink-dark dark:text-paper-dark"
                        : "border-line text-muted hover:border-ink/30 hover:text-ink dark:border-line-dark dark:text-muted-dark dark:hover:border-ink-dark/30 dark:hover:text-ink-dark"
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" strokeWidth={2} />
                    More
                    {hasMoreFiltersActive && (
                      <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-paper text-[9px] font-bold text-ink dark:bg-paper-dark dark:text-ink-dark">
                        {[
                          moreFilters.role,
                          moreFilters.level !== "all" ? moreFilters.level : "",
                          moreFilters.minExp,
                          moreFilters.maxExp,
                          moreFilters.employmentType,
                          moreFilters.location,
                        ].filter(Boolean).length}
                      </span>
                    )}
                  </button>
                  <MoreFiltersDropdown
                    open={moreFiltersOpen}
                    onClose={() => setMoreFiltersOpen(false)}
                    filters={moreFilters}
                    onChange={setMoreFilters}
                    hasSavedPreferences={hasSavedPreferences}
                    onApplySavedPreferences={handleApplySavedPreferences}
                  />
                </div>

                {/* Clear more filters if active */}
                {hasMoreFiltersActive && (
                  <button
                    onClick={() =>
                      setMoreFilters({
                        role: "",
                        level: "all",
                        minExp: "",
                        maxExp: "",
                        employmentType: "",
                        location: "",
                      })
                    }
                    title="Clear all filters"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-muted hover:border-danger/30 hover:text-danger dark:border-line-dark dark:text-muted-dark"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Active filter summary pill */}
            {hasMoreFiltersActive && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-[12px] text-muted dark:border-line-dark dark:bg-surface-dark dark:text-muted-dark">
                <span className="font-medium text-ink dark:text-ink-dark">Active filters:</span>
                {moreFilters.role && (
                  <span className="rounded bg-paper px-2 py-0.5 font-mono text-[11px] text-ink dark:bg-paper-dark dark:text-ink-dark">
                    Role: <strong>{moreFilters.role}</strong>
                  </span>
                )}
                {moreFilters.level !== "all" && (
                  <span className="rounded bg-paper px-2 py-0.5 font-mono text-[11px] capitalize text-ink dark:bg-paper-dark dark:text-ink-dark">
                    Level: <strong>{moreFilters.level}</strong>
                  </span>
                )}
                {(moreFilters.minExp || moreFilters.maxExp) && (
                  <span className="rounded bg-paper px-2 py-0.5 font-mono text-[11px] text-ink dark:bg-paper-dark dark:text-ink-dark">
                    Exp: <strong>{moreFilters.minExp || "0"} - {moreFilters.maxExp || "any"} yrs</strong>
                  </span>
                )}
                {moreFilters.location && (
                  <span className="rounded bg-paper px-2 py-0.5 text-ink dark:bg-paper-dark dark:text-ink-dark">
                    Location: <strong>{moreFilters.location}</strong>
                  </span>
                )}
                {moreFilters.employmentType && (
                  <span className="rounded bg-paper px-2 py-0.5 text-ink dark:bg-paper-dark dark:text-ink-dark">
                    Type: <strong>{moreFilters.employmentType}</strong>
                  </span>
                )}
                <button
                  onClick={() =>
                    setMoreFilters({
                      role: "",
                      level: "all",
                      minExp: "",
                      maxExp: "",
                      employmentType: "",
                      location: "",
                    })
                  }
                  className="ml-auto text-[11.5px] font-medium text-danger hover:underline"
                >
                  Clear all
                </button>
              </div>
            )}

            {/* Job cards */}
            {jobsLoading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[...Array(4)].map((_, i) => (
                  <SkeletonJobCard key={i} />
                ))}
              </div>
            ) : jobsError ? (
              <div className="flex flex-col items-center justify-center rounded-xl2 border border-line bg-surface px-6 py-16 text-center dark:border-line-dark dark:bg-surface-dark">
                <AlertCircle className="mb-3 h-8 w-8 text-danger/50" />
                <p className="font-display text-[15px] font-medium text-ink dark:text-ink-dark">
                  Couldn&apos;t load recommendations
                </p>
                <p className="mt-1 text-[13px] text-muted dark:text-muted-dark">{jobsError}</p>
                <button
                  onClick={fetchJobs}
                  className="mt-4 rounded-full border border-line px-4 py-2 text-[13px] text-muted transition-colors hover:border-ink/30 hover:text-ink dark:border-line-dark dark:text-muted-dark"
                >
                  Try again
                </button>
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl2 border border-dashed border-line bg-surface px-6 py-16 text-center dark:border-line-dark dark:bg-surface-dark">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-paper dark:border-line-dark dark:bg-paper-dark">
                  <Sparkles className="h-5 w-5 text-muted dark:text-muted-dark" />
                </div>
                {jobs.length === 0 ? (
                  <>
                    <p className="font-display text-[16px] font-medium text-ink dark:text-ink-dark">
                      Looks quiet today.
                    </p>
                    <p className="mt-2 max-w-xs text-[13.5px] leading-relaxed text-muted dark:text-muted-dark">
                      We&apos;re continuously searching for jobs that match your profile. Upload
                      your resume to start the pipeline.
                    </p>
                    <a
                      href="/dashboard/resume"
                      className="mt-5 rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-paper transition-colors hover:bg-ink/85 dark:bg-ink-dark dark:text-paper-dark"
                    >
                      Upload resume
                    </a>
                  </>
                ) : (
                  <>
                    <p className="font-display text-[16px] font-medium text-ink dark:text-ink-dark">
                      No results found
                    </p>
                    <p className="mt-1 text-[13px] text-muted dark:text-muted-dark">
                      Try adjusting your search or filters.
                    </p>
                    <button
                      onClick={() => {
                        setSearchQuery("");
                        setActiveFilter("all");
                        setMoreFilters({
                          role: "",
                          level: "all",
                          minExp: "",
                          maxExp: "",
                          employmentType: "",
                          location: "",
                        });
                      }}
                      className="mt-4 text-[13px] text-muted underline-offset-2 hover:underline dark:text-muted-dark"
                    >
                      Clear all filters
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredJobs.map((job) => (
                  <JobCard
                    key={job.job_id}
                    job={job}
                    onViewDetails={setSelectedJob}
                    saved={savedIds?.has(job.job_id)}
                    onSetSaved={setJobSaved}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right panel removed from here — rendered above */}
        </div>
      </div>

      {/* Job detail drawer */}
      {savedJobsError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">Could not load bookmarks. Refresh the page to retry.</p>}
      <JobDrawer job={selectedJob} onClose={() => setSelectedJob(null)} />

      {/* Footer */}
      <DashboardFooter />
    </div>
  );
}
