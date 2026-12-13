"""Customer Analytics Daily ETL — Metric Transformation Script.

Transforms raw staging customer events into aggregated metrics for analytics.dim_customers.
"""

import pandas as pd
import logging

logger = logging.getLogger(__name__)


def transform_customer_metrics():
    logger.info("Loading staging dataset from raw.stg_customers...")
    # Simulated load from raw staging table
    # Schema in previous versions: ['customer_id', 'first_name', 'last_name', 'email', 'signup_date']
    # Upstream schema recently changed column 'customer_id' to 'cust_uuid' without updating this downstream pipeline!
    df = pd.DataFrame({
        "cust_uuid": ["c-101", "c-102", "c-103"],
        "first_name": ["Alice", "Bob", "Charlie"],
        "last_name": ["Smith", "Jones", "Brown"],
        "email": ["alice@example.com", "bob@example.com", "charlie@example.com"],
        "signup_date": ["2026-01-10", "2026-02-15", "2026-03-20"],
        "total_transactions": [12, 5, 29]
    })

    logger.info(f"Loaded {len(df)} records from staging table.")
    logger.info("Commencing feature aggregation: Lifetime spend & recency index.")

    # The pipeline expects 'customer_id' as the grouping key
    if "customer_id" not in df.columns:
        logger.error("Column lookup failed during metric grouping.")
        raise KeyError(
            f"Expected column 'customer_id' was not present in the input DataFrame schema. "
            f"Found columns: {list(df.columns)}"
        )

    grouped_df = df.groupby("customer_id").agg({
        "total_transactions": "sum"
    })
    return grouped_df


if __name__ == "__main__":
    transform_customer_metrics()
