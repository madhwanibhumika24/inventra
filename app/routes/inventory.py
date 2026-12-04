
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.product import Product
from app.models.transaction import InventoryTransaction

from app.schemas.inventory import (
    StockTransactionCreate,
    StockTransactionResponse
)
from app.schemas.product import ProductResponse

from app.services.inventory_service import process_stock_transaction
from app.routes.auth import get_current_user


router = APIRouter(
    prefix="/inventory",
    tags=["Inventory"]
)


# Stock IN / OUT - Admin and Staff
@router.post(
    "/transactions",
    response_model=StockTransactionResponse,
    status_code=201
)
def create_transaction(
    transaction: StockTransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return process_stock_transaction(
        transaction_data=transaction,
        user_id=current_user.id,
        db=db
    )


# Get all inventory transactions
@router.get(
    "/transactions",
    response_model=list[StockTransactionResponse]
)
def get_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return (
        db.query(InventoryTransaction)
        .order_by(InventoryTransaction.created_at.desc())
        .all()
    )


# Get transactions for a specific product
@router.get(
    "/products/{product_id}/transactions",
    response_model=list[StockTransactionResponse]
)
def get_product_transactions(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return (
        db.query(InventoryTransaction)
        .filter(InventoryTransaction.product_id == product_id)
        .order_by(InventoryTransaction.created_at.desc())
        .all()
    )


# Get products with low stock
@router.get(
    "/low-stock",
    response_model=list[ProductResponse]
)
def get_low_stock_products(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return (
        db.query(Product)
        .filter(Product.quantity <= Product.min_stock_level)
        .order_by(Product.quantity.asc())
        .all()
    )
