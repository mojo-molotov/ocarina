"""Tags: free labels to choose tests, such as a risk or a quadrant."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterable

type Tags = frozenset[str]


def as_tags(tags: Iterable[str]) -> Tags:
    """Return the tags as a set.

    Raises:
        TypeError: If ``tags`` is a string: ``("RI-01")`` has no comma, and would
                   give one tag per letter.

    """
    if isinstance(tags, str):
        msg = f'tags must be a sequence of strings, such as ("{tags}",)'
        raise TypeError(msg)
    return frozenset(tags)
