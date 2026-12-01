# Invoice PDF diff — what are we breaking?

- **Trigger:** changes to invoice generation broke other invoices, and nobody noticed until a customer did.
- **Act:** `renderInvoice(order) → PDF`.
- **Arrange:** one order per scenario, as readable data.
- **Assert:** the system's own output, the PDF. The result view shows approved and received side by side, with changed regions highlighted.
- **Format:**

```
scenarios/
  partial-refund.order.yaml      # input
  partial-refund.approved.pdf    # approved output
```

The diff, not the PDF, is what the user reviews on every change.
