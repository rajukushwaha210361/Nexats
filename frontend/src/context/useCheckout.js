import { createContext, useContext } from 'react'

export const CheckoutContext = createContext(null)

export function useCheckout() {
  const ctx = useContext(CheckoutContext)
  if (!ctx) {
    throw new Error('useCheckout must be used within a CheckoutProvider')
  }
  return ctx
}
