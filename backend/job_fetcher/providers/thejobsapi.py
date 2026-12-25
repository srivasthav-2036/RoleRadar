"""Try RoleRadar's provider format on the daily US sample, without storing jobs."""

import argparse
import json
from datetime import datetime, timezone

import requests


# Unified schema every provider should return. Keep this comment block
# identical across providers so it's easy to eyeball consistency.
#
# {
#     "id": str,                # f"{source}_<native id>" - globally unique
#     "title": str,
#     "company": str | None,
#     "location": str | None,
#     "description": str | None,   # cleaned plain text
#     "salary_min": float | None,
#     "salary_max": float | None,
#     "salary_currency": str | None,
#     "job_type": str | None,      # e.g. "full_time permanent" - free text, provider-normalized
#     "posted_at": str | None,     # ddmmyyyy
#     "apply_url": str | None,
#     "source": str,               # provider name, e.g. "Adzuna"
# }


def _posted_date(value):
    if not value:
        return None
    timestamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if timestamp.tzinfo:
        timestamp = timestamp.astimezone(timezone.utc)
    return timestamp.strftime("%d%m%Y")


def _normalize_job(job):
    salary = job.get("salary") or {}
    # RoleRadar has no field for pay period. Never present hourly or weekly pay as annual.
    if salary.get("period") != "YEAR":
        salary = {}
    locations = [loc["label"] for loc in job.get("locations") or [] if loc.get("label")]
    return {
        "id": f"thejobsapi_{job['id']}",
        "title": job["title"],
        "company": job["organization"],
        "location": "; ".join(locations) or job.get("country"),
        "description": job.get("description_text"),
        "salary_min": salary.get("min") or None,
        "salary_max": salary.get("max"),
        "salary_currency": salary.get("currency"),
        "job_type": ", ".join(job.get("employment_types") or []) or None,
        "posted_at": _posted_date(job.get("posted_at")),
        "apply_url": job.get("apply_url") or job.get("url"),
        "source": "The Jobs API",
    }


def fetch_sample(query=None, limit=5, cursor=None):
    """Return one page with the server's sample size, match count and next cursor."""
    params = {"limit": limit}
    if query:
        params["title"] = query
    if cursor:
        params["cursor"] = cursor
    response = requests.get("https://api.thejobsapi.com/v1/demo/jobs", params=params, timeout=20)
    response.raise_for_status()
    page = response.json()
    return {
        "sample": page["sample"],
        "next_cursor": page.get("next_cursor"),
        "jobs": [_normalize_job(job) for job in page["jobs"]],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--title")
    parser.add_argument("--limit", type=int, default=5)
    parser.add_argument("--cursor")
    args = parser.parse_args()
    if not 1 <= args.limit <= 100:
        parser.error("--limit must be between 1 and 100")
    try:
        print(json.dumps(fetch_sample(args.title, args.limit, args.cursor), indent=2))
    except (requests.RequestException, ValueError, KeyError, TypeError) as exc:
        parser.exit(1, f"Sample request failed: {exc}\n")
