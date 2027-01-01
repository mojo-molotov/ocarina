"""Napoleon approves."""

import os
import sys
from pathlib import Path
from typing import TYPE_CHECKING

from ocarina.dsl.testing.oc_test_cycle import has_test_cycle_failed
from ocarina.infra.playwright.create_drivers_pool import (
    create_playwright_drivers_pool,
)
from ocarina.infra.run_seed import get_run_seed
from ocarina.opinionated.cli.playwright.cli_store_singleton import (
    PlaywrightCliStoreSingleton as CliStoreSingleton,
)
from ocarina.opinionated.cli.playwright.create_cli_store import (
    create_playwright_auto_cli_store,
)
from ocarina.opinionated.infra.suite_commit import get_suite_commit
from ocarina.opinionated.launcher.bootstrap import bootstrap, run_plugins
from ocarina.opinionated.loggers.create_matching_logger import (
    create_matching_logger,
    get_default_log_dir,
)
from ocarina.opinionated.loggers.print_logger import PrintLogger
from ocarina.opinionated.loggers.utils.format_metadata_str import (
    concat_metadata,
    format_current_thread_metadata_str,
    format_utc_date_metadata_str,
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
from lib.ext.ocarina.adapters.playwright.cli_getters import (
    get_browser,
    get_headless,
    get_max_workers,
    get_profile_path,
    get_timeout,
    get_trace_dir,
    get_video_dir,
)
from lib.ext.redis.client import warmup_redis_client
from tests.cycles.e2e import E2E_CYCLE_NAME, create_e2e_test_cycle

if TYPE_CHECKING:
    from ocarina.custom_types.oc_test_layers import TestCycleResults


def _describe_run(results: TestCycleResults) -> None:
    """Write the run manifest, then the dashboard that reads it."""
    manifests = Path.cwd() / ".reports" / "runs"
    generate_run_manifest(
        results=results,
        run=RunMetadata(
            run_id=RUN_ID,
            adapter="playwright",
            browser=get_browser(),
            workers=get_max_workers(),
            headless=get_headless(),
            wait_timeout=get_timeout(),
            logs_dir=get_default_log_dir() / E2E_CYCLE_NAME,
            docx_dir=Path.cwd() / ".reports" / "tests_docx_output",
            events_file=EVENTS_FILE,
            commit=get_suite_commit(),
            app_version=os.environ.get("APP_VERSION"),
            seed=get_run_seed(),
        ),
        events=EVENTS.events,
        output_dir=manifests,
        logger=create_matching_logger("terminal").set_domain_taxonomy(
            ("Generate run manifest plugin",)
        ),
    )
    generate_dashboard(
        manifests_dir=manifests,
        output_dir=Path.cwd() / ".reports" / "dashboard",
        logger=create_matching_logger("terminal").set_domain_taxonomy(
            ("Generate dashboard plugin",)
        ),
    )


if __name__ == "__main__":
    CliStoreSingleton().push(create_playwright_auto_cli_store())

    drivers_pool = create_playwright_drivers_pool(
        browser=get_browser(),
        headless=get_headless(),
        wait_timeout=get_timeout(),
        max_size=get_max_workers(),
        profile_path=get_profile_path(),
        record_video_dir=get_video_dir(),
        trace_dir=get_trace_dir(),
    )

    logger = create_matching_logger(CliStoreSingleton().get("logger"))

    logger.info("Warming up the Redis client...")
    warmup_redis_client()
    logger.success("Redis client initialized!")

    def _post_exec(results: TestCycleResults) -> None:
        print()  # noqa: T201
        pretty_print_results(results, with_colors=True)
        if has_test_cycle_failed(results):
            sys.exit(1)

    # The seed that replays the random choices of this run, with --seed.
    print(f"Seed: {get_run_seed()}")  # noqa: T201
    with timing(prefix="Tests duration:"):
        bootstrap(
            post_exec=_post_exec,
            test_cycle=create_e2e_test_cycle(drivers_pool),
            run_plugins=lambda results: run_plugins(
                lambda: generate_docx_proof(
                    logs_root=get_default_log_dir() / E2E_CYCLE_NAME,
                    logger=create_matching_logger("terminal").set_domain_taxonomy(
                        ("Generate DOCX proofs plugin",)
                    ),
                    output_root=Path.cwd() / ".reports" / "tests_docx_output",
                    max_workers=20,
                ),
                lambda: generate_json_results(
                    results=results,
                    output_dir=Path.cwd() / ".reports" / "tests_json_output",
                    logger=create_matching_logger("terminal").set_domain_taxonomy(
                        ("Generate JSON report file plugin",)
                    ),
                ),
                lambda: _describe_run(results),
                exceptions_logger=PrintLogger()
                .set_prefix(
                    lambda: concat_metadata(
                        format_utc_date_metadata_str, format_current_thread_metadata_str
                    )
                )
                .set_domain_taxonomy(("Post-execution plugins",)),
            ),
        )
