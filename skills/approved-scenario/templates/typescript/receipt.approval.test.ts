// The ONE executable test, parametrized over scenario files (Jest + `approvals`).
//
// Every scenario in approvedDir flows through this single `test.each`. The test
// title is the scenario name, so a failure points straight at the offending file.
// There are no per-case tests — adding a case means adding a file.
//
// `approvals.verify(dir, name, actual)` writes `dir/name.received.txt`, compares it
// to `dir/name.approved.txt`, launches the configured diff tool on mismatch, and
// throws (failing the test) if they differ.

import * as path from "path";
import * as approvals from "approvals";

import { formatReceipt } from "./receipt";
import { receiptProvider, ParsedReceipt } from "./receiptApprovalProvider";

const APPROVED_DIR = path.join(__dirname, "approved");

// Quiet in CI; launch a local diff tool otherwise. (verify throws on mismatch
// regardless — the reporter only controls whether a diff window opens.)
approvals.configure({
  reporters: process.env.CI ? [] : ["vscode", "opendiff"],
  failOnLineEndingDifferences: false,
});

describe("receipt matches approved", () => {
  test.each(receiptProvider(APPROVED_DIR).map((s) => [s.name, s] as const))(
    "%s",
    (_name: string, scenario: ParsedReceipt) => {
      const actual = formatReceipt(scenario.prices, scenario.quantities, scenario.today);
      approvals.verify(APPROVED_DIR, scenario.name, actual);
    },
  );
});
