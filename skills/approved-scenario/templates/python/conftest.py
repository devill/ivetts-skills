"""Diff-reporter wiring: quiet in CI, launch the developer's diff tool locally.

This is what makes a failing approval test usable — on mismatch the diff tool opens so
you can review received vs approved. In CI there is no display, so report quietly and
let the test simply fail.

The IntelliJ launcher path varies by install. Override it via the APPROVAL_DIFF_TOOL
env var, or adjust _intellij_path() below. The default probes the common locations and
falls back to whatever `idea` is on PATH; if none resolve, the built-in DiffReporter
picks up any other diff tool ApprovalTests can find.
"""

import os
import shutil

from approvaltests import set_default_reporter
from approvaltests.reporters.diff_reporter import DiffReporter
from approvaltests.reporters.first_working_reporter import FirstWorkingReporter
from approvaltests.reporters.generic_diff_reporter import GenericDiffReporter
from approvaltests.reporters.generic_diff_reporter_config import (
    GenericDiffReporterConfig,
)
from approvaltests.reporters.report_quietly import ReportQuietly

INTELLIJ_CANDIDATES = (
    "/opt/homebrew/bin/idea",  # Apple Silicon Homebrew
    "/usr/local/bin/idea",  # Intel Homebrew
    "/Applications/IntelliJ IDEA.app/Contents/MacOS/idea",
    "/usr/bin/idea",  # Linux
)


def _intellij_path():
    override = os.environ.get("APPROVAL_DIFF_TOOL")
    if override:
        return override
    for candidate in INTELLIJ_CANDIDATES:
        if os.path.exists(candidate):
            return candidate
    return shutil.which("idea")


def pytest_configure(config):
    set_default_reporter(_reporter_for_environment())


def _reporter_for_environment():
    if os.environ.get("CI"):
        return ReportQuietly()
    return FirstWorkingReporter(*_local_reporters())


def _local_reporters():
    intellij_path = _intellij_path()
    if intellij_path:
        intellij = GenericDiffReporter(
            GenericDiffReporterConfig(
                name="IntelliJ",
                path=intellij_path,
                extra_args=["diff"],
            )
        )
        return (intellij, DiffReporter())
    return (DiffReporter(),)
