"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Search,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Check,
  RotateCcw,
  SlidersHorizontal,
  MapPin,
  Briefcase,
  ChevronRight,
  TrendingUp,
  Globe,
  Layers,
  ArrowRight,
} from "lucide-react";
import { portalsApi, ApiError } from "@/lib/api";
import type { CompanyPortal, PortalScanResult, Recommendation } from "@/lib/types";
import { CompanyLogo } from "@/components/company-logo";
import { JobBookmark, useJobBookmarks } from "@/components/job-bookmark";

// Category definitions
const CATEGORIES = [
  "All",
  "Big Tech & FAANG+",
  "IT Services & Consulting",
  "AI & Frontier Tech",
  "Finance & Banking",
  "Semiconductors & Systems",
  "Big 4 & Advisory",
  "Consumer Tech & Media",
] as const;

// Quick Presets
const PRESETS = [
  {
    label: "Big Tech & FAANG+",
    ids: ["amazon", "meta", "google", "microsoft", "netflix", "apple", "oracle"],
  },
  {
    label: "AI Pioneers",
    ids: ["openai", "anthropic", "spacex", "databricks"],
  },
  {
    label: "IT Services",
    ids: ["tcs", "wipro", "infosys", "accenture", "capgemini", "cognizant", "hcltech", "epam"],
  },
  {
    label: "Semiconductors",
    ids: ["nvidia", "amd", "intel", "ibm", "dell"],
  },
  {
    label: "Finance & Advisory",
    ids: ["jpmc", "wells_fargo", "de_shaw", "ey", "deloitte"],
  },
];

