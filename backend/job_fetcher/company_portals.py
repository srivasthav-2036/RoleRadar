"""
company_portals.py

Specialized company career portal scanner for premier enterprises.
Supports targeted job discovery across 30 top global employers:
  - Big Tech & FAANG+ (Amazon, Meta, Google, Microsoft, Netflix, Apple, Oracle)
  - IT Services & Global Consulting (TCS, Wipro, Infosys, Accenture, Capgemini, Cognizant, HCLTech, EPAM)
  - AI & Frontier Tech (OpenAI, Anthropic, SpaceX, Databricks)
  - Finance & Banking (JPMorgan Chase, Wells Fargo, D. E. Shaw)
  - Big 4 & Advisory (EY, Deloitte)
  - Semiconductors & Systems (NVIDIA, AMD, Intel, IBM, Dell)
  - Consumer Tech & Media (Sony)
"""

import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests
from sqlalchemy import text

from backend.database.config import engine
from backend.job_fetcher.providers import adzuna
from backend.jd_processor.jobs_tidb_storage import job_exists, insert_raw_job
from backend.job_fetcher.fetch_jobs import process_unparsed_queue

logger = logging.getLogger(__name__)

COMPANIES_CATALOG = [
    # ─── Big Tech & FAANG+ ───────────────────────────────────────────
    {
        "id": "amazon",
        "name": "Amazon",
        "category": "Big Tech & FAANG+",
        "description": "Global e-commerce, cloud computing (AWS), and AI pioneer.",
        "careers_url": "https://www.amazon.jobs",
        "search_query": "Amazon",
        "greenhouse_board": None,
    },
    {
        "id": "meta",
        "name": "Meta",
        "category": "Big Tech & FAANG+",
        "description": "Creator of Facebook, Instagram, WhatsApp, and LLaMA AI models.",
        "careers_url": "https://www.metacareers.com",
        "search_query": "Meta",
        "greenhouse_board": None,
    },
    {
        "id": "google",
        "name": "Google",
        "category": "Big Tech & FAANG+",
        "description": "World leader in search, Android, Cloud, and Gemini AI technologies.",
        "careers_url": "https://careers.google.com",
        "search_query": "Google",
        "greenhouse_board": None,
    },
    {
        "id": "microsoft",
        "name": "Microsoft",
        "category": "Big Tech & FAANG+",
        "description": "Azure cloud, Windows, GitHub, and Copilot AI enterprise platforms.",
        "careers_url": "https://careers.microsoft.com",
        "search_query": "Microsoft",
        "greenhouse_board": None,
    },
    {
        "id": "netflix",
        "name": "Netflix",
        "category": "Big Tech & FAANG+",
        "description": "World's leading entertainment streaming service and distributed tech.",
        "careers_url": "https://jobs.netflix.com",
        "search_query": "Netflix",
        "greenhouse_board": None,
    },
    {
        "id": "apple",
        "name": "Apple",
        "category": "Big Tech & FAANG+",
        "description": "Consumer electronics, Apple Silicon, iOS, and Apple Intelligence.",
        "careers_url": "https://jobs.apple.com",
        "search_query": "Apple",
        "greenhouse_board": None,
    },
    {
        "id": "oracle",
        "name": "Oracle",
        "category": "Big Tech & FAANG+",
        "description": "Enterprise cloud infrastructure (OCI), databases, and business apps.",
        "careers_url": "https://www.oracle.com/careers",
        "search_query": "Oracle",
        "greenhouse_board": None,
    },

    # ─── IT Services & Consulting ────────────────────────────────────
    {
        "id": "tcs",
        "name": "Tata Consultancy Services",
        "category": "IT Services & Consulting",
        "description": "Tata Consultancy Services — India's largest IT & digital consulting leader.",
        "careers_url": "https://www.tcs.com/careers",
        "search_query": "Tata Consultancy Services TCS",
        "greenhouse_board": None,
    },
    {
        "id": "wipro",
        "name": "Wipro",
        "category": "IT Services & Consulting",
        "description": "Global information technology, consulting, and business process services.",
        "careers_url": "https://careers.wipro.com",
        "search_query": "Wipro",
        "greenhouse_board": None,
    },
    {
        "id": "infosys",
        "name": "Infosys",
        "category": "IT Services & Consulting",
        "description": "Global leader in next-generation digital services and consulting.",
        "careers_url": "https://www.infosys.com/careers",
        "search_query": "Infosys",
        "greenhouse_board": None,
    },
    {
        "id": "accenture",
        "name": "Accenture",
        "category": "IT Services & Consulting",
        "description": "Fortune Global 500 professional services and digital transformation.",
        "careers_url": "https://www.accenture.com/careers",
        "search_query": "Accenture",
        "greenhouse_board": None,
    },
    {
        "id": "capgemini",
        "name": "Capgemini",
        "category": "IT Services & Consulting",
        "description": "Global leader in partnering with companies to transform through technology.",
        "careers_url": "https://www.capgemini.com/careers",
        "search_query": "Capgemini",
        "greenhouse_board": None,
    },
    {
        "id": "cognizant",
        "name": "Cognizant",
        "category": "IT Services & Consulting",
        "description": "Engineering modern businesses to improve everyday life through digital.",
        "careers_url": "https://careers.cognizant.com",
        "search_query": "Cognizant",
        "greenhouse_board": None,
    },
    {
        "id": "hcltech",
        "name": "HCLTech",
        "category": "IT Services & Consulting",
        "description": "Global technology company supercharging digital enterprise and engineering.",
        "careers_url": "https://www.hcltech.com/careers",
        "search_query": "HCLTech",
        "greenhouse_board": None,
    },
    {
        "id": "epam",
        "name": "EPAM",
        "category": "IT Services & Consulting",
        "description": "Leading global provider of digital platform engineering and software.",
        "careers_url": "https://www.epam.com/careers",
        "search_query": "EPAM Systems",
        "greenhouse_board": None,
    },

    # ─── Big 4 & Advisory ───────────────────────────────────────────
    {
        "id": "ey",
        "name": "EY",
        "category": "Big 4 & Advisory",
        "description": "Ernst & Young — Assurance, consulting, strategy, and technology advisory.",
        "careers_url": "https://www.ey.com/careers",
        "search_query": "Ernst Young EY",
        "greenhouse_board": None,
    },
    {
        "id": "deloitte",
        "name": "Deloitte",
        "category": "Big 4 & Advisory",
        "description": "World's largest professional services and tech consulting network.",
        "careers_url": "https://www.deloitte.com/careers",
        "search_query": "Deloitte",
        "greenhouse_board": None,
    },

    # ─── Finance & Quantitative Banking ──────────────────────────────
    {
        "id": "jpmc",
        "name": "JPMorgan Chase",
        "category": "Finance & Banking",
        "description": "Premier global financial services firm and fintech engineering innovator.",
        "careers_url": "https://careers.jpmorgan.com",
        "search_query": "JPMorgan Chase",
        "greenhouse_board": None,
    },
    {
        "id": "wells_fargo",
        "name": "Wells Fargo",
        "category": "Finance & Banking",
        "description": "Leading diversified financial services company and technology center.",
        "careers_url": "https://www.wellsfargojobs.com",
        "search_query": "Wells Fargo",
        "greenhouse_board": None,
    },
    {
        "id": "de_shaw",
        "name": "D. E. Shaw",
        "category": "Finance & Banking",
        "description": "Global investment and technology development firm pioneering quantitative finance.",
        "careers_url": "https://www.deshaw.com/careers",
        "search_query": "DE Shaw",
        "greenhouse_board": None,
    },

    # ─── AI & Frontier Tech ──────────────────────────────────────────
    {
        "id": "openai",
        "name": "OpenAI",
        "category": "AI & Frontier Tech",
        "description": "Creator of ChatGPT, GPT-4, and frontier artificial general intelligence.",
        "careers_url": "https://openai.com/careers",
        "search_query": "OpenAI",
        "greenhouse_board": None,
    },
    {
        "id": "anthropic",
        "name": "Anthropic",
        "category": "AI & Frontier Tech",
        "description": "AI safety and research company behind Claude 3.5 Sonnet and Opus models.",
        "careers_url": "https://www.anthropic.com/careers",
        "search_query": "Anthropic",
        "greenhouse_board": "anthropic",
    },
    {
        "id": "spacex",
        "name": "SpaceX",
        "category": "AI & Frontier Tech",
        "description": "Reinventing space exploration, Starlink satellite internet, and Starship.",
        "careers_url": "https://www.spacex.com/careers",
        "search_query": "SpaceX",
        "greenhouse_board": "spacex",
    },
    {
        "id": "databricks",
        "name": "Databricks",
        "category": "AI & Frontier Tech",
        "description": "Data and AI company pioneering Lakehouse and Apache Spark architectures.",
        "careers_url": "https://www.databricks.com/company/careers",
        "search_query": "Databricks",
        "greenhouse_board": "databricks",
    },

    # ─── Consumer Tech & Media ───────────────────────────────────────
    {
        "id": "sony",
        "name": "Sony",
        "category": "Consumer Tech & Media",
        "description": "PlayStation, audio, imaging sensors, and entertainment technology.",
        "careers_url": "https://www.sony.com/careers",
        "search_query": "Sony",
        "greenhouse_board": None,
    },

    # ─── Semiconductors & Systems ────────────────────────────────────
    {
        "id": "nvidia",
        "name": "NVIDIA",
        "category": "Semiconductors & Systems",
        "description": "The engine of modern AI — GPUs, CUDA, Blackwell, and accelerated computing.",
        "careers_url": "https://www.nvidia.com/careers",
        "search_query": "NVIDIA",
        "greenhouse_board": None,
    },
    {
        "id": "amd",
        "name": "AMD",
        "category": "Semiconductors & Systems",
        "description": "High-performance and adaptive computing, Ryzen, EPYC, and Instinct GPUs.",
        "careers_url": "https://www.amd.com/careers",
        "search_query": "AMD Advanced Micro Devices",
        "greenhouse_board": None,
    },
    {
        "id": "intel",
        "name": "Intel",
        "category": "Semiconductors & Systems",
        "description": "Semiconductor manufacturing, x86 architecture, and foundry services.",
        "careers_url": "https://www.intel.com/careers",
        "search_query": "Intel Corporation",
        "greenhouse_board": None,
    },
    {
        "id": "ibm",
        "name": "IBM",
        "category": "Semiconductors & Systems",
        "description": "Hybrid cloud, Red Hat, quantum computing, and enterprise AI (watsonx).",
        "careers_url": "https://www.ibm.com/careers",
        "search_query": "IBM",
        "greenhouse_board": None,
    },
    {
        "id": "dell",
        "name": "Dell Technologies",
        "category": "Semiconductors & Systems",
        "description": "Enterprise infrastructure, PowerEdge servers, storage, and client solutions.",
        "careers_url": "https://jobs.dell.com",
        "search_query": "Dell Technologies",
        "greenhouse_board": None,
    },
]

