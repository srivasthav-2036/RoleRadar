from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from backend.auth.dependencies import get_current_user
from backend.notifications import saved_jobs

router = APIRouter()


class ReminderSettings(BaseModel):
    enabled: bool
    frequency: saved_jobs.Frequency


class PortalListing(BaseModel):
    company: str
    title: str


@router.get("")
def list_saved_jobs(user_id: str = Depends(get_current_user)):
    return {"jobs": saved_jobs.list_jobs(user_id)}


@router.get("/reminders", response_model=ReminderSettings)
def get_reminders(user_id: str = Depends(get_current_user)):
    return saved_jobs.get_settings(user_id)


@router.put("/reminders", response_model=ReminderSettings)
def update_reminders(settings: ReminderSettings, user_id: str = Depends(get_current_user)):
    return saved_jobs.set_settings(user_id, settings.enabled, settings.frequency)


@router.put("/jobs/{job_id:path}", status_code=204)
def save_job(job_id: str, user_id: str = Depends(get_current_user)):
    if not saved_jobs.save_job(user_id, job_id):
        raise HTTPException(status_code=404, detail="Recommendation not found.")


@router.delete("/jobs/{job_id:path}", status_code=204)
def remove_job(job_id: str, user_id: str = Depends(get_current_user)):
    saved_jobs.remove_job(user_id, job_id)


@router.put("/portal-jobs/{job_id:path}", status_code=204)
def save_portal_job(
    job_id: str, listing: PortalListing, user_id: str = Depends(get_current_user)
):
    if not saved_jobs.save_job(user_id, job_id, portal_listing=(listing.company, listing.title)):
        raise HTTPException(status_code=404, detail="Company job listing not found.")
