# Data pipeline as markdown — tests are tedious, text is enough

- **Trigger:** pipeline tests were long code full of setup; nobody could tell what a test checked.
- **Act:** run one pipeline stage, or call one API endpoint.
- **Arrange:** input tables written as markdown tables in the scenario file.
- **Assert:** the runner fills in the output tables and re-renders the whole file. The file is its own approved output; a failure writes `.received.md` and opens a diff.
- **Format:** one markdown file per scenario, readable by a domain expert:

```
> load charge_sessions
| Session | Charge point | Energy (kWh) |
|---------|--------------|--------------|
| S7      | CP-118       | 6.3          |

> POST /api/sessions/price
{"session": "S7", "kwh": 6.3}

### Expected
> sql SELECT * FROM billing_errors
| Session | Error code           |
|---------|----------------------|
| S7      | DECOMMISSIONED_POINT |
```
