import re
from typing import Optional
from pydantic import BaseModel, Field


class ParsedLogError(BaseModel):
    error_type: str = "UnknownError"
    error_message: str = ""
    failing_file: Optional[str] = None
    line_number: Optional[int] = None
    full_traceback: str = ""
    is_abrupt_exit: bool = False
    exit_code: Optional[int] = None
    extracted_identifiers: list[str] = Field(default_factory=list)


def parse_task_log(log_content: str) -> ParsedLogError:
    """Deterministically extracts structured error information from task logs."""
    result = ParsedLogError()

    # 1. Check for OOM / abrupt termination (e.g., Scenario 6)
    if "exit code 137" in log_content or "Killed" in log_content:
        result.is_abrupt_exit = True
        result.exit_code = 137
        result.error_type = "AbruptTermination (OOM / SIGKILL)"
        result.error_message = (
            "Worker process terminated unexpectedly with exit code 137 (SIGKILL/OOM). "
            "Log stream truncated without traceback."
        )

    # 2. Extract Python Traceback
    tb_match = re.search(r"Traceback \(most recent call last\):[\s\S]+?(?=\[\d{4}-\d{2}-\d{2}|\Z)", log_content)
    if tb_match:
        traceback_text = tb_match.group(0).strip()
        result.full_traceback = traceback_text

        # Extract file and line number (find the last file reference before exception)
        file_lines = re.findall(r'File "([^"]+)", line (\d+), in (\w+)', traceback_text)
        if file_lines:
            # Prefer non-library files (e.g. scripts/ rather than site-packages)
            chosen_file, chosen_line, _ = file_lines[-1]
            for f_path, l_num, _ in reversed(file_lines):
                if "site-packages" not in f_path:
                    chosen_file, chosen_line = f_path, l_num
                    break
            result.failing_file = chosen_file
            result.line_number = int(chosen_line)

        # Extract Exception type and message
        tb_lines = [line.strip() for line in traceback_text.splitlines() if line.strip()]
        exc_match = None
        for line in reversed(tb_lines):
            m = re.match(r"^([\w\.]*(?:Error|Exception|Violation|Timeout)):\s*(.*)", line)
            if m:
                exc_match = m
                break

        if exc_match:
            result.error_type = exc_match.group(1).split(".")[-1]
            result.error_message = exc_match.group(2)
        elif tb_lines and not result.is_abrupt_exit:
            result.error_type = "Exception"
            result.error_message = tb_lines[-1]

    # 3. Extract key identifiers (e.g., column names, transaction IDs, SKU IDs)
    # Match quoted column/key names like 'customer_id', 'TXN-984210', 'SKU-499120'
    single_quoted = re.findall(r"'([A-Za-z0-9_-]+)'", log_content)
    # Deduplicate while preserving order
    seen = set()
    for item in single_quoted:
        if item not in seen and len(item) > 2 and not item.isdigit():
            seen.add(item)
            result.extracted_identifiers.append(item)

    return result

