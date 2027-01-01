"""Random choices that can be replayed.

A run has one seed. Each attempt of each test gets its own generator, made from
the seed and the name of the test: what one test draws does not depend on the
order in which the workers ran the others.

A seed replays the choices, not the result: timing and the tested application
still vary.
"""

import random
import secrets
import threading
from typing import Final

_SEED_BITS: Final[int] = 32

_lock = threading.Lock()
_seed: int | None = None
_local = threading.local()


def set_run_seed(seed: int | None) -> None:
    """Choose the seed of the run. None draws a new one."""
    global _seed  # noqa: PLW0603
    with _lock:
        _seed = secrets.randbits(_SEED_BITS) if seed is None else seed


def get_run_seed() -> int:
    """Give the seed of the run. Without ``set_run_seed``, it is drawn here, once."""
    global _seed  # noqa: PLW0603
    with _lock:
        if _seed is None:
            _seed = secrets.randbits(_SEED_BITS)
        return _seed


def derive_rng(*names: str) -> random.Random:
    """Give a new generator: the same seed and names always draw the same."""
    return random.Random("\x1f".join((str(get_run_seed()), *names)))  # noqa: S311


def start_rng(*names: str) -> None:
    """Give the current thread the generator of ``names``."""
    _local.rng = derive_rng(*names)


def get_rng() -> random.Random:
    """Give the generator of the current thread, to draw instead of ``random``.

    In a test, it is the generator of the attempt that runs.
    """
    if not hasattr(_local, "rng"):
        start_rng()
    rng: random.Random = _local.rng
    return rng
