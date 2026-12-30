import { Component, type ReactNode } from 'react'

/** Keeps one broken page, or a file that failed to download, from blanking the whole site. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="wrap section">
        <h1>This page did not load</h1>
        <p>Your bag and account are safe. Reload to try again.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Reload</button>
      </div>
    )
  }
}
