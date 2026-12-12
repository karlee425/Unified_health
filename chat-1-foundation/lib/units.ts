const CM_PER_INCH = 2.54
const LB_PER_KG = 2.2046226218

export const round1 = (n: number) => Math.round(n * 10) / 10

export const ftInToCm = (feet: number, inches: number) => (feet * 12 + inches) * CM_PER_INCH

export function cmToFtIn(cm: number) {
  const totalInches = cm / CM_PER_INCH
  let feet = Math.floor(totalInches / 12)
  let inches = Math.round(totalInches - feet * 12)
  if (inches === 12) {
    feet += 1
    inches = 0
  }
  return { feet, inches }
}

export const lbToKg = (lb: number) => lb / LB_PER_KG
export const kgToLb = (kg: number) => kg * LB_PER_KG
