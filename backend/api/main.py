"""
main.py

FastAPI entry point. Run from the project root for local development:
    python -m uvicorn backend.api.main:app --reload --reload-dir backend
"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import logging

from backend.api.routers import auth, resumes, recommendations, tailoring, dashboard, portals, saved_jobs

app = FastAPI(title="RoleRadar API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten this to your actual frontend domain before going live
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logging.getLogger("uvicorn.error").error(f"Unhandled error: {exc}", exc_info=True)
    origin = request.headers.get("origin", "*")
    headers = {
        "Access-Control-Allow-Origin": origin if origin else "*",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "*",
        "Access-Control-Allow-Headers": "*",
    }
    return JSONResponse(
        status_code=500,
        content={"detail": f"Database / Server error: {str(exc)}"},
        headers=headers,
    )

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(resumes.router, prefix="/api/resumes", tags=["resumes"])
app.include_router(recommendations.router, prefix="/api/recommendations", tags=["recommendations"])
app.include_router(tailoring.router, prefix="/api/tailoring", tags=["tailoring"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])
app.include_router(portals.router, prefix="/api/portals", tags=["portals"])
app.include_router(saved_jobs.router, prefix="/api/saved-jobs", tags=["saved jobs"])


@app.get("/")
def health_check():
    return {"status": "ok"}
