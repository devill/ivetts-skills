"""Provider + namer for an APPROVED SCENARIO.

The key move: the case input (prices, quantities, date) is parsed *back out of the
approved output file itself* — see ParsedReceipt. That is what makes this an approved
*scenario* rather than a plain constrained test: one file carries the whole story, so
the entire case reviews as a single diff.

For a plain constrained test (input format differs from output), point the provider at
the input files instead and let the namer map each to its approved output.
"""

import re
from datetime import date

from approvaltests.namer.namer_base import NamerBase


class FixtureNamer(NamerBase):
    """Maps a scenario name to approved/<name>.approved.txt and its received twin."""

    def __init__(self, name, approved_dir):
        super().__init__(extension=".txt")
        self._name = name
        self._approved_dir = approved_dir

    def get_file_name(self):
        return self._name

    def get_directory(self):
        return str(self._approved_dir)

    def config_directory(self):
        return str(self._approved_dir)


class ParsedReceipt:
    """Parses the input back out of the approved output — the whole story in one file."""

    ITEM = re.compile(r"(\w+) x (\d+) @ ([\d.]+) = [\d.]+")
    DATE = re.compile(r"Date: (\d{4}-\d{2}-\d{2})")

    def __init__(self, approved_file):
        self._name = approved_file.name.removesuffix(".approved.txt")
        self._text = self._load_receipt_text(approved_file)
        self._items = self.ITEM.findall(self._text)
        self._date = date.fromisoformat(self.DATE.search(self._text).group(1))

    @staticmethod
    def _load_receipt_text(approved_file):
        return approved_file.read_text().rstrip("\n")

    def name(self):
        return self._name

    def text(self):
        return self._text

    def today(self):
        return self._date

    def prices(self):
        return [(name, float(price)) for name, _, price in self._items]

    def quantities(self):
        return [(name, int(qty)) for name, qty, _ in self._items]


def receipt_provider(approved_dir):
    for approved_file in sorted(approved_dir.glob("*.approved.txt")):
        yield ParsedReceipt(approved_file)
