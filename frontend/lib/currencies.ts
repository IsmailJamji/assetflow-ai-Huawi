export interface Currency {
  code: string
  name: string
  symbol: string
}

// Major currencies only - most commonly used worldwide
export const currencies: Record<string, Currency> = {
  USD: { code: "USD", name: "US Dollar", symbol: "$" },
  EUR: { code: "EUR", name: "Euro", symbol: "€" },
  GBP: { code: "GBP", name: "British Pound", symbol: "£" },
  JPY: { code: "JPY", name: "Japanese Yen", symbol: "¥" },
  CNY: { code: "CNY", name: "Chinese Yuan", symbol: "¥" },
  AUD: { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  CAD: { code: "CAD", name: "Canadian Dollar", symbol: "C$" },
  CHF: { code: "CHF", name: "Swiss Franc", symbol: "CHF" },
  INR: { code: "INR", name: "Indian Rupee", symbol: "₹" },
  BRL: { code: "BRL", name: "Brazilian Real", symbol: "R$" },
  MXN: { code: "MXN", name: "Mexican Peso", symbol: "$" },
  KRW: { code: "KRW", name: "South Korean Won", symbol: "₩" },
  SGD: { code: "SGD", name: "Singapore Dollar", symbol: "S$" },
  HKD: { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$" },
  NZD: { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$" },
  SEK: { code: "SEK", name: "Swedish Krona", symbol: "kr" },
  NOK: { code: "NOK", name: "Norwegian Krone", symbol: "kr" },
  DKK: { code: "DKK", name: "Danish Krone", symbol: "kr" },
  PLN: { code: "PLN", name: "Polish Zloty", symbol: "zł" },
  TRY: { code: "TRY", name: "Turkish Lira", symbol: "₺" },
  ZAR: { code: "ZAR", name: "South African Rand", symbol: "R" },
  THB: { code: "THB", name: "Thai Baht", symbol: "฿" },
  AED: { code: "AED", name: "UAE Dirham", symbol: "د.إ" },
  SAR: { code: "SAR", name: "Saudi Riyal", symbol: "﷼" },
  MAD: { code: "MAD", name: "Moroccan Dirham", symbol: "د.م." },
}

export function getCurrency(code: string): Currency {
  return currencies[code.toUpperCase()] || currencies.USD
}

export function getAllCurrencies(): Currency[] {
  return Object.values(currencies)
}

export function formatCurrency(amount: number, currency: Currency): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

