"use client";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="wrap center-page">
      <div>
        <p className="code">Something went wrong</p>
        <h1>That didn&rsquo;t work</h1>
        <p>An unexpected error stopped this page. Your bill wasn&rsquo;t sent or saved. Try again, or reload the page.</p>
        <button type="button" className="btn btn--primary" onClick={() => retry()}>
          Try again
        </button>
      </div>
    </div>
  );
}
