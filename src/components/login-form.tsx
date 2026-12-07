'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, KeyRound, ShieldAlert, UserCheck } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DEMO_PERSONA_SPECS } from '@/lib/demo-data';
import type { IntegrationStatus } from '@/lib/env';
import { createClient } from '@/lib/supabase/client';

const LoginFormSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

const SignupFormSchema = z.object({
  displayName: z.string().min(2, 'Display name must be at least 2 characters.').max(80),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

type LoginValues = z.infer<typeof LoginFormSchema>;
type SignupValues = z.infer<typeof SignupFormSchema>;

export function LoginForm({ status }: { status: IntegrationStatus }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const authErrorCode = searchParams.get('auth_error');
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverInfo, setServerInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const authErrorMessage =
    authErrorCode === 'missing_token'
      ? 'The confirmation link is missing a verification token. Request a new confirmation email below.'
      : authErrorCode === 'invalid_or_expired'
        ? 'That confirmation link is invalid, expired, or was already used. Sign in below or resend a confirmation email.'
        : authErrorCode === 'service_unavailable'
          ? 'Authentication service is temporarily unavailable.'
          : null;

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(LoginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const signupForm = useForm<SignupValues>({
    resolver: zodResolver(SignupFormSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  });

  async function onResetPassword() {
    setServerError(null);
    setServerInfo(null);
    const email = loginForm.getValues('email').trim();
    if (!email || !email.includes('@')) {
      setServerError('Enter your account email above before requesting a password reset.');
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      setServerError('Supabase is not configured.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/confirm?next=/dashboard`,
      });
      if (error) {
        setServerError(error.message);
        return;
      }
      setServerInfo('If that email is registered, a password reset link has been sent.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onResendConfirmation() {
    setServerError(null);
    setServerInfo(null);
    const email = (loginForm.getValues('email') || signupForm.getValues('email')).trim();
    if (!email || !email.includes('@')) {
      setServerError('Enter your email address in the Email field above, then click Resend confirmation.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? 'Unable to resend confirmation email.');
        return;
      }
      setServerInfo('Confirmation email sent. Check your inbox and click the verification link.');
    } catch {
      setServerError('Network error while resending confirmation email.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onLogin(values: LoginValues) {
    setServerError(null);
    setServerInfo(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? 'Sign in failed.');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setServerError('Network error while signing in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onSignup(values: SignupValues) {
    setServerError(null);
    setServerInfo(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? 'Registration failed.');
        return;
      }
      if (data.needsEmailVerification) {
        setServerInfo(
          'Account created. Check your inbox (and spam folder) for the confirmation link—clicking it will verify your email and take you to the dashboard.'
        );
      } else {
        router.push('/dashboard');
        router.refresh();
      }
    } catch {
      setServerError('Network error while registering.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onDemoPersona(personaKey: 'student' | 'partner' | 'org_admin') {
    setServerError(null);
    setServerInfo(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona: personaKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? 'Demo login unavailable.');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setServerError('Network error during demo authentication.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="size-4 text-primary" />
            <span>Supabase Authentication</span>
          </CardTitle>
          <CardDescription>
            Sign in or create an account backed by Supabase Auth and PostgreSQL Row Level Security.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!status.supabasePublicConfigured && (
            <Alert variant="destructive">
              <ShieldAlert className="size-4" />
              <AlertTitle>Supabase environment variables missing</AlertTitle>
              <AlertDescription>
                Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code>.env.local</code> to enable
                live sign-in.
              </AlertDescription>
            </Alert>
          )}

          {authErrorMessage && !serverError && (
            <Alert variant="destructive" data-testid="auth-callback-error">
              <AlertCircle className="size-4" />
              <AlertTitle>Email verification could not be completed</AlertTitle>
              <AlertDescription className="flex flex-col gap-2 text-xs">
                <span>{authErrorMessage}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={submitting || !status.supabasePublicConfigured}
                  onClick={onResendConfirmation}
                  className="w-fit"
                >
                  Resend confirmation email
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {serverError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>Authentication notice</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          {serverInfo && (
            <Alert>
              <CheckCircle2 className="size-4" />
              <AlertTitle>Success</AlertTitle>
              <AlertDescription>{serverInfo}</AlertDescription>
            </Alert>
          )}

          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin" className="pt-4">
              <form onSubmit={loginForm.handleSubmit(onLogin)} className="flex flex-col gap-4">
                <FieldGroup>
                  <Field data-invalid={Boolean(loginForm.formState.errors.email)}>
                    <FieldLabel htmlFor="login-email">Email</FieldLabel>
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@organization.edu"
                      aria-invalid={Boolean(loginForm.formState.errors.email)}
                      {...loginForm.register('email')}
                    />
                    {loginForm.formState.errors.email && (
                      <FieldError>{loginForm.formState.errors.email.message}</FieldError>
                    )}
                  </Field>

                  <Field data-invalid={Boolean(loginForm.formState.errors.password)}>
                    <FieldLabel htmlFor="login-password">Password</FieldLabel>
                    <Input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      aria-invalid={Boolean(loginForm.formState.errors.password)}
                      {...loginForm.register('password')}
                    />
                    {loginForm.formState.errors.password && (
                      <FieldError>{loginForm.formState.errors.password.message}</FieldError>
                    )}
                  </Field>
                </FieldGroup>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button type="submit" disabled={submitting || !status.supabasePublicConfigured}>
                    {submitting ? 'Signing in...' : 'Sign in'}
                  </Button>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    disabled={submitting || !status.supabasePublicConfigured}
                    onClick={onResetPassword}
                  >
                    Forgot password?
                  </Button>
                </div>
              </form>
            </TabsContent>

            <TabsContent value="signup" className="pt-4">
              <form onSubmit={signupForm.handleSubmit(onSignup)} className="flex flex-col gap-4">
                <FieldGroup>
                  <Field data-invalid={Boolean(signupForm.formState.errors.displayName)}>
                    <FieldLabel htmlFor="signup-name">Display name</FieldLabel>
                    <Input
                      id="signup-name"
                      type="text"
                      placeholder="Maya Lin"
                      aria-invalid={Boolean(signupForm.formState.errors.displayName)}
                      {...signupForm.register('displayName')}
                    />
                    {signupForm.formState.errors.displayName && (
                      <FieldError>{signupForm.formState.errors.displayName.message}</FieldError>
                    )}
                  </Field>

                  <Field data-invalid={Boolean(signupForm.formState.errors.email)}>
                    <FieldLabel htmlFor="signup-email">Email</FieldLabel>
                    <Input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@organization.edu"
                      aria-invalid={Boolean(signupForm.formState.errors.email)}
                      {...signupForm.register('email')}
                    />
                    {signupForm.formState.errors.email && (
                      <FieldError>{signupForm.formState.errors.email.message}</FieldError>
                    )}
                  </Field>

                  <Field data-invalid={Boolean(signupForm.formState.errors.password)}>
                    <FieldLabel htmlFor="signup-password">Password</FieldLabel>
                    <Input
                      id="signup-password"
                      type="password"
                      autoComplete="new-password"
                      aria-invalid={Boolean(signupForm.formState.errors.password)}
                      {...signupForm.register('password')}
                    />
                    <FieldDescription>Minimum 8 characters. Assigned standard student role.</FieldDescription>
                    {signupForm.formState.errors.password && (
                      <FieldError>{signupForm.formState.errors.password.message}</FieldError>
                    )}
                  </Field>
                </FieldGroup>

                <Button type="submit" disabled={submitting || !status.supabasePublicConfigured}>
                  {submitting ? 'Creating account...' : 'Create account'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Real-Session Seeded Demo Personas */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserCheck className="size-4 text-primary" />
              <span>Seeded Demo Personas</span>
            </CardTitle>
            <Badge variant={status.demoModeEnabled ? 'secondary' : 'outline'}>
              {status.demoModeEnabled ? 'Demo mode enabled' : 'Requires provisioning'}
            </Badge>
          </div>
          <CardDescription>
            Demo access uses dedicated server-authenticated Supabase accounts rather than client-side role overrides.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {DEMO_PERSONA_SPECS.map((persona) => {
            const provisioned = status.demoPersonasProvisioned[persona.key];
            const ready = status.supabasePublicConfigured && status.demoModeEnabled && provisioned;
            return (
              <div
                key={persona.key}
                className="flex flex-col gap-2 rounded-sm border bg-muted/40 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{persona.label}</span>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {persona.role}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{persona.description}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!ready || submitting}
                  onClick={() => onDemoPersona(persona.key)}
                >
                  {ready ? 'Sign in as demo' : 'Not configured'}
                </Button>
              </div>
            );
          })}

          {(!status.demoModeEnabled || !status.supabasePublicConfigured) && (
            <Alert>
              <AlertTitle>External configuration required for demo accounts</AlertTitle>
              <AlertDescription className="break-words text-xs leading-relaxed">
                To enable 1-click demo persona sign-in, provision isolated Supabase Auth users in a
                Supabase project, run <code className="break-all">supabase/migrations/202612070001_wasteos_core.sql</code>,
                and set <code>DEMO_MODE_ENABLED=true</code> with the server-side{' '}
                <code>DEMO_*_EMAIL</code> and <code>DEMO_*_PASSWORD</code> variables in{' '}
                <code>.env.local</code>.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
