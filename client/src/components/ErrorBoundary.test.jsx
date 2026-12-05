import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ErrorBoundary from './ErrorBoundary.jsx';
import * as reporting from '../utils/reportError.js';

function Broken() {
  throw new Error('render failed');
}

describe('ErrorBoundary', () => {
  it('renders its children when nothing fails', () => {
    render(
      <ErrorBoundary>
        <p>All good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('All good')).toBeInTheDocument();
  });

  it('shows a friendly message and reports the error instead of a blank page', () => {
    const report = vi.spyOn(reporting, 'reportError').mockReturnValue(true);
    vi.spyOn(console, 'error').mockImplementation(() => {}); // React logs caught errors too

    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument();
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'render failed' }),
      'boundary',
    );
    vi.restoreAllMocks();
  });
});
