import { useEffect, useRef, useState } from 'react';

/**
 * The three guide steps. `target` names the page element to highlight, marked in the
 * page with a matching data-tour attribute. `placement: 'top'` moves the card to the top
 * of the screen when the element it describes sits low on the page.
 */
export const STEPS = [
  {
    target: 'metric',
    title: 'Pick an action',
    text: 'Choose what to count: completed passes, shots, tackles won or every touch. The grid and filters next to it narrow things down further.',
  },
  {
    target: 'pitch',
    title: 'Read the pitch',
    text: 'Each zone shows the player with the most of that action there: club badge, name and count. Warmer zones are busier. Every team attacks left to right.',
  },
  {
    target: 'panel',
    placement: 'top',
    title: 'Dig into a zone',
    text: 'Click a zone, or Tab to it and press Enter, to see its top 5 players here. Press Esc to close it.',
    note: 'The clubs are the real 2026 Série A teams, but the players and numbers are simulated demo data.',
  },
];

/**
 * Modal walk-through shown on a first visit (FSB-23). While a step is open, the element
 * it talks about is highlighted above the dimmed page. Skip, Done and Esc all dismiss it.
 */
export default function OnboardingGuide({ open, onDismiss }) {
  const [index, setIndex] = useState(0);
  const primaryRef = useRef(null);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  // Start from step 1 every time the guide opens
  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  // Highlight the element the current step describes
  useEffect(() => {
    if (!open) return undefined;
    const element = document.querySelector(`[data-tour="${step.target}"]`);
    element?.classList.add('tour-highlight');
    element?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    return () => element?.classList.remove('tour-highlight');
  }, [open, step.target]);

  // Keyboard: focus the main button, and Esc closes the guide
  useEffect(() => {
    if (!open) return undefined;
    primaryRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onDismiss();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, index, onDismiss]);

  if (!open) return null;

  // Three layers: the dimmed page (backdrop), the highlighted element lifted above it, and
  // this card above both. The card is not inside the backdrop, so a large highlighted
  // element such as the pitch can never cover its buttons.
  return (
    <>
      <div className="tour-backdrop" aria-hidden="true" />
      <div
        className={`tour${step.placement === 'top' ? ' tour--top' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
      >
        <p className="tour__progress">
          Step {index + 1} of {STEPS.length}
        </p>
        <h2 id="tour-title">{step.title}</h2>
        <p>{step.text}</p>
        {step.note && <p className="tour__note">{step.note}</p>}

        <div className="tour__actions">
          <button type="button" className="button button--ghost" onClick={onDismiss}>
            Skip
          </button>
          <span className="tour__spacer" />
          {index > 0 && (
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setIndex(index - 1)}
            >
              Back
            </button>
          )}
          <button
            ref={primaryRef}
            type="button"
            className="button"
            onClick={last ? onDismiss : () => setIndex(index + 1)}
          >
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </>
  );
}
