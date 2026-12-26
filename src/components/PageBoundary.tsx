import { Component, type ReactNode } from "react";

/** Shown when a page file cannot be downloaded, for example on a lost connection. */
export class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="font-serif text-3xl font-semibold">Stranica se nije učitala</h1>
        <p>Provjerite internet vezu i pokušajte ponovo.</p>
        <button type="button" className="min-h-11 rounded-md bg-primary px-5 text-primary-foreground"
          onClick={() => window.location.reload()}>Pokušaj ponovo</button>
      </main>
    );
  }
}
