"""Name of a run."""

import uuid
from datetime import UTC, datetime


def create_run_id() -> str:
    """Return a new run id, such as ``20260131T100000Z-1a2b3c4d``.

    The ids sort by date, and are safe as a file or a directory name.
    """
    return f"{datetime.now(UTC):%Y%m%dT%H%M%SZ}-{uuid.uuid4().hex[:8]}"
