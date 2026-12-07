'use client';

import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export function VerifiedBanner() {
  const searchParams = useSearchParams();
  const verified = searchParams.get('verified');

  if (!verified) return null;

  return (
    <Alert data-testid="email-verified-banner">
      <CheckCircle2 className="size-4" />
      <AlertTitle>
        {verified === 'recovery' ? 'Password recovery session verified' : 'Email verified'}
      </AlertTitle>
      <AlertDescription className="text-xs">
        Your Supabase SSR session is active and your organization memberships are loaded below.
      </AlertDescription>
    </Alert>
  );
}