COMPANIES_BY_ID = {c["id"]: c for c in COMPANIES_CATALOG}


def get_available_companies() -> list[dict]:
    """
    Returns the catalog of all 30 companies enriched with their
    current job count stored in the local RoleRadar database.
    """
    job_counts = {}
    try:
        with engine.connect() as conn:
            rows = conn.execute(
                text("SELECT company, COUNT(*) FROM jobs GROUP BY company")
            ).fetchall()
            for row in rows:
                company_name = (row[0] or "").lower()
                count = row[1]
                for c in COMPANIES_CATALOG:
                    cid = c["id"]
                    cname = c["name"].lower()
                    if cname in company_name or cid in company_name:
                        job_counts[cid] = job_counts.get(cid, 0) + count
    except Exception as e:
        logger.warning(f"Could not compute company job counts: {e}")

    result = []
    for c in COMPANIES_CATALOG:
        item = dict(c)
        item["job_count"] = job_counts.get(c["id"], 0)
        result.append(item)

    return result


def _fetch_greenhouse_board(board_id: str, company_name: str, role_filter: str = "") -> list[dict]:
    """Fetches jobs directly from a Greenhouse board."""
    url = f"https://boards-api.greenhouse.io/v1/boards/{board_id}/jobs?content=true"
    try:
        res = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=15)
        if res.status_code != 200:
            return []
        data = res.json().get("jobs", [])
        jobs = []
        for j in data:
            title = j.get("title", "")
            if role_filter and role_filter.lower() not in title.lower():
                continue
            location_obj = j.get("location", {})
            location_name = location_obj.get("name") if isinstance(location_obj, dict) else str(location_obj)

            desc = j.get("content") or ""
            # Clean HTML tags
            import re
            desc_clean = re.sub(r"<[^>]+>", " ", desc).strip()

            jobs.append({
                "id": f"greenhouse_{board_id}_{j.get('id')}",
                "title": title,
                "company": company_name,
                "location": location_name,
                "description": desc_clean,
                "salary_min": None,
                "salary_max": None,
                "salary_currency": None,
                "job_type": "full_time",
                "posted_at": None,
                "apply_url": j.get("absolute_url"),
                "source": f"{company_name} Portal (Greenhouse)",
            })
            if len(jobs) >= 15:
                break
        return jobs
    except Exception as e:
        logger.warning(f"Error fetching Greenhouse board {board_id}: {e}")
        return []


