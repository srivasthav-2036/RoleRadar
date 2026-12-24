"use client";

import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import { savedJobsApi, type SavedJob } from "@/lib/api";
import { cn } from "@/lib/utils";

type Job = Pick<SavedJob, "job_id" | "title" | "company">;

export function useJobBookmarks() {
  const [savedIds, setSavedIds] = useState<Set<string>>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(new Set<string>());

  useEffect(() => {
    let active = true;
    savedJobsApi.list().then(({ jobs }) => {
      if (active) setSavedIds(new Set(jobs.map((job) => job.job_id)));
    }).catch(() => {
      if (active) setError("Could not load bookmarks. Refresh the page to retry.");
    });
    return () => { active = false; };
  }, []);

  async function toggle(job: Job, portal: boolean) {
    const id = job.job_id;
    if (!savedIds || pending.has(id)) return;
    const save = !savedIds.has(id);
    setError("");
    setPending((current) => new Set(current).add(id));
    try {
      if (save && portal) await savedJobsApi.savePortalJob(job);
      else await savedJobsApi.setSaved(id, save);
      setSavedIds((current) => {
        const next = new Set(current);
        if (save) next.add(id);
        else next.delete(id);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update saved jobs.");
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  return { savedIds, pending, error, toggle };
}

export function JobBookmark({
  job,
  bookmarks,
  portal = false,
}: {
  job: Job;
  bookmarks: ReturnType<typeof useJobBookmarks>;
  portal?: boolean;
}) {
  const saved = bookmarks.savedIds?.has(job.job_id);
  return (
    <button
      type="button"
      onClick={() => void bookmarks.toggle(job, portal)}
      disabled={saved === undefined || bookmarks.pending.has(job.job_id)}
      aria-label={`Bookmark ${job.title}`}
      aria-pressed={Boolean(saved)}
      title={saved ? "Remove from Saved Jobs" : "Save job"}
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-50",
        saved
          ? "border-signal/30 bg-signal-soft text-signal dark:bg-signal-soft-dark"
          : "border-line text-muted hover:text-ink dark:border-line-dark dark:text-muted-dark dark:hover:text-ink-dark"
      )}
    >
      <Bookmark className={cn("h-3.5 w-3.5", saved && "fill-current")} />
    </button>
  );
}