export default function CompanyPortalsPage() {
  const bookmarks = useJobBookmarks();
  const [companies, setCompanies] = useState<CompanyPortal[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(["google", "amazon", "microsoft", "anthropic", "nvidia"])
  );
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [searchFilter, setSearchFilter] = useState<string>("");
  const [roleKeyword, setRoleKeyword] = useState<string>("Software Engineer");
  const [location, setLocation] = useState<string>("India");

  const [loading, setLoading] = useState<boolean>(true);
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanResult, setScanResult] = useState<PortalScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch company catalog
  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await portalsApi.getCompanies();
      setCompanies(data.companies);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : "Failed to load company portals list."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  // Filter companies by category and search text
  const filteredCompanies = useMemo(() => {
    return companies.filter((c) => {
      const matchesCategory =
        activeCategory === "All" || c.category === activeCategory;
      const matchesSearch =
        searchFilter.trim() === "" ||
        c.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
        c.description.toLowerCase().includes(searchFilter.toLowerCase()) ||
        c.category.toLowerCase().includes(searchFilter.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [companies, activeCategory, searchFilter]);

  // Selection handlers
  const toggleCompany = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredCompanies.forEach((c) => next.add(c.id));
      return next;
    });
  };

  const deselectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredCompanies.forEach((c) => next.delete(c.id));
      return next;
    });
  };

  const selectPreset = (ids: string[]) => {
    setSelectedIds(new Set(ids));
  };

  // Trigger Portal Scan
  const handleScan = async () => {
    if (selectedIds.size === 0) {
      setError("Please select at least one company portal to scan.");
      return;
    }

    setScanning(true);
    setError(null);
    setScanResult(null);

    try {
      const result = await portalsApi.scan({
        company_ids: Array.from(selectedIds),
        role_keyword: roleKeyword.trim(),
        location: location.trim(),
      });
      setScanResult(result);
      // Refresh database counts
      loadCompanies();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : "Failed to scan career portals. Please try again."
      );
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="h-screen overflow-y-auto px-6 py-8 md:px-10 md:py-10">
      <div className="mx-auto max-w-6xl space-y-8 pb-16">
        {/* ─── Hero Header ────────────────────────────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-3xl border border-border-subtle bg-gradient-to-br from-card via-card to-card-subtle p-7 shadow-sm dark:border-border-subtle-dark dark:from-card-dark dark:via-card-dark dark:to-card-subtle-dark">
          <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 pl-10 md:pl-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                <Building2 className="h-3.5 w-3.5" />
                <span>Direct ATS & Career Portal Scanner</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-ink dark:text-ink-dark sm:text-3xl">
                Targeted Company Portals
              </h1>
              <p className="max-w-2xl text-xs sm:text-sm text-muted dark:text-muted-dark leading-relaxed">
                Scan live career portals of 30 premier companies across Big Tech, AI Pioneers,
                Fintech/Banking, Semiconductors, and Global Consulting. We harvest active postings, match them to your resume, and refresh your recommendations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-card/60 px-4 py-2.5 backdrop-blur-sm dark:border-border-subtle-dark dark:bg-card-dark/60">
                <span className="text-xs text-muted dark:text-muted-dark">Selected:</span>
                <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-paper dark:bg-ink-dark dark:text-paper-dark">
                  {selectedIds.size} / {companies.length || 30}
                </span>
              </div>

              <button
                onClick={handleScan}
                disabled={scanning || selectedIds.size === 0}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-2.5 text-xs font-semibold text-paper shadow-sm transition-colors enabled:hover:bg-ink/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:bg-line disabled:text-muted sm:text-sm dark:bg-ink-dark dark:text-paper-dark dark:enabled:hover:bg-ink-dark/85 dark:focus-visible:outline-ink-dark dark:disabled:bg-line-dark dark:disabled:text-muted-dark"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Scanning {selectedIds.size} Portals...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Scan {selectedIds.size} Selected {selectedIds.size === 1 ? "Company" : "Companies"}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Decorative background glow */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
        </div>

        {/* ─── Search Parameters & Presets Bar ──────────────────────────────────── */}
        <div className="rounded-2xl border border-border-subtle bg-card p-5 shadow-sm dark:border-border-subtle-dark dark:bg-card-dark">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted dark:text-muted-dark">
                  Target Role Keyword
                </label>
                <div className="relative mt-1.5">
                  <Briefcase className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted dark:text-muted-dark" />
                  <input
                    type="text"
                    value={roleKeyword}
                    onChange={(e) => setRoleKeyword(e.target.value)}
                    placeholder="e.g. Software Engineer, Data Scientist"
                    className="w-full rounded-xl border border-border-subtle bg-card-subtle py-2.5 pl-10 pr-3 text-xs sm:text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent focus:bg-card dark:border-border-subtle-dark dark:bg-card-subtle-dark dark:text-ink-dark dark:focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted dark:text-muted-dark">
                  Location Filter
                </label>
                <div className="relative mt-1.5">
                  <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted dark:text-muted-dark" />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. India, Remote, Bangalore, US"
                    className="w-full rounded-xl border border-border-subtle bg-card-subtle py-2.5 pl-10 pr-3 text-xs sm:text-sm text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-accent focus:bg-card dark:border-border-subtle-dark dark:bg-card-subtle-dark dark:text-ink-dark dark:focus:border-accent"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start gap-2 border-t border-border-subtle pt-3 md:border-t-0 md:pt-0">
              <span className="text-xs font-medium text-muted dark:text-muted-dark">Quick Presets:</span>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => selectPreset(p.ids)}
                    className="rounded-lg border border-border-subtle bg-card-subtle px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent dark:border-border-subtle-dark dark:bg-card-subtle-dark dark:text-ink-dark"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ─── Scan Feedback / Notification ────────────────────────────────────── */}
        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger dark:border-danger/40 dark:bg-danger/15">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1">
              <p className="font-semibold">Notice</p>
              <p className="mt-0.5 text-xs opacity-90">{error}</p>
            </div>
          </div>
        )}

        {scanResult && (
          <div className="rounded-3xl border border-success/30 bg-success/10 p-6 shadow-md dark:border-success/30 dark:bg-success/15">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-success text-white shadow-sm">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-ink dark:text-ink-dark">
                    Portal Scan Completed Successfully!
                  </h3>
                  <p className="mt-0.5 text-sm text-muted dark:text-muted-dark">
                    {scanResult.message}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-md bg-white/80 px-2 py-0.5 font-semibold text-ink dark:bg-black/30 dark:text-white">
                      {scanResult.jobs_found} positions discovered
                    </span>
                    <span className="rounded-md bg-success/20 px-2 py-0.5 font-semibold text-success dark:text-emerald-400">
                      +{scanResult.new_jobs_stored} new additions indexed
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href="/dashboard/tailored"
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-accent/90"
              >
                <span>View Match Scores & Tailor Resumes</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Quick preview of discovered jobs */}
            {scanResult.jobs && scanResult.jobs.length > 0 && (
              <div className="mt-6 border-t border-success/20 pt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted dark:text-muted-dark">
                  Recent Discovered Positions ({scanResult.jobs.length})
                </h4>
                {bookmarks.error && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{bookmarks.error}</p>}
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {scanResult.jobs.slice(0, 6).map((job, idx) => (
                    <div
                      key={job.job_id || idx}
                      className="flex flex-col justify-between rounded-xl border border-border-subtle bg-card p-3.5 shadow-sm transition-all hover:border-accent/40 dark:border-border-subtle-dark dark:bg-card-dark"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-accent">{job.company}</span>
                          {job.location && (
                            <span className="truncate text-[11px] text-muted dark:text-muted-dark">
                              {job.location}
                            </span>
                          )}
                        </div>
                        <h5 className="mt-1 line-clamp-2 text-xs font-bold text-ink dark:text-ink-dark">
                          {job.title}
                        </h5>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-border-subtle/50 pt-2 dark:border-border-subtle-dark/50">
                        <span className="text-[11px] font-semibold text-success">
                          New Opportunity
                        </span>
                        <div className="flex items-center gap-2">
                          {job.apply_url && (
                            <a
                              href={job.apply_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                            >
                              Apply ↗
                            </a>
                          )}
                          <JobBookmark job={job} bookmarks={bookmarks} portal />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── Category Filter Tabs & Search Bar ─────────────────────────────────── */}
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Category Tabs */}
            <div className="flex flex-wrap gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => {
                const count =
                  cat === "All"
                    ? companies.length
                    : companies.filter((c) => c.category === cat).length;
                const isActive = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                      isActive
                        ? "bg-accent text-white shadow-sm"
                        : "border border-border-subtle bg-card text-muted hover:border-accent/40 hover:text-ink dark:border-border-subtle-dark dark:bg-card-dark dark:text-muted-dark dark:hover:text-ink-dark"
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-card-subtle text-muted dark:bg-card-subtle-dark dark:text-muted-dark"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input & Select All Actions */}
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted dark:text-muted-dark" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search companies..."
                  className="w-48 rounded-xl border border-border-subtle bg-card py-1.5 pl-8 pr-3 text-xs text-ink outline-none transition-colors focus:border-accent dark:border-border-subtle-dark dark:bg-card-dark dark:text-ink-dark"
                />
              </div>

              <button
                onClick={selectAllFiltered}
                className="rounded-xl border border-border-subtle bg-card px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent dark:border-border-subtle-dark dark:bg-card-dark dark:text-ink-dark"
              >
                Select All
              </button>
              <button
                onClick={deselectAllFiltered}
                className="rounded-xl border border-border-subtle bg-card px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent dark:border-border-subtle-dark dark:bg-card-dark dark:text-ink-dark"
              >
                Deselect All
              </button>
            </div>
          </div>
        </div>

        {/* ─── Company Portals Grid ──────────────────────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(9)].map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-border-subtle bg-card-subtle dark:border-border-subtle-dark dark:bg-card-subtle-dark"
              />
            ))}
          </div>
        ) : filteredCompanies.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-subtle p-12 text-center dark:border-border-subtle-dark">
            <Building2 className="mx-auto h-8 w-8 text-muted dark:text-muted-dark" />
            <h3 className="mt-3 text-sm font-semibold text-ink dark:text-ink-dark">
              No company portals match your filters
            </h3>
            <p className="mt-1 text-xs text-muted dark:text-muted-dark">
              Try resetting your search query or selecting a different industry category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCompanies.map((comp) => {
              const isSelected = selectedIds.has(comp.id);

              return (
                <div
                  key={comp.id}
                  onClick={() => toggleCompany(comp.id)}
                  className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-5 transition-all ${
                    isSelected
                      ? "border-accent bg-accent/[0.03] shadow-md ring-1 ring-accent/40 dark:border-accent dark:bg-accent/[0.05]"
                      : "border-border-subtle bg-card hover:border-accent/40 hover:shadow-sm dark:border-border-subtle-dark dark:bg-card-dark"
                  }`}
                >
                  <div>
                    {/* Top Bar: Logo, Name & Checkbox */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Company Logo Component */}
                        <CompanyLogo id={comp.id} name={comp.name} size={44} />

                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-base font-bold text-ink transition-colors group-hover:text-accent dark:text-ink-dark">
                            {comp.name}
                          </h3>
                          <span className="inline-block truncate rounded-md bg-card-subtle px-2 py-0.5 text-[10px] font-semibold text-muted dark:bg-card-subtle-dark dark:text-muted-dark">
                            {comp.category}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all ${
                          isSelected
                            ? "border-accent bg-accent text-white"
                            : "border-border-subtle bg-card-subtle text-transparent group-hover:border-accent/50 dark:border-border-subtle-dark dark:bg-card-subtle-dark"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </div>
                    </div>

                    {/* Description */}
                    <p className="mt-3.5 text-xs leading-relaxed text-muted dark:text-muted-dark line-clamp-2">
                      {comp.description}
                    </p>
                  </div>

                  {/* Bottom Bar: Live Job Count & External Career Portal Link */}
                  <div className="mt-4 flex items-center justify-between border-t border-border-subtle/60 pt-3 dark:border-border-subtle-dark/60">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted dark:text-muted-dark">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <span className="truncate">
                        {comp.job_count && comp.job_count > 0
                          ? `${comp.job_count} active indexed`
                          : "Ready to scan"}
                      </span>
                    </div>

                    <a
                      href={comp.careers_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-accent hover:bg-accent/10"
                      title={`Visit official ${comp.name} careers portal`}
                    >
                      <span>Careers Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
