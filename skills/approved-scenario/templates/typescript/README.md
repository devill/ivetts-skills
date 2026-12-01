# TypeScript approved-scenario template

Mirror of the Python template using Jest + [`approvals`](https://www.npmjs.com/package/approvals)
(Llewellyn Falco / Jim Counts' ApprovalTests port).

## Files

- `receipt.ts` — the system under test (the printer).
- `receiptApprovalProvider.ts` — globs `approved/*.approved.txt` and parses each scenario's input
  back out of its approved output.
- `receipt.approval.test.ts` — the **one** `test.each` test fed by the provider.
- `approved/breakfast.approved.txt` — a sample scenario (input + output in one file).

## Setup

```
npm i -D jest ts-jest @types/jest approvals
```

## Notes

- `approvals.verify(dir, name, data)` controls the file names directly, so no custom namer class is
  needed (unlike Python's `NamerBase`). It writes `dir/name.received.txt`, compares to
  `dir/name.approved.txt`, opens the diff tool on mismatch, and throws to fail the test.
- The exact `reporters` names and import path can vary by `approvals` version — check the installed
  package if `configure` rejects a reporter. `verify` fails the test on mismatch regardless of whether
  a reporter launches, so CI is safe with `reporters: []`.
- Commit `*.approved.txt`; never commit `*.received.txt` (add it to `.gitignore`).
