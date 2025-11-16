"use client"

import { useCurrencyStore } from "@/store/currency-store"
import { getAllCurrencies, Currency } from "@/lib/currencies"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
export function CurrencySelector() {
  const { currency, setCurrency } = useCurrencyStore()
  const allCurrencies = getAllCurrencies()

  return (
    <Select value={currency.code} onValueChange={setCurrency}>
      <SelectTrigger className="w-full h-8 text-xs">
        <SelectValue>
          <span className="flex items-center gap-1 text-xs">
            <span className="font-medium">{currency.code}</span>
            <span className="text-muted-foreground">({currency.symbol})</span>
          </span>
        </SelectValue>
      </SelectTrigger>
        <SelectContent className="max-h-[400px]">
          {allCurrencies.map((curr: Currency) => (
            <SelectItem key={curr.code} value={curr.code}>
              <div className="flex items-center justify-between w-full">
                <span className="font-medium">{curr.code}</span>
                <span className="text-muted-foreground ml-2">- {curr.name}</span>
                <span className="text-xs ml-auto">{curr.symbol}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
  )
}

