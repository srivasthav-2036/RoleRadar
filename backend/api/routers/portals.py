"""
portals.py

API routes for scanning specific company career portals.
Allows the user to select from 30 leading tech, IT, AI, finance, and consulting companies,
scan their live career portals, and retrieve personalized opportunities.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from backend.auth.dependencies import get_current_user
from backend.job_fetcher.company_portals import (
    get_available_companies,
    scan_company_portals,
    COMPANIES_BY_ID,
)

router = APIRouter()


class ScanPortalsRequest(BaseModel):
    company_ids: list[str] = Field(..., description="List of company IDs to scan, e.g. ['google', 'amazon', 'nvidia']")
    role_keyword: str = Field("", description="Optional role/title keyword filter, e.g. 'Software Engineer'")
    location: str = Field("India", description="Location filter for the career portals")


@router.get("/companies")
def list_companies():
    """
    Returns the catalog of 30 supported company career portals
    categorized by industry, with direct career portal links and
    current job counts.
    """
    companies = get_available_companies()
    return {
        "count": len(companies),
        "companies": companies,
    }


@router.post("/scan")
def scan_portals(
    payload: ScanPortalsRequest,
    user_id: str = Depends(get_current_user),
):
    """
    Scans selected company career portals for the latest job openings,
    stores newly discovered jobs, processes parsing/embeddings, and updates
    recommendations for the current user.
    """
    if not payload.company_ids:
        raise HTTPException(status_code=400, detail="Please select at least one company portal to scan.")

    result = scan_company_portals(
        company_ids=payload.company_ids,
        role=payload.role_keyword,
        location=payload.location,
        user_id=user_id,
    )

    return result

