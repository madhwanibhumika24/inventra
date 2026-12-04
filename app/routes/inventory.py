from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transaction import InventoryTransaction
from app.schemas.inventory import (
    StockTransactionCreate,
    StockTransactionResponse
)
from app.services.inventory_service import process_stock_transaction

router = APIRouter(
    prefix="/inventory",
    tags=["Inventory"]
)


# Stock IN / Stock OUT
@router.post(
    "/transactions",
    response_model=StockTransactionResponse,
    status_code=201
)
def create_transaction(
    transaction: StockTransactionCreate,
    db: Session = Depends(get_db)
):
    return process_stock_transaction(transaction, db)


# Get All Inventory Transactions
@router.get(
    "/transactions",
    response_model=list[StockTransactionResponse]
)
def get_transactions(db: Session = Depends(get_db)):
    return (
        db.query(InventoryTransaction)
        .order_by(InventoryTransaction.created_at.desc())
        .all()
    )


# Get Transactions for a Specific Product
@router.get(
    "/products/{product_id}/transactions",
    response_model=list[StockTransactionResponse]
)
def get_product_transactions(
    product_id: int,
    db: Session = Depends(get_db)
):
    return (
        db.query(InventoryTransaction)
        .filter(InventoryTransaction.product_id == product_id)
        .order_by(InventoryTransaction.created_at.desc())
        .all()
    )