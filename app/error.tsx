'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="container" style={{ textAlign: 'center', padding: '80px 16px' }}>
      <h1>Something went wrong</h1>
      <p className="muted">Please try again. If it keeps happening, tell us from the Contact page.</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}><button className="btn" onClick={reset}>Try again</button><a className="btn ghost" href="/">Home page</a></div>
    </main>
  );
}
