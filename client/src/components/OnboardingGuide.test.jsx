import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OnboardingGuide, { STEPS } from './OnboardingGuide.jsx';

function renderGuide(open = true) {
  const onDismiss = vi.fn();
  const view = render(
    <>
      <div data-tour="metric">metric</div>
      <div data-tour="pitch">pitch</div>
      <div data-tour="panel">panel</div>
      <OnboardingGuide open={open} onDismiss={onDismiss} />
    </>,
  );
  return { onDismiss, ...view };
}

describe('OnboardingGuide', () => {
  it('renders nothing when closed', () => {
    renderGuide(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('walks through 3 steps, highlighting the element each one describes', async () => {
    const { onDismiss } = renderGuide();

    expect(screen.getByRole('dialog', { name: 'Pick an action' })).toHaveTextContent('Step 1 of 3');
    expect(screen.getByText('metric')).toHaveClass('tour-highlight');
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('dialog', { name: 'Read the pitch' })).toBeInTheDocument();
    expect(screen.getByText('pitch')).toHaveClass('tour-highlight');
    expect(screen.getByText('metric')).not.toHaveClass('tour-highlight');

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog', { name: 'Pick an action' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    const last = screen.getByRole('dialog', { name: 'Dig into a zone' });
    expect(last).toHaveTextContent(/simulated demo data/);

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('can be skipped, or closed with Esc', async () => {
    const { onDismiss } = renderGuide();

    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await userEvent.keyboard('{Escape}');
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it('has exactly three steps', () => {
    expect(STEPS.map((step) => step.target)).toEqual(['metric', 'pitch', 'panel']);
  });
});
