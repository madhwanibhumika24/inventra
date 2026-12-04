from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.transaction import InventoryTransaction
from app.schemas.inventory import StockTransactionCreate


def process_stock_transaction(
    transaction_data: StockTransactionCreate,
    user_id: int,
    db: Session
):
    try:
        product = (
            db.query(Product)
            .filter(Product.id == transaction_data.product_id)
            .with_for_update()
            .first()
        )

        if not product:
            raise HTTPException(
                status_code=404,
                detail="Product not found"
            )

        quantity = transaction_data.quantity

        if transaction_data.transaction_type == "IN":
            product.quantity += quantity

        elif transaction_data.transaction_type == "OUT":
            if product.quantity < quantity:
                raise HTTPException(
                    status_code=400,
                    detail="Insufficient stock available"
                )

            product.quantity -= quantity

        new_transaction = InventoryTransaction(
            product_id=product.id,
            user_id=user_id,
            transaction_type=transaction_data.transaction_type,
            quantity=quantity
        )

        db.add(new_transaction)
        db.commit()
        db.refresh(new_transaction)

        return new_transaction

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise