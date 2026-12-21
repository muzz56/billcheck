import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap center-page">
      <div>
        <p className="code">404 · page not found</p>
        <h1>This line isn&rsquo;t on the bill</h1>
        <p>The page you were looking for doesn&rsquo;t exist or has moved.</p>
        <Link className="btn btn--primary" href="/">
          Check a bill
        </Link>
      </div>
    </div>
  );
}
