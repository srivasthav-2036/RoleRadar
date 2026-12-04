from sqlalchemy import text
import json
import re
from backend.database.config import engine
from backend.users.users_storage import get_user_preferences


def get_recommended_job_ids(user_id: str) -> set[str]:
    """
    Returns all job_ids that have already been recommended
    to the user.
    """

    sql = text("""
        SELECT job_id
        FROM recommendations
        WHERE user_id = :user_id
    """)

    with engine.connect() as conn:
        rows = conn.execute(
            sql,
            {"user_id": user_id},
        ).fetchall()

    return {row[0] for row in rows}

# def get_stored_recommendations(user_id: str) -> list:
#     """
#     Returns this user's already-computed recommendations WITHOUT
#     triggering a new Gemini run.
#     """
#     query = text("""
#         SELECT
#             r.job_id,
#             r.score,
#             r.match_details,
#             r.tailored_resume IS NOT NULL AS has_tailored_resume,
#             j.title,
#             j.company,
#             j.job_text
#         FROM recommendations r
#         JOIN jobs j ON j.job_id = r.job_id
#         WHERE r.user_id = :user_id
#         ORDER BY r.score DESC
#     """)

#     with engine.connect() as conn:
#         rows = conn.execute(query, {"user_id": user_id}).fetchall()

#     results = []
#     for row in rows:
#         match_details = row.match_details
#         if isinstance(match_details, (str, bytes)):
#             match_details = json.loads(match_details)

#         job_text = row.job_text
#         if isinstance(job_text, (str, bytes)):
#             job_text = json.loads(job_text)
#         job_text = job_text or {}

#         results.append({
#             "job_id": row.job_id,
#             "title": row.title,
#             "company": row.company,
#             "apply_url": job_text.get("apply_url"),
#             "score": row.score,
#             "overall_match": (match_details or {}).get("overall_match"),
#             "recommendation": (match_details or {}).get("recommendation"),
#             "has_tailored_resume": bool(row.has_tailored_resume),
#         })

#     return results
"""
REPLACE your existing get_stored_recommendations() in
recommender/recommendation_storage.py with this version - it now
also returns location, salary, experience, employment_type, and a
trimmed matched/missing skills list for the job card, without
pulling in the full match breakdown (that's what
get_recommendation_detail below is for - keeps the list endpoint
lean, per the "don't duplicate everything on the card" requirement).
"""



def _safe_string(val) -> str | None:
    if val is None:
        return None
    if isinstance(val, dict):
        keys = [str(k) for k, v in val.items() if v not in (False, None, "")]
        if not keys:
            keys = [str(k) for k in val.keys()]
        return ", ".join(keys)
    if isinstance(val, list):
        return ", ".join(str(x) for x in val)
    return str(val)


def parse_job_experience(job_text: dict, title: str = "") -> dict:
    """
    Extracts min_years, max_years, and standardizes level (fresher, junior, mid, senior, lead).
    """
    raw_exp = str(job_text.get("experience_required") or "").strip()
    desc = str(job_text.get("description") or "")[:2500]
    raw_level = str(job_text.get("job_level") or "").strip().lower()
    t_low = title.lower()

    min_years: float | None = None
    max_years: float | None = None

    # Check for direct fresher/intern/graduate signals
    is_fresher_signal = (
        any(k in t_low for k in ["fresher", "intern", "trainee", "graduate engineer", "entry level"])
        or any(k in raw_level for k in ["fresher", "intern", "trainee", "entry"])
        or any(k in raw_exp.lower() for k in ["fresher", "0 years", "0-1", "0 - 1", "no experience"])
    )

    if is_fresher_signal:
        min_years = 0.0
        max_years = 1.0
    else:
        text_to_search = f"{raw_exp} {desc}" if raw_exp else desc
        m_range = re.search(r'(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)', text_to_search, re.IGNORECASE)
        if m_range:
            min_years = float(m_range.group(1))
            max_years = float(m_range.group(2))
        else:
            m_plus = re.search(r'(\d+(?:\.\d+)?)\s*\+\s*(?:years?|yrs?)', text_to_search, re.IGNORECASE)
            if m_plus:
                min_years = float(m_plus.group(1))
                max_years = None
            else:
                m_single = re.search(r'(\d+(?:\.\d+)?)\s*(?:years?|yrs?)(?:\s+(?:of\s+)?experience)?', text_to_search, re.IGNORECASE)
                if m_single:
                    val = float(m_single.group(1))
                    if val <= 30:
                        min_years = val

    # Infer standard level
    level = "mid"
    if is_fresher_signal or (min_years == 0.0 and (max_years is not None and max_years <= 1.5)):
        level = "fresher"
    elif any(k in t_low or k in raw_level for k in ["lead", "principal", "staff", "architect", "director", "head", "vp"]) or (min_years is not None and min_years >= 8):
        level = "lead"
    elif any(k in t_low or k in raw_level for k in ["senior", "sr."]) or (min_years is not None and min_years >= 5):
        level = "senior"
    elif any(k in t_low or k in raw_level for k in ["junior", "jr.", "associate"]) or (min_years is not None and min_years <= 2):
        level = "junior"
    else:
        level = "mid"

    display_level = job_text.get("job_level") or level.capitalize()
    return {
        "job_level": display_level,
        "standard_level": level,
        "experience_years_min": min_years,
        "experience_years_max": max_years,
    }


