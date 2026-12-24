const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export const formatINR = (amount) => {
  const numeric = Number(amount)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 'Free'
  }
  return inrFormatter.format(numeric)
}