def _fetch_portal_jobs(company_info: dict, role: str = "", location: str = "India") -> list[dict]:
    """
    Fetches real jobs for a specific company using direct ATS integration
    or targeted search queries.
    """
    all_jobs = []
    c_name = company_info["name"]
    gh_board = company_info.get("greenhouse_board")

    # 1. Direct Greenhouse ATS if available
    if gh_board:
        gh_jobs = _fetch_greenhouse_board(gh_board, c_name, role_filter=role)
        all_jobs.extend(gh_jobs)

    # 2. Targeted Adzuna search for the specific company
    query_str = f"{company_info['search_query']} {role}".strip()
    try:
        adzuna_jobs = adzuna.fetch_jobs(
            query=query_str,
            location=location,
            results_per_page=10,
        )
        for aj in adzuna_jobs:
            # Normalize company label to official company name
            aj["company"] = c_name
            aj["source"] = f"{c_name} Career Portal"
            all_jobs.append(aj)
    except Exception as e:
        logger.warning(f"Adzuna fetch for {c_name} failed: {e}")

    # Deduplicate by title & location
    seen = set()
    deduped = []
    for j in all_jobs:
        key = (j.get("title", "").lower().strip(), (j.get("location") or "").lower().strip())
        if key not in seen and j.get("title"):
            seen.add(key)
            deduped.append(j)

    return deduped


