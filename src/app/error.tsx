"use client";

import { Button } from "@/components/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-sm text-center">
        <h1 className="text-xl font-bold">This page couldn&apos;t load</h1>
        <p className="mt-2 text-sm text-muted">
          The server ran into a problem. If the demo has been idle for a while, the database may be waking up. Try
          again in a few seconds.
        </p>
        <Button variant="primary" className="mt-6" onClick={reset}>
          Try again
        </Button>
      </div>
    </main>
  );
}
