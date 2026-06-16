from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path

from .config import settings
from .api.routes import router
from .database import SessionLocal
from .services.bootstrap import init_database, seed_categories, seed_demo_data

app = FastAPI(title="DAOOS FinScan API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)

frontend_dist = Path("/app/frontend_dist")
frontend_assets = frontend_dist / "assets"
if frontend_assets.exists():
    app.mount("/assets", StaticFiles(directory=str(frontend_assets)), name="frontend-assets")


@app.on_event("startup")
def startup() -> None:
    init_database()
    db = SessionLocal()
    try:
        seed_categories(db)
        seed_demo_data(db)
    finally:
        db.close()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "app": settings.app_name}


@app.get("/{full_path:path}")
def spa(full_path: str):
    index_file = frontend_dist / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return {
        "status": "frontend_missing",
        "detail": "Build frontend/dist and mount it into backend runtime.",
        "path": full_path,
    }
