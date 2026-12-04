from pydantic import BaseModel, Field, ConfigDict
from typing import Literal
from datetime import datetime


class StockTransactionCreate(BaseModel):
    product_id: int = Field(..., gt=0)
    user_id: int = Field(..., gt=0)
    transaction_type: Literal["IN", "OUT"]
    quantity: int = Field(..., gt=0)


class StockTransactionResponse(BaseModel):
    id: int
    product_id: int
    user_id: int
    transaction_type: str
    quantity: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)