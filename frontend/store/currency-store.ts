import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { Currency, currencies, getCurrency } from '@/lib/currencies'

interface CurrencyState {
  currency: Currency
  setCurrency: (code: string) => void
}

export const useCurrencyStore = create<CurrencyState>()(
  persist(
    (set) => ({
      currency: currencies.USD, // Default to USD
      setCurrency: (code: string) => {
        const currency = getCurrency(code)
        set({ currency })
      },
    }),
    {
      name: 'currency-storage', // localStorage key
      storage: createJSONStorage(() => localStorage),
    }
  )
)

