from fastapi import FastAPI, Depends, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db

from app.routes.products import router as product_router
from app.routes.categories import router as category_router
from app.routes.suppliers import router as supplier_router
from app.routes.inventory import router as inventory_router
from app.routes.auth import router as auth_router
from app.routes.auth import get_current_user
from app.routes.reports import router as reports_router


app = FastAPI(
    title="Inventra API",
    description="Inventory Management Backend System",
    version="1.0.0"
)

app.mount(
    "/static",
    StaticFiles(directory="app/static"),
    name="static"
)

app.include_router(auth_router)

app.include_router(
    product_router,
    dependencies=[Depends(get_current_user)]
)

app.include_router(
    category_router,
    dependencies=[Depends(get_current_user)]
)

app.include_router(
    supplier_router,
    dependencies=[Depends(get_current_user)]
)

app.include_router(inventory_router)
app.include_router(reports_router)


@app.get("/reports-ui", include_in_schema=False)
def reports_dashboard():
    return FileResponse("app/static/reports.html")


@app.get("/")
def root():
    return {
        "message": "Welcome to Inventra API",
        "status": "Running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "Inventra"
    }


@app.get("/health/database")
def database_health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))

        return {
            "status": "connected",
            "database": "MySQL",
            "application": "Inventra"
        }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )
