import { useCallback, useMemo, useState } from 'react'
import { CheckoutContext } from './useCheckout'

export function CheckoutProvider({ children }) {
  const [checkoutState, setCheckoutState] = useState(null) // { item, itemType }

  const startBuyNow = useCallback((item, itemType) => {
    setCheckoutState({ item, itemType })
  }, [])

  const closeCheckout = useCallback(() => {
    setCheckoutState(null)
  }, [])

  const value = useMemo(
    () => ({
      checkoutState,
      startBuyNow,
      closeCheckout,
    }),
    [checkoutState, startBuyNow, closeCheckout],
  )

  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>
}

export default CheckoutProvider
