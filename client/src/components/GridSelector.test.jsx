import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GridSelector from './GridSelector.jsx';

describe('GridSelector', () => {
  it('offers 6 × 3, 6 × 4 and 12 × 8 and reports the choice', async () => {
    const onChange = vi.fn();
    render(<GridSelector value="6x4" onChange={onChange} narrow={false} />);

    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: '6 × 4' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: '12 × 8' }));
    expect(onChange).toHaveBeenCalledWith('12x8');
  });

  it('disables the 12 × 8 grid on narrow screens', () => {
    render(<GridSelector value="6x4" onChange={() => {}} narrow />);
    expect(screen.getByRole('radio', { name: '12 × 8' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '6 × 3' })).toBeEnabled();
  });
});
