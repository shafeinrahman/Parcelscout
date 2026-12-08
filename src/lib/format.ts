const BDT_CURRENCY_FORMATTER = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});

export function formatBdtCurrency(amount: number): string {
  return BDT_CURRENCY_FORMATTER.format(amount);
}
