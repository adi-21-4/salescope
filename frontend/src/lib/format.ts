const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export const money = (value: number) => currency.format(value);
export const count = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 1 });
export const percent = (value: number) => `${count(value)}%`;
export const signed = (value: number, format: (value: number) => string) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${format(Math.abs(value))}`;
