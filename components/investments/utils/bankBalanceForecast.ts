export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const computeRecentLinearWeightedAverage = (history: number[], lookbackMonths = 6): number => {
  const sanitized = history.filter((value) => Number.isFinite(value));
  if (sanitized.length === 0) return 0;
  const tail = sanitized.slice(-Math.max(1, lookbackMonths));
  let weightedSum = 0;
  let weightTotal = 0;
  for (let i = 0; i < tail.length; i += 1) {
    const weight = i + 1;
    weightedSum += tail[i] * weight;
    weightTotal += weight;
  }
  if (weightTotal === 0) return 0;
  return round2(weightedSum / weightTotal);
};

export const deriveBalanceForFd = (balanceAsOnDate: number, floatAmount: number): number =>
  round2((Number(balanceAsOnDate) || 0) - (Number(floatAmount) || 0));

