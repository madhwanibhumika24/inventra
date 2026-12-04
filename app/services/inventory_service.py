from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.user import User
from app.models.transaction import InventoryTransaction
from app.schemas.inventory import StockTransactionCreate


def process_stock_transaction(
    transaction_data: StockTransactionCreate,
    db: Session
):
    try:
        # Find product and lock its row during the transaction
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

        # Verify user exists
        user = db.query(User).filter(
            User.id == transaction_data.user_id
        ).first()

        if not user:
            raise HTTPException(
                status_code=404,
                detail="User not found"
            )

        quantity = transaction_data.quantity

        # Stock IN
        if transaction_data.transaction_type == "IN":
            product.quantity += quantity

        # Stock OUT
        elif transaction_data.transaction_type == "OUT":
            if product.quantity < quantity:
                raise HTTPException(
                    status_code=400,
                    detail="Insufficient stock available"
                )

            product.quantity -= quantity

        # Record transaction
        new_transaction = InventoryTransaction(
            product_id=transaction_data.product_id,
            user_id=transaction_data.user_id,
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