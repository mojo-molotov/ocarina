"""Watcher for the PHP errors that a page may print among its content.

It speaks only when something is wrong. A test can pass on a page that also shows
"Warning: Undefined variable ... on line 12": no assertion looks there, the watcher
does. It never reports progress or a state that is expected.
"""

from typing import TYPE_CHECKING

from ocarina.dsl.testing.selenium.create_watcher import create_selenium_watcher

if TYPE_CHECKING:
    from ocarina.dsl.testing.selenium.create_watcher import SeleniumWatcher

# PHP prints "<level>: <message> in <file> on line <n>".
_PHP_ERRORS_ON_SCREEN = r"""
const text = document.body ? document.body.innerText : '';
const shape = /(?:Warning|Notice|Deprecated|(?:Fatal|Parse) error): .+ on line \d+/g;
return text.match(shape) || [];
"""


def _report_php_errors(watcher: SeleniumWatcher) -> None:
    """Report each PHP error once per test."""
    for error in watcher.driver.execute_script(_PHP_ERRORS_ON_SCREEN):
        if error not in watcher.cache:
            watcher.cache.add(error)
            watcher.report(f"PHP error on the page: {error}", label="PHP_ERROR")


def create_php_error_watcher() -> SeleniumWatcher:
    """Create the watcher. One per scenario: its cache lasts as long as the test."""
    watcher: SeleniumWatcher = create_selenium_watcher(
        callback=_report_php_errors, name="php-errors"
    )
    return watcher
