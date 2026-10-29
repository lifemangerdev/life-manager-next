'use client';
import ErrorView from './error';

/** The same, for a crash in the page's outer layout (it has to bring its own <html> / <body>). */
export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <ErrorView {...props} />
      </body>
    </html>
  );
}
