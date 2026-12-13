"""Orders Warehouse Synchronization — Fact Orders Loader.

Validates column count and names between raw.cdc_orders and warehouse.fact_orders before bulk insert.
"""

import logging

logger = logging.getLogger(__name__)


class SchemaMismatchError(Exception):
    """Raised when incoming dataset schema does not match warehouse destination table definition."""
    pass


EXPECTED_TARGET_COLUMNS = [
    "order_id",
    "order_date",
    "customer_id",
    "store_id",
    "currency",
    "gross_amount",
    "discount_amount",
    "net_amount",
    "tax_amount",
    "payment_status",
    "shipping_address",
    "updated_at",
]


def validate_schema(source_columns: list[str], target_columns: list[str]):
    missing_in_source = set(target_columns) - set(source_columns)
    if missing_in_source:
        missing_sorted = sorted(list(missing_in_source))
        raise SchemaMismatchError(
            f"Target table 'warehouse.fact_orders' expects {len(target_columns)} columns, "
            f"but source staging dataset provided {len(source_columns)} columns "
            f"(missing {', '.join(repr(c) for c in missing_sorted)})."
        )


def validate_and_load_orders():
    # Staging batch from CDC missed 'tax_amount' column
    stg_cols = [
        "order_id",
        "order_date",
        "customer_id",
        "store_id",
        "currency",
        "gross_amount",
        "discount_amount",
        "net_amount",
        "payment_status",
        "shipping_address",
        "updated_at",
    ]
    logger.info("Validating staging schema against target schema for warehouse.fact_orders...")
    validate_schema(source_columns=stg_cols, target_columns=EXPECTED_TARGET_COLUMNS)


if __name__ == "__main__":
    validate_and_load_orders()
