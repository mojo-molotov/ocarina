"""CURA Healthcare Service test runner."""

import os
import sys
from pathlib import Path
from typing import TYPE_CHECKING

from ocarina.dsl.testing.oc_test_cycle import has_test_cycle_failed
from ocarina.infra.run_seed import get_run_seed
from ocarina.opinionated.cli.selenium.cli_store_singleton import (
    SeleniumCliStoreSingleton as CliStoreSingleton,
)
from ocarina.opinionated.cli.selenium.create_cli_store import (
    create_selenium_auto_cli_store,
)
from ocarina.opinionated.infra.suite_commit import get_suite_commit
from ocarina.opinionated.launcher.bootstrap import bootstrap
from ocarina.opinionated.launcher.bootstrap import run_plugins as _run_plugins
from ocarina.opinionated.loggers.create_matching_logger import (
    create_matching_logger,
    get_default_log_dir,
)
from ocarina.opinionated.plugins.reports.dashboard import generate_dashboard
from ocarina.opinionated.plugins.reports.docx_tests_proofs import generate_docx_proof
from ocarina.opinionated.plugins.reports.pretty_print_results import (
    pretty_print_results,
)
from ocarina.opinionated.plugins.reports.results_to_json import generate_json_results
from ocarina.opinionated.plugins.reports.run_manifest import (
    RunMetadata,
    generate_run_manifest,
)
from ocarina.opinionated.plugins.reports.timing import timing

from lib.ext.ocarina.adapters.agnostic.run import EVENTS, EVENTS_FILE, RUN_ID
from lib.ext.ocarina.adapters.selenium.cli_getters import (
    get_browser,
    get_driver_path,
    get_headless,
    get_logger_mode,
    get_max_workers,
    get_profile_path,
    get_timeout,
)
from lib.ext.ocarina.adapters.selenium.create_drivers_pool import (
    create_selenium_drivers_pool,
)
from tests.cycles.e2e import E2E_CYCLE_NAME, create_e2e_test_cycle

if TYPE_CHECKING:
    from ocarina.custom_types.oc_test_layers import TestCycleResults


def _describe_run(results: TestCycleResults) -> None:
    """Write the run manifest, then the dashboard that reads it."""
    manifests = Path(".reports") / "runs"
    generate_run_manifest(
        results=results,
        run=RunMetadata(
            run_id=RUN_ID,
            adapter="selenium",
            browser=get_browser(),
            workers=get_max_workers(),
            headless=get_headless(),
            wait_timeout=get_timeout(),
            logs_dir=get_default_log_dir() / E2E_CYCLE_NAME,
            docx_dir=Path(".reports") / "docx",
            events_file=EVENTS_FILE,
            commit=get_suite_commit(),
            app_version=os.environ.get("APP_VERSION"),
            seed=get_run_seed(),
        ),
        events=EVENTS.events,
        output_dir=manifests,
        logger=create_matching_logger(get_logger_mode()).set_domain_taxonomy(
            ("Generate run manifest plugin",)
        ),
    )
    generate_dashboard(
        manifests_dir=manifests,
        output_dir=Path(".reports") / "dashboard",
        logger=create_matching_logger(get_logger_mode()).set_domain_taxonomy(
            ("Generate dashboard plugin",)
        ),
    )


if __name__ == "__main__":
    CliStoreSingleton().push(create_selenium_auto_cli_store())

    drivers_pool = create_selenium_drivers_pool(
        browser=get_browser(),
        driver_path=get_driver_path(),
        headless=get_headless(),
        wait_timeout=get_timeout(),
        max_size=get_max_workers(),
        profile_path=get_profile_path(),
    )

    def _post_exec(results: TestCycleResults) -> None:
        print()  # noqa: T201
        pretty_print_results(results, with_colors=True)
        if has_test_cycle_failed(results):
            sys.exit(1)

    # The seed that replays the random choices of this run, with --seed.
    print(f"Seed: {get_run_seed()}")  # noqa: T201
    with timing(prefix="CURA Tests Duration:"):
        bootstrap(
            post_exec=_post_exec,
            test_cycle=create_e2e_test_cycle(drivers_pool),
            run_plugins=lambda results: _run_plugins(
                lambda: generate_docx_proof(
                    logs_root=get_default_log_dir() / E2E_CYCLE_NAME,
                    output_root=Path(".reports") / "docx",
                    logger=create_matching_logger(
                        get_logger_mode()
                    ).set_domain_taxonomy(("DOCX report",)),
                ),
                lambda: generate_json_results(
                    results=results,
                    output_dir=Path(".reports") / "json",
                    logger=create_matching_logger(
                        get_logger_mode()
                    ).set_domain_taxonomy(("JSON report",)),
                ),
                lambda: _describe_run(results),
                exceptions_logger=create_matching_logger(
                    get_logger_mode()
                ).set_domain_taxonomy(("Post-exec plugins",)),
            ),
        )