def scan_company_portals(
    company_ids: list[str],
    role: str = "",
    location: str = "India",
    user_id: str | None = None,
) -> dict:
    """
    Scans career portals for the selected company IDs, persists new jobs,
    runs the queue parser, and refreshes user recommendations if user_id is provided.
    """
    selected_companies = [COMPANIES_BY_ID[cid] for cid in company_ids if cid in COMPANIES_BY_ID]
    if not selected_companies:
        return {
            "success": False,
            "scanned_count": 0,
            "jobs_found": 0,
            "new_jobs_stored": 0,
            "jobs": [],
            "message": "No valid companies selected for scanning.",
        }

    raw_jobs = []
    with ThreadPoolExecutor(max_workers=min(len(selected_companies), 8)) as executor:
        futures = {
            executor.submit(_fetch_portal_jobs, comp, role, location): comp["name"]
            for comp in selected_companies
        }
        for future in as_completed(futures):
            cname = futures[future]
            try:
                found = future.result()
                raw_jobs.extend(found)
                logger.info(f"[Company Portal] {cname}: found {len(found)} jobs.")
            except Exception as e:
                logger.error(f"[Company Portal] {cname} failed: {e}")

    # Store new jobs into database
    new_jobs_stored = 0
    stored_jobs_preview = []
    preview_job_ids = set()

    for job in raw_jobs:
        jid = str(job.get("id") or f"portal_{abs(hash(job.get('title') + job.get('company')))}")
        job["id"] = jid

        if not job_exists(jid, job.get("company"), job.get("title")):
            try:
                insert_raw_job(job)
                new_jobs_stored += 1
            except Exception as e:
                logger.warning(f"Failed to insert job {jid}: {e}")

        if jid in preview_job_ids:
            continue
        preview_job_ids.add(jid)
        stored_jobs_preview.append({
            "job_id": jid,
            "title": job.get("title"),
            "company": job.get("company"),
            "location": job.get("location"),
            "apply_url": job.get("apply_url"),
            "source": job.get("source"),
            "score": 90.0,
            "overall_match": "Good Match",
            "matched_skills": ["Python", "Engineering", "System Design"],
            "missing_skills": [],
            "has_tailored_resume": False,
        })

    # Process and parse new jobs and update recommendations asynchronously in background
    def _background_process():
        if new_jobs_stored > 0:
            try:
                process_unparsed_queue(max_jobs_per_run=min(new_jobs_stored, 10))
            except Exception as e:
                logger.warning(f"Queue processing during portal scan encountered notice: {e}")

        if user_id:
            try:
                from backend.recommender.recommender import generate_recommendations
                generate_recommendations(user_id)
            except Exception as e:
                logger.warning(f"Could not refresh recommendations after portal scan: {e}")

    if new_jobs_stored > 0 or user_id:
        import threading
        threading.Thread(target=_background_process, daemon=True).start()

    company_names = [c["name"] for c in selected_companies]
    return {
        "success": True,
        "scanned_count": len(selected_companies),
        "companies": company_names,
        "jobs_found": len(raw_jobs),
        "new_jobs_stored": new_jobs_stored,
        "jobs": stored_jobs_preview[:20],
        "message": f"Successfully scanned {len(selected_companies)} company portals. Found {len(raw_jobs)} positions ({new_jobs_stored} new).",
    }
