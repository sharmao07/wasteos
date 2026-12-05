'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <AlertTriangle className="size-4" />
            <span>Something went wrong</span>
          </CardTitle>
          <CardDescription>
            WasteOS encountered an unexpected error while rendering this view.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="rounded-md bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
            {error.message || 'Unknown application error'}
          </p>
          <Button onClick={reset} variant="outline" className="w-fit">
            <RotateCcw data-icon="inline-start" />
            Try again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
