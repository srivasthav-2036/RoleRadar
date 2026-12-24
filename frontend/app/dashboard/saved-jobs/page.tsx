"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { savedJobsApi, type SavedJob, type SavedJobReminders } from "@/lib/api";

const panel = "rounded-xl2 border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark";
const button = "rounded-lg border border-line px-3 py-2 text-sm hover:border-signal disabled:opacity-50 dark:border-line-dark";

export default function SavedJobsPage() {
  const [jobs, setJobs] = useState<SavedJob[]>();
  const [jobsError, setJobsError] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [settings, setSettings] = useState<SavedJobReminders>();
  const [savedSettings, setSavedSettings] = useState<SavedJobReminders>();
  const [saving, setSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [status, setStatus] = useState("");
  const changed = settings?.enabled !== savedSettings?.enabled ||
    settings?.frequency !== savedSettings?.frequency;

  useEffect(() => {
    let active = true;
    savedJobsApi.list().then(({ jobs }) => {
      if (active) setJobs(jobs);
    }).catch(() => {
      if (active) setJobsError("Could not load saved jobs. Refresh the page to retry.");
    });
    savedJobsApi.reminders().then((data) => {
      if (active) {
        setSettings(data);
        setSavedSettings(data);
      }
    }).catch(() => {
      if (active) setSettingsError("Could not load reminder settings. Refresh the page to retry.");
    });
    return () => { active = false; };
  }, []);

  async function removeJob(jobId: string) {
    setRemoving(jobId);
    setJobsError("");
    try {
      await savedJobsApi.setSaved(jobId, false);
      setJobs((current) => current?.filter((job) => job.job_id !== jobId));
    } catch {
      setJobsError("Could not remove the job. Try again.");
    } finally {
      setRemoving(null);
    }
  }

  async function saveSettings() {
    if (!settings) return;
    setSaving(true);
    setSettingsError("");
    setStatus("");
    try {
      const data = await savedJobsApi.updateReminders(settings);
      setSettings(data);
      setSavedSettings(data);
      setStatus("Reminder settings saved.");
    } catch {
      setSettingsError("Could not save reminder settings. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pb-8 pt-16 sm:px-8 md:pt-8">
      <h1 className="text-3xl font-semibold tracking-tight">Saved Jobs</h1>

      <section className={panel} aria-labelledby="reminder-heading">
        <h2 id="reminder-heading" className="text-lg font-semibold">Email reminders</h2>
        <p className="mt-1 text-sm text-muted dark:text-muted-dark">
          Get a digest of your saved roles at your account email address.
        </p>
        {settings ? (
          <form className="mt-4 flex flex-wrap items-end gap-4" onSubmit={(event) => {
            event.preventDefault();
            void saveSettings();
          }}>
            <label className="flex items-center gap-2 py-2 text-sm">
              <input
                type="checkbox"
                checked={settings.enabled}
                disabled={saving}
                onChange={(event) => {
                  setStatus("");
                  setSettings({ ...settings, enabled: event.target.checked });
                }}
              />
              Enable email reminders
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Frequency
              <select
                className={button + " bg-surface dark:bg-surface-dark"}
                value={settings.frequency}
                disabled={saving}
                onChange={(event) => {
                  setStatus("");
                  setSettings({
                    ...settings,
                    frequency: event.target.value as SavedJobReminders["frequency"],
                  });
                }}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Every two weeks</option>
              </select>
            </label>
            <button type="submit" className={button} disabled={saving || !changed}>
              {saving ? "Saving…" : "Save settings"}
            </button>
          </form>
        ) : !settingsError && <p role="status" className="mt-4 text-sm">Loading reminder settings…</p>}
        {status && <p role="status" className="mt-3 text-sm">{status}</p>}
        {settingsError && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{settingsError}</p>}
      </section>

      <section className="space-y-3" aria-labelledby="saved-roles-heading">
        <h2 id="saved-roles-heading" className="text-lg font-semibold">Saved roles</h2>
        {jobsError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{jobsError}</p>}
        {!jobs && !jobsError && <p role="status">Loading saved jobs…</p>}
        {jobs?.length === 0 && (
          <div className={panel}>
            <p>Bookmark a recommendation to find it here later.</p>
            <Link href="/dashboard" className="mt-2 inline-block text-sm underline">Browse recommendations</Link>
          </div>
        )}
        {jobs?.map((job) => (
          <article key={job.job_id} className={panel + " flex flex-wrap items-center justify-between gap-4"}>
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{job.title}</h3>
              <p className="text-sm text-muted dark:text-muted-dark">{job.company}{job.location && ` · ${job.location}`}</p>
            </div>
            <div className="flex gap-2">
              {job.apply_url && /^https?:\/\//i.test(job.apply_url) && (
                <a className={button} href={job.apply_url} target="_blank" rel="noopener noreferrer">Apply</a>
              )}
              <button
                type="button"
                className={button}
                disabled={removing !== null}
                aria-label={`Remove ${job.title} from Saved Jobs`}
                onClick={() => void removeJob(job.job_id)}
              >
                {removing === job.job_id ? "Removing…" : "Remove"}
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