def get_stored_recommendations(
    user_id: str,
    role: str | None = None,
    level: str | None = None,
    min_exp: float | None = None,
    max_exp: float | None = None,
    apply_saved_preferences: bool = False,
) -> list:
    """
    Returns this user's already-computed recommendations for the job
    card list view. Supports optional filtering by target role, experience
    level, and experience in years. If apply_saved_preferences is True and
    no explicit filters were provided, user's saved preferences are applied.
    """
    if apply_saved_preferences and not any([role, level, min_exp is not None, max_exp is not None]):
        prefs = get_user_preferences(user_id)
        if prefs:
            role = prefs.get("target_role") or None
            level = prefs.get("experience_level") or None
            min_exp = prefs.get("min_experience_years")
            max_exp = prefs.get("max_experience_years")

    query = text("""
        SELECT
            r.job_id,
            r.score,
            r.match_details,
            r.tailored_resume IS NOT NULL AS has_tailored_resume,
            j.title,
            j.company,
            j.job_text
        FROM recommendations r
        JOIN jobs j ON j.job_id = r.job_id
        WHERE r.user_id = :user_id
        ORDER BY r.score DESC, r.recommendation_id DESC, j.id DESC
    """)

    with engine.connect() as conn:
        rows = conn.execute(query, {"user_id": user_id}).fetchall()

    results = []
    seen_job_ids = set()
    for row in rows:
        if row.job_id in seen_job_ids:
            continue

        match_details = row.match_details
        if isinstance(match_details, (str, bytes)):
            match_details = json.loads(match_details)
        match_details = match_details or {}

        job_text = row.job_text
        if isinstance(job_text, (str, bytes)):
            job_text = json.loads(job_text)
        job_text = job_text or {}

        exp_info = parse_job_experience(job_text, row.title)

        # ─── Filter: Role / Keywords ────────────────────────────
        if role and role.strip():
            role_tokens = [tok.lower() for tok in role.strip().split() if len(tok) >= 2]
            combined_search = (
                f"{row.title} {job_text.get('job_level', '')} "
                f"{_safe_string(job_text.get('keywords'))} "
                f"{_safe_string(job_text.get('required_skills'))} "
                f"{_safe_string(job_text.get('technologies'))} "
                f"{_safe_string(job_text.get('domains'))}"
            ).lower()
            if not any(token in combined_search for token in role_tokens):
                continue

        # ─── Filter: Experience Level ───────────────────────────
        if level and level.strip().lower() != "all":
            req_lvl = level.strip().lower()
            std_lvl = exp_info["standard_level"]
            min_y = exp_info["experience_years_min"]

            if req_lvl == "fresher":
                # Matches explicit fresher or intern or <= 1 year exp
                if not (std_lvl == "fresher" or (min_y is not None and min_y <= 1.0) or std_lvl == "junior"):
                    continue
            elif req_lvl == "junior":
                if not (std_lvl in ["junior", "fresher"] or (min_y is not None and min_y <= 2.0)):
                    continue
            elif req_lvl == "mid":
                if not (std_lvl == "mid" or (min_y is not None and 2.0 <= min_y <= 6.0)):
                    continue
            elif req_lvl == "senior":
                if not (std_lvl in ["senior", "lead"] or (min_y is not None and min_y >= 4.0)):
                    continue
            elif req_lvl == "lead":
                if not (std_lvl == "lead" or (min_y is not None and min_y >= 7.0)):
                    continue

        # ─── Filter: Experience in Years (Min & Max) ────────────
        if min_exp is not None:
            # If job explicitly has a max experience that is strictly less than user's min_exp
            if exp_info["experience_years_max"] is not None and exp_info["experience_years_max"] < min_exp:
                continue

        if max_exp is not None:
            # If job requires a minimum experience strictly greater than user's max_exp
            if exp_info["experience_years_min"] is not None and exp_info["experience_years_min"] > max_exp:
                continue

        seen_job_ids.add(row.job_id)
        results.append({
            "job_id": row.job_id,
            "title": row.title,
            "company": row.company,
            "location": _safe_string(job_text.get("location")),
            "apply_url": job_text.get("apply_url"),
            "salary_min": job_text.get("salary_min"),
            "salary_max": job_text.get("salary_max"),
            "salary_currency": job_text.get("salary_currency"),
            "experience_required": _safe_string(job_text.get("experience_required")),
            "employment_type": _safe_string(job_text.get("employment_type")),
            "job_level": exp_info["job_level"],
            "standard_level": exp_info["standard_level"],
            "experience_years_min": exp_info["experience_years_min"],
            "experience_years_max": exp_info["experience_years_max"],
            "score": row.score,
            "overall_match": match_details.get("overall_match"),
            "matched_skills": (match_details.get("matched_skills") or [])[:5],
            "missing_skills": (match_details.get("missing_skills") or [])[:3],
            "has_tailored_resume": bool(row.has_tailored_resume),
        })

    return results


