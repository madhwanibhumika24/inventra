from io import BytesIO
from datetime import datetime

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, case

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
)

from app.database import get_db
from app.models.product import Product
from app.models.transaction import InventoryTransaction
from app.models.user import User
from app.routes.auth import get_current_user


router = APIRouter(prefix="/reports", tags=["Reports"])


def get_report_data(db: Session):
    stats = db.query(
        func.count(Product.id),
        func.coalesce(func.sum(Product.quantity), 0),
        func.coalesce(
            func.sum(Product.price * Product.quantity), 0
        ),
        func.coalesce(
            func.sum(
                case(
                    (Product.quantity <= Product.min_stock_level, 1),
                    else_=0
                )
            ), 0
        )
    ).one()

    stock_in = db.query(
        func.count(InventoryTransaction.id),
        func.coalesce(func.sum(InventoryTransaction.quantity), 0)
    ).filter(
        InventoryTransaction.transaction_type == "IN"
    ).one()

    stock_out = db.query(
        func.count(InventoryTransaction.id),
        func.coalesce(func.sum(InventoryTransaction.quantity), 0)
    ).filter(
        InventoryTransaction.transaction_type == "OUT"
    ).one()

    return {
        "total_products": stats[0],
        "total_stock_units": int(stats[1]),
        "total_inventory_value": round(float(stats[2]), 2),
        "low_stock_products": int(stats[3]),
        "stock_in": {
            "total_operations": stock_in[0],
            "total_units_added": int(stock_in[1])
        },
        "stock_out": {
            "total_operations": stock_out[0],
            "total_units_removed": int(stock_out[1])
        }
    }


@router.get("/dashboard")
def get_inventory_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_report_data(db)


@router.get("/pdf")
def download_inventory_pdf(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    summary = get_report_data(db)

    products = db.query(Product).order_by(Product.name).all()

    transactions = (
        db.query(InventoryTransaction, Product.name, User.name)
        .join(Product, InventoryTransaction.product_id == Product.id)
        .join(User, InventoryTransaction.user_id == User.id)
        .order_by(InventoryTransaction.created_at.desc())
        .limit(500)
        .all()
    )

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        rightMargin=15 * mm,
        leftMargin=15 * mm,
        topMargin=15 * mm,
        bottomMargin=15 * mm
    )

    styles = getSampleStyleSheet()
    story = []

    title_style = ParagraphStyle(
        "InventraTitle",
        parent=styles["Title"],
        textColor=colors.HexColor("#183B56"),
        fontSize=24,
        spaceAfter=6
    )

    subtitle_style = ParagraphStyle(
        "InventraSubtitle",
        parent=styles["Normal"],
        textColor=colors.HexColor("#64748B"),
        fontSize=9
    )

    story.append(Paragraph("INVENTRA", title_style))
    story.append(Paragraph("Inventory Management Report", styles["Heading2"]))
    story.append(Paragraph(
        f"Generated on: {datetime.now().strftime('%d %B %Y, %I:%M %p')}",
        subtitle_style
    ))
    story.append(Spacer(1, 8 * mm))

    story.append(Paragraph("Inventory Overview", styles["Heading2"]))

    summary_data = [
        ["Total Products", "Available Units", "Inventory Value", "Low Stock"],
        [
            str(summary["total_products"]),
            str(summary["total_stock_units"]),
            f"Rs. {summary['total_inventory_value']:,.2f}",
            str(summary["low_stock_products"])
        ]
    ]

    summary_table = Table(summary_data, colWidths=[65 * mm] * 4)
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#183B56")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#EFF6FF")),
        ("TEXTCOLOR", (0, 1), (-1, 1), colors.HexColor("#183B56")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.white),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))

    story.append(summary_table)
    story.append(Spacer(1, 7 * mm))

    story.append(Paragraph("Stock Movement Summary", styles["Heading2"]))

    movement_data = [
        ["Activity", "Total Operations", "Total Units"],
        [
            "Stock IN",
            str(summary["stock_in"]["total_operations"]),
            str(summary["stock_in"]["total_units_added"])
        ],
        [
            "Stock OUT",
            str(summary["stock_out"]["total_operations"]),
            str(summary["stock_out"]["total_units_removed"])
        ]
    ]

    movement_table = Table(
        movement_data,
        colWidths=[90 * mm, 70 * mm, 70 * mm]
    )
    movement_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#183B56")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [
            colors.white, colors.HexColor("#F1F5F9")
        ]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("ALIGN", (1, 0), (-1, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))

    story.append(movement_table)
    story.append(Spacer(1, 7 * mm))

    story.append(Paragraph("Product Inventory Details", styles["Heading2"]))

    product_data = [[
        "ID", "Product Name", "SKU", "Price",
        "Available", "Minimum", "Stock Value", "Status"
    ]]

    for product in products:
        status = (
            "LOW STOCK"
            if product.quantity <= product.min_stock_level
            else "AVAILABLE"
        )

        product_data.append([
            str(product.id),
            str(product.name),
            str(product.sku),
            f"{float(product.price):,.2f}",
            str(product.quantity),
            str(product.min_stock_level),
            f"{float(product.price) * product.quantity:,.2f}",
            status
        ])

    product_table = Table(
        product_data,
        repeatRows=1,
        colWidths=[12 * mm, 42 * mm, 25 * mm, 23 * mm,
                   20 * mm, 20 * mm, 30 * mm, 25 * mm]
    )

    product_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#183B56")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [
            colors.white, colors.HexColor("#F1F5F9")
        ]),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))

    story.append(product_table)
    story.append(Spacer(1, 7 * mm))

    story.append(Paragraph("Recent Stock Transactions", styles["Heading2"]))

    transaction_data = [[
        "Transaction ID", "Product", "Performed By",
        "Type", "Quantity", "Date & Time"
    ]]

    for transaction, product_name, user_name in transactions:
        transaction_data.append([
            str(transaction.id),
            str(product_name),
            str(user_name),
            transaction.transaction_type,
            str(transaction.quantity),
            transaction.created_at.strftime("%d-%m-%Y %H:%M")
            if transaction.created_at else "-"
        ])

    transaction_table = Table(
        transaction_data,
        repeatRows=1,
        colWidths=[25 * mm, 45 * mm, 45 * mm,
                   25 * mm, 25 * mm, 45 * mm]
    )

    transaction_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#183B56")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 7),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [
            colors.white, colors.HexColor("#F1F5F9")
        ]),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))

    story.append(transaction_table)

    def add_page_number(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#64748B"))
        canvas.drawRightString(
            landscape(A4)[0] - 15 * mm,
            8 * mm,
            f"Inventra | Page {doc.page}"
        )
        canvas.restoreState()

    document.build(
        story,
        onFirstPage=add_page_number,
        onLaterPages=add_page_number
    )

    buffer.seek(0)

    filename = f"Inventra_Inventory_Report_{datetime.now():%Y%m%d_%H%M%S}.pdf"

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"'
        }
    )
