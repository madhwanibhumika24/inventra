from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.database import get_db

from app.routes.products import router as product_router
from app.routes.categories import router as category_router
from app.routes.suppliers import router as supplier_router
from app.routes.inventory import router as inventory_router
from app.routes.auth import router as auth_router


app = FastAPI(
    title="Inventra API",
    description="Inventory Management Backend System",
    version="1.0.0"
)


# Register all routers
app.include_router(auth_router)
app.include_router(product_router)
app.include_router(category_router)
app.include_router(supplier_router)
app.include_router(inventory_router)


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