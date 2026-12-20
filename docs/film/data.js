// Everything shown in the film. All of it is invented: no database is ever read.

// Bottom layer first. `start` is the value ten years ago, `wobble` shapes the path between.
export const ASSETS = [
  { name: 'Apartment', value: 180000, start: 128000, wobble: 0.012, color: '#3b82f6' },
  { name: 'World ETF', value: 64000, start: 9000, wobble: 0.09, color: '#34d399' },
  { name: 'Savings', value: 38000, start: 12000, wobble: 0.05, color: '#14b8a6' },
  { name: 'Crypto', value: 22000, start: 1500, wobble: 0.3, color: '#fb923c' },
  { name: 'Car', value: 14000, start: 27000, wobble: 0, color: '#fbbf24' },
  { name: 'LEGO sets', value: 12000, start: 3500, wobble: 0.04, color: '#f472b6' },
  { name: 'Checking', value: 8000, start: 5000, wobble: 0.12, color: '#a78bfa' },
];

export const LOAN = 102000;
export const LOAN_START = 150000; // ten years ago
export const YEARS = { from: 2016, to: 2026 };

// Output of backend/src/application/services/financing-scenario-calculator.ts for these inputs.
export const FINANCING = {
  inputs: {
    purchasePrice: 20000,
    customDownPayment: 8000,
    emergencyReserve: 20000,
    monthlyAvailableAmount: 700,
    loanRatePercent: 5,
    insuranceFeePercent: 0,
    loanDurationMonths: 36,
    loanSetupFee: 0,
    savings: 38000,
    annualReturnPercent: 2,
  },
  options: [
    { type: 'CASH', title: 'Pay cash', savingsLeft: 18000, cost: 0, reserveBreach: true },
    { type: 'CUSTOM_DOWN_PAYMENT', title: 'Part cash, part loan', savingsLeft: 30000, cost: 947, reserveBreach: false },
    { type: 'FULL', title: 'Full loan', savingsLeft: 38000, cost: 1579, reserveBreach: false },
  ],
};

export const totalAssets = () => ASSETS.reduce((sum, a) => sum + a.value, 0);
export const netWorth = () => totalAssets() - LOAN;

/** Value of an asset at `x`, from 0 (ten years ago) to 1 (today). Exact at both ends. */
export function valueAt(asset, x) {
  const base = asset.start + (asset.value - asset.start) * x ** 1.35;
  const envelope = Math.sin(Math.PI * x);
  return base * (1 + asset.wobble * envelope * Math.sin(x * 17 + asset.value));
}