def get_recommendation_detail(user_id: str, job_id: str):
    """
    Full detail for the job drawer - job info (including description,
    for the left panel) + the COMPLETE match_details breakdown, read
    directly from the backend, not recomputed. Returns None if this
    job was never recommended to this user.
    """
    query = text("""
        SELECT
            r.job_id,
            r.score,
            r.match_details,
            r.tailored_resume IS NOT NULL AS has_tailored_resume,
            j.title,
            j.company,
            j.job_text
        FROM recommendations r
        JOIN jobs j ON j.job_id = r.job_id
        WHERE r.user_id = :user_id AND r.job_id = :job_id
        ORDER BY r.score DESC, r.recommendation_id DESC, j.id DESC
        LIMIT 1
    """)

    with engine.connect() as conn:
        row = conn.execute(query, {"user_id": user_id, "job_id": job_id}).fetchone()

    if row is None:
        return None

    match_details = row.match_details
    if isinstance(match_details, (str, bytes)):
        match_details = json.loads(match_details)
    match_details = match_details or {}

    job_text = row.job_text
    if isinstance(job_text, (str, bytes)):
        job_text = json.loads(job_text)
    job_text = job_text or {}

    exp_info = parse_job_experience(job_text, row.title)

    return {
        "job_id": row.job_id,
        "title": row.title,
        "company": row.company,
        "description": job_text.get("description"),
        "location": _safe_string(job_text.get("location")),
        "apply_url": job_text.get("apply_url"),
        "salary_min": job_text.get("salary_min"),
        "salary_max": job_text.get("salary_max"),
        "salary_currency": job_text.get("salary_currency"),
        "experience_required": _safe_string(job_text.get("experience_required")),
        "education_required": _safe_string(job_text.get("education_required")),
        "employment_type": _safe_string(job_text.get("employment_type")),
        "job_level": exp_info["job_level"],
        "standard_level": exp_info["standard_level"],
        "experience_years_min": exp_info["experience_years_min"],
        "experience_years_max": exp_info["experience_years_max"],
        "score": row.score,
        "has_tailored_resume": bool(row.has_tailored_resume),
        # Full breakdown, read directly - none of this is recomputed
        "overall_match": match_details.get("overall_match"),
        "skill_score": match_details.get("skill_score"),
        "project_score": match_details.get("project_score"),
        "experience_score": match_details.get("experience_score"),
        "education_score": match_details.get("education_score"),
        "certificate_bonus": match_details.get("certificate_bonus"),
        "experience_match": match_details.get("experience_match"),
        "education_match": match_details.get("education_match"),
        "project_match": match_details.get("project_match"),
        "certificate_match": match_details.get("certificate_match"),
        "matched_required_skills": match_details.get("matched_required_skills", []),
        "matched_preferred_skills": match_details.get("matched_preferred_skills", []),
        "matched_skills": match_details.get("matched_skills", []),
        "missing_skills": match_details.get("missing_skills", []),
        "recommendation": match_details.get("recommendation"),
    }


