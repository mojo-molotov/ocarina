"""Random choices that a seed replays."""

# ruff: noqa: S101

import threading

from ocarina.infra.run_seed import (
    derive_rng,
    get_rng,
    get_run_seed,
    set_run_seed,
    start_rng,
)

_SEED = 42


def _draws(*names: str) -> list[int]:
    start_rng(*names)
    return [get_rng().randrange(1_000_000) for _ in range(5)]


def test_the_same_seed_replays_the_same_draws() -> None:  # noqa: D103
    set_run_seed(_SEED)
    assert get_run_seed() == _SEED
    first = _draws("suite", "login", "1")
    _draws("suite", "another test", "1")
    assert _draws("suite", "login", "1") == first


def test_each_test_attempt_and_seed_draws_its_own() -> None:  # noqa: D103
    set_run_seed(_SEED)
    first = _draws("suite", "login", "1")
    assert _draws("suite", "[COPY 1] login", "1") != first
    assert _draws("suite", "login", "2") != first
    set_run_seed(_SEED + 1)
    assert _draws("suite", "login", "1") != first


def test_another_thread_does_not_change_the_draws() -> None:  # noqa: D103
    set_run_seed(_SEED)
    alone = _draws("login")
    start_rng("login")
    first = get_rng().randrange(1_000_000)
    other = threading.Thread(target=_draws, args=("history",))
    other.start()
    other.join()
    assert [first, *(get_rng().randrange(1_000_000) for _ in range(4))] == alone


def test_a_seed_is_drawn_when_none_is_given() -> None:  # noqa: D103
    set_run_seed(None)
    seed = get_run_seed()
    assert get_run_seed() == seed
    assert derive_rng("a").random() == derive_rng("a").random()
