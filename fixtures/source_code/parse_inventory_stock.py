"""Inventory Daily Warehouse Snapshot — Stock Parser.

Streams inventory snapshot CSV and casts numerical columns before loading to fact_inventory_snapshot.
"""

import logging

logger = logging.getLogger(__name__)


def process_stock_row(raw_row: dict):
    # Field 'stock_quantity' must be numeric float/int, but raw file contains 'N/A' string placeholders
    item_qty = float(raw_row["stock_quantity"])
    return item_qty


def parse_inventory_file():
    logger.info("Reading incoming warehouse inventory dump file: /tmp/inventory_dump_20261025.csv")
    sample_problem_row = {
        "sku_id": "SKU-499120",
        "warehouse_code": "WH-WEST-02",
        "stock_quantity": "N/A",  # Invalid type: Expected numerical value, received string literal
        "reported_at": "2026-10-25T03:59:00Z"
    }
    row_idx = 1432
    try:
        process_stock_row(sample_problem_row)
    except ValueError as e:
        logger.error(f"Parsing error encountered in chunk 15, row {row_idx}.")
        raise ValueError(
            f"ValueError: could not convert string to float: '{sample_problem_row['stock_quantity']}' "
            f"on line {row_idx} for column 'stock_quantity'. Product ID: {sample_problem_row.get('sku_id', 'UNKNOWN')}"
        ) from e


if __name__ == "__main__":
    parse_inventory_file()
