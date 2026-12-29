"""TestCampaign adapter for CURA tests."""

from typing import TYPE_CHECKING, final

from ocarina.dsl.testing.oc_test_campaign import TestCampaign as OriginalTestCampaign
from selenium.webdriver.remote.webdriver import WebDriver

from lib.ext.ocarina.adapters.selenium.cli_getters import get_max_workers

if TYPE_CHECKING:
    from collections.abc import Sequence

    from lib.ext.ocarina.adapters.selenium.test_suite import TestSuite


@final
class TestCampaign(OriginalTestCampaign[WebDriver]):
    """TestCampaign adapter for CURA tests."""

    def __init__(
        self,
        *,
        name: str,
        suites: Sequence[TestSuite],
        tags: Sequence[str] = (),
    ) -> None:
        """Initialize the TestCampaign."""
        super().__init__(
            name=name,
            suites=suites,
            max_workers=get_max_workers(),
            tags=tags,
        )
