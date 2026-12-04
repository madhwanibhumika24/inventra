
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.supplier import Supplier
from app.schemas.supplier import (
    SupplierCreate,
    SupplierUpdate,
    SupplierResponse
)
from app.routes.auth import require_admin, get_current_user


router = APIRouter(
    prefix="/suppliers",
    tags=["Suppliers"]
)


@router.post(
    "/",
    response_model=SupplierResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def create_supplier(
    supplier: SupplierCreate,
    db: Session = Depends(get_db)
):
    if supplier.email:
        existing = db.query(Supplier).filter(
            Supplier.email == supplier.email
        ).first()

        if existing:
            raise HTTPException(
                status_code=400,
                detail="Supplier email already exists"
            )

    new_supplier = Supplier(**supplier.model_dump())
    db.add(new_supplier)
    db.commit()
    db.refresh(new_supplier)

    return new_supplier


@router.get(
    "/",
    response_model=list[SupplierResponse]
)
def get_suppliers(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return db.query(Supplier).all()


@router.get(
    "/{supplier_id}",
    response_model=SupplierResponse
)
def get_supplier(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    supplier = db.query(Supplier).filter(
        Supplier.id == supplier_id
    ).first()

    if not supplier:
        raise HTTPException(
            status_code=404,
            detail="Supplier not found"
        )

    return supplier


@router.put(
    "/{supplier_id}",
    response_model=SupplierResponse,
    dependencies=[Depends(require_admin)]
)
def update_supplier(
    supplier_id: int,
    updated_data: SupplierUpdate,
    db: Session = Depends(get_db)
):
    supplier = db.query(Supplier).filter(
        Supplier.id == supplier_id
    ).first()

    if not supplier:
        raise HTTPException(
            status_code=404,
            detail="Supplier not found"
        )

    update_values = updated_data.model_dump(exclude_unset=True)

    if update_values.get("email"):
        duplicate = db.query(Supplier).filter(
            Supplier.email == update_values["email"],
            Supplier.id != supplier_id
        ).first()

        if duplicate:
            raise HTTPException(
                status_code=400,
                detail="Supplier email already exists"
            )

    for key, value in update_values.items():
        setattr(supplier, key, value)

    db.commit()
    db.refresh(supplier)

    return supplier


@router.delete(
    "/{supplier_id}",
    dependencies=[Depends(require_admin)]
)
def delete_supplier(
    supplier_id: int,
    db: Session = Depends(get_db)
):
    supplier = db.query(Supplier).filter(
        Supplier.id == supplier_id
    ).first()

    if not supplier:
        raise HTTPException(
            status_code=404,
            detail="Supplier not found"
        )

    if supplier.products:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete supplier because products are linked to it"
        )

    db.delete(supplier)
    db.commit()

    return {"message": "Supplier deleted successfully"}