def get_new_matches_today(user_id: str) -> int:
    """Powers the 'New AI matches today' stat card."""
    query = text("""
        SELECT COUNT(*) FROM recommendations
        WHERE user_id = :user_id AND DATE(recommended_at) = CURDATE()
    """)
    with engine.connect() as conn:
        count = conn.execute(query, {"user_id": user_id}).scalar()
    return count or 0


def get_average_match_score(user_id: str):
    """
    Powers the 'Average match score' stat card. Returns None (not 0)
    if the user has no recommendations yet - frontend should show
    "-" for None, not a misleading 0.
    """
    query = text("SELECT AVG(score) FROM recommendations WHERE user_id = :user_id")
    with engine.connect() as conn:
        avg = conn.execute(query, {"user_id": user_id}).scalar()
    return round(avg, 1) if avg is not None else None


def get_skill_frequency(user_id: str) -> list:
    """
    Powers the Skill Galaxy. Aggregates matched_skills across all of
    this user's recommendations - "frequency" = how many of their
    recommended jobs actually matched on that skill.
    """
    query = text("""
        SELECT match_details FROM recommendations WHERE user_id = :user_id
    """)
    with engine.connect() as conn:
        rows = conn.execute(query, {"user_id": user_id}).fetchall()

    counts = {}
    for row in rows:
        match_details = row.match_details
        if isinstance(match_details, (str, bytes)):
            match_details = json.loads(match_details)
        match_details = match_details or {}

        for skill in match_details.get("matched_skills", []):
            counts[skill] = counts.get(skill, 0) + 1

    return [
        {"skill": skill, "count": count}
        for skill, count in sorted(counts.items(), key=lambda x: x[1], reverse=True)
    ]

def store_recommendations(
    user_id: str,
    recommendations: list[dict],
):
    """
    Stores newly generated recommendations. score is a real column
    since it's used for sorting/filtering; everything else Gemini +
    scoring.py produced (recommendation text, missing skills, per-
    category verdicts, score breakdown) goes into match_details JSON
    so it's not silently discarded.
    """

    sql = text("""
        INSERT INTO recommendations (
            user_id,
            job_id,
            score,
            match_details
        )
        VALUES (
            :user_id,
            :job_id,
            :score,
            :match_details
        )
    """)

    with engine.begin() as conn:

        for rec in recommendations:

            match = rec["match"]

            match_details = {
                "overall_match": match.get("overall_match"),
                "recommendation": match.get("recommendation"),
                "matched_required_skills": match.get("matched_required_skills", []),
                "matched_preferred_skills": match.get("matched_preferred_skills", []),
                "matched_skills": match.get("matched_skills", []),
                "missing_skills": match.get("missing_skills", []),
                "project_match": match.get("project_match"),
                "experience_match": match.get("experience_match"),
                "education_match": match.get("education_match"),
                "certificate_match": match.get("certificate_match"),
                "skill_score": match.get("skill_score"),
                "project_score": match.get("project_score"),
                "experience_score": match.get("experience_score"),
                "education_score": match.get("education_score"),
                "certificate_bonus": match.get("certificate_bonus"),
            }

            conn.execute(
                sql,
                {
                    "user_id": user_id,
                    "job_id": rec["job"]["job_id"],
                    "score": rec["score"],
                    "match_details": json.dumps(match_details),
                },
            )



def save_tailored_resume(user_id: str, job_id: str, tailored_resume: dict):
    """
    Caches a generated tailored resume onto its recommendation row,
    so get_or_generate_tailored_resume() never has to call Gemini
    again for this user+job combination.
    """
    query = text("""
        UPDATE recommendations
        SET tailored_resume = :tailored_resume
        WHERE user_id = :user_id AND job_id = :job_id
    """)
 
    with engine.begin() as conn:
        conn.execute(
            query,
            {
                "user_id": user_id,
                "job_id": job_id,
                "tailored_resume": json.dumps(tailored_resume),
            },
        )
 
