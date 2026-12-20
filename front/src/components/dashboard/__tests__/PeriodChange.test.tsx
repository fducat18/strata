import { render, screen } from '@testing-library/react';
import Decimal from 'decimal.js';
import { vi } from 'vitest';

const locale = vi.hoisted(() => ({ value: 'en-US' }));
vi.mock('@/stores/settingsStore', () => ({ useLocale: () => locale.value }));

import { PeriodChange } from '../PeriodChange';

const DATE = '2026-11-18T12:00:00.000Z';

function renderChange(current: string | null, reference: number) {
  return render(<PeriodChange current={current} reference={new Decimal(reference)} date={DATE} currency="EUR" />);
}

describe('PeriodChange', () => {
  beforeEach(() => { locale.value = 'en-US'; });

  it('shows a rise in green with the reference date', () => {
    renderChange('102400', 100000);
    const value = screen.getByText(/2\.4%/);
    expect(value).toHaveTextContent('Up ↑ 2.4%');
    expect(value).toHaveClass('text-green-600');
    expect(value.closest('p')).toHaveTextContent('vs Nov 18, 2026');
    expect(value.closest('p')).toHaveAttribute('title', '+€2,400 since Nov 18, 2026');
  });

  it('shows a fall in red without a minus sign next to the arrow', () => {
    renderChange('99200', 100000);
    const value = screen.getByText(/0\.8%/);
    expect(value).toHaveTextContent('Down ↓ 0.8%');
    expect(value).toHaveClass('text-red-600');
    expect(value.closest('p')).toHaveAttribute('title', '−€800 since Nov 18, 2026');
  });

  it.each(['100000', '100040', '99960'])('is neutral when %s rounds to no change', (current) => {
    renderChange(current, 100000);
    const value = screen.getByText('0.0%');
    expect(value).not.toHaveClass('text-green-600');
    expect(value).not.toHaveClass('text-red-600');
  });

  it('follows the user locale', () => {
    locale.value = 'fr-FR';
    renderChange('102400', 100000);
    expect(screen.getByText(/2,4\s%/)).toBeInTheDocument();
    expect(screen.getByText(/18 nov\. 2026/)).toBeInTheDocument();
  });

  it.each([['100', 0], ['100', -5], [null, 100]])('renders nothing for %s against %s', (current, reference) => {
    const { container } = renderChange(current, reference);
    expect(container).toBeEmptyDOMElement();
  });
});
