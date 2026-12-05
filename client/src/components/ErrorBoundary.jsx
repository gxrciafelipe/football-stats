import { Component } from 'react';
import { reportError } from '../utils/reportError.js';

/**
 * Catches errors thrown while rendering anything inside it, so a bug shows a friendly
 * message with a reload button instead of a blank page (NFR-4), and reports the error
 * to the server log. React only offers this through a class component.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    reportError(error, 'boundary');
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="app">
        <div className="status status--error crash" role="alert">
          <h1>Something went wrong</h1>
          <p>The page hit an unexpected error and has been reported. Reloading usually fixes it.</p>
          <button type="button" className="button" onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </div>
      </div>
    );
  }
}
