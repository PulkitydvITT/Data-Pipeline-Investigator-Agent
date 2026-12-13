"""Forex Rates Partner Ingestion — API Fetcher.

Fetches latest daily currency conversion rates from internal partner FX rates gateway.
"""

import logging
import requests
from requests.exceptions import ConnectTimeout

logger = logging.getLogger(__name__)

PARTNER_API_ENDPOINT = "https://api.partner-fx-rates.internal/v2/rates/latest?base=USD"
MAX_RETRIES = 3
TIMEOUT_SECONDS = 30


def fetch_daily_fx():
    session = requests.Session()
    logger.info(f"Requesting currency rate snapshot from endpoint: {PARTNER_API_ENDPOINT}")

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            response = session.get(PARTNER_API_ENDPOINT, timeout=TIMEOUT_SECONDS)
            response.raise_for_status()
            return response.json()
        except ConnectTimeout as e:
            if attempt < MAX_RETRIES:
                logger.warning(
                    f"Request attempt {attempt} failed with ConnectTimeout after {TIMEOUT_SECONDS}.0s. Retrying in 2 seconds..."
                )
            else:
                logger.error("All 3 retry attempts exhausted. Raising exception.")
                raise ConnectTimeout(
                    f"HTTPSConnectionPool(host='api.partner-fx-rates.internal', port=443): "
                    f"Max retries exceeded (3 attempts) with connection timeout {TIMEOUT_SECONDS}s."
                ) from e


if __name__ == "__main__":
    fetch_daily_fx()
