// The system under test — the printer. In an approved scenario the printer is the
// design surface: shape the output so that reviewing correctness is a glance, and so
// the provider can parse the input back out of it.

const TAX_RATE = 0.2;

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatReceipt(
  itemsWithPrices: Array<[string, number]>,
  itemsWithQuantities: Array<[string, number]>,
  today: string,
): string {
  const prices = new Map(itemsWithPrices);
  const quantities = new Map(itemsWithQuantities);
  const payableBy = addDays(today, 7);

  const lines = ["RECEIPT", "", `Date: ${today}`, `Payable by: ${payableBy}`, ""];

  let subtotal = 0;
  for (const [item, qty] of quantities) {
    const price = prices.get(item)!;
    const lineTotal = price * qty;
    subtotal += lineTotal;
    lines.push(`${item} x ${qty} @ ${price.toFixed(2)} = ${lineTotal.toFixed(2)}`);
  }

  const tax = subtotal * TAX_RATE;
  const total = subtotal + tax;

  lines.push(
    "",
    `Subtotal: ${subtotal.toFixed(2)}`,
    `Tax:      ${tax.toFixed(2)}`,
    `Total:    ${total.toFixed(2)}`,
  );
  return lines.join("\n");
}
