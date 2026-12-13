"""Payment Transactions Settlement Stream — Quality Validation.

Validates business constraints on transaction batches, ensuring primary key uniqueness.
"""

import logging

logger = logging.getLogger(__name__)


class DataQualityConstraintViolation(Exception):
    """Raised when data quality validation fails business assertions."""
    pass


def check_primary_key_uniqueness(records: list[dict], key_column: str):
    seen = set()
    duplicates = []
    for r in records:
        key_val = r.get(key_column)
        if key_val in seen:
            duplicates.append(r)
        else:
            seen.add(key_val)

    if duplicates:
        dup_key = duplicates[0].get(key_column)
        raise DataQualityConstraintViolation(
            f"Primary key uniqueness violated. Found {len(duplicates) + 1} duplicate occurrences "
            f"for key '{dup_key}' in current settlement batch."
        )


def run_quality_checks():
    logger.info("Running Great Expectations data quality suite on finance settlement batch: batch_20261025_0500")
    # Batch containing duplicate transactions from upstream replay
    records = [
        {"transaction_id": "TXN-984210", "merchant_id": "MCH-0021", "amount": 1540.00},
        {"transaction_id": "TXN-984210", "merchant_id": "MCH-0021", "amount": 1540.00},
    ]
    check_primary_key_uniqueness(records=records, key_column="transaction_id")


if __name__ == "__main__":
    run_quality_checks()
