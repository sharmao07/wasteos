'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Lock, Plus } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { canManageOrganization } from '@/lib/lifecycle';
import { createClient } from '@/lib/supabase/client';
import type { FacilityLocation, Membership, Profile } from '@/lib/types';

const ProfileSchema = z.object({
  displayName: z.string().min(2, 'Display name must be at least 2 characters.').max(80),
});

const LocationSchema = z.object({
  name: z.string().min(2, 'Building name is required.').max(80),
  buildingCode: z.string().min(2, 'Code is required.').max(20),
  zoneNotes: z.string().max(240).optional(),
});

type ProfileValues = z.infer<typeof ProfileSchema>;
type LocationValues = z.infer<typeof LocationSchema>;

export function SettingsForms({
  profile,
  activeMembership,
  locations,
}: {
  profile: Profile;
  activeMembership: Membership | null;
  locations: FacilityLocation[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [addingLocation, setAddingLocation] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(ProfileSchema),
    defaultValues: { displayName: profile.displayName },
  });

  const locationForm = useForm<LocationValues>({
    resolver: zodResolver(LocationSchema),
    defaultValues: { name: '', buildingCode: '', zoneNotes: '' },
  });

  const isOrgAdmin = activeMembership ? canManageOrganization(activeMembership.role) : false;

  async function onUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (newPassword.length < 8) {
      setMessage({ kind: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      setMessage({ kind: 'err', text: 'Supabase is not configured.' });
      return;
    }
    setUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setMessage({ kind: 'err', text: error.message });
        return;
      }
      setNewPassword('');
      setMessage({ kind: 'ok', text: 'Password updated successfully.' });
    } finally {
      setUpdatingPassword(false);
    }
  }

  async function onSaveProfile(values: ProfileValues) {
    setMessage(null);
    setSavingProfile(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: 'err', text: data.error ?? 'Failed to update profile.' });
        return;
      }
      setMessage({ kind: 'ok', text: 'Profile display name updated.' });
      router.refresh();
    } catch {
      setMessage({ kind: 'err', text: 'Network error saving profile.' });
    } finally {
      setSavingProfile(false);
    }
  }

  async function onAddLocation(values: LocationValues) {
    if (!activeMembership) return;
    setMessage(null);
    setAddingLocation(true);
    try {
      const res = await fetch('/api/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: activeMembership.orgId,
          ...values,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: 'err', text: data.error ?? 'Failed to add location.' });
        return;
      }
      locationForm.reset();
      setMessage({ kind: 'ok', text: `Added location ${data.location?.building_code ?? ''}.` });
      router.refresh();
    } catch {
      setMessage({ kind: 'err', text: 'Network error creating location.' });
    } finally {
      setAddingLocation(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {message && (
        <Alert variant={message.kind === 'err' ? 'destructive' : 'default'}>
          {message.kind === 'err' ? <AlertCircle className="size-4" /> : <CheckCircle2 className="size-4" />}
          <AlertTitle>{message.kind === 'err' ? 'Error' : 'Saved'}</AlertTitle>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Profile Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account Profile</CardTitle>
            <CardDescription>
              Update your profile display name. Account identifiers are managed by Supabase Auth.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="flex flex-col gap-4">
              <FieldGroup>
                <Field data-disabled>
                  <FieldLabel htmlFor="settings-email">Account email</FieldLabel>
                  <Input id="settings-email" value={profile.email} disabled />
                </Field>

                <Field data-invalid={Boolean(profileForm.formState.errors.displayName)}>
                  <FieldLabel htmlFor="settings-display-name">Display name</FieldLabel>
                  <Input
                    id="settings-display-name"
                    autoComplete="name"
                    aria-invalid={Boolean(profileForm.formState.errors.displayName)}
                    {...profileForm.register('displayName')}
                  />
                  {profileForm.formState.errors.displayName && (
                    <FieldError>{profileForm.formState.errors.displayName.message}</FieldError>
                  )}
                </Field>
              </FieldGroup>

              <Button type="submit" disabled={savingProfile} className="w-fit">
                {savingProfile ? 'Saving...' : 'Save profile'}
              </Button>
            </form>

            <form onSubmit={onUpdatePassword} className="mt-6 flex flex-col gap-3 border-t border-border pt-5">
              <Field>
                <FieldLabel htmlFor="settings-new-password">New password</FieldLabel>
                <Input
                  id="settings-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </Field>
              <Button type="submit" variant="outline" disabled={updatingPassword} className="w-fit">
                {updatingPassword ? 'Updating...' : 'Update password'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Organization Role Security Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="size-4 text-primary" />
              <span>Workspace Membership &amp; Role</span>
            </CardTitle>
            <CardDescription>
              Roles are enforced server-side and via PostgreSQL triggers. Users cannot promote themselves.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {activeMembership ? (
              <>
                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2">
                  <span className="text-muted-foreground">Organization</span>
                  <span className="font-medium text-foreground">
                    {activeMembership.organization?.name ?? activeMembership.orgId}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2">
                  <span className="text-muted-foreground">Verified Role</span>
                  <Badge variant="secondary" className="font-mono">
                    {activeMembership.role}
                  </Badge>
                </div>
              </>
            ) : (
              <p className="text-muted-foreground">No active organization membership found.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Organization Locations */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Facility Locations</CardTitle>
          <CardDescription>
            Buildings and collection points belonging to your active organization.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {locations.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Building / Location</TableHead>
                  <TableHead>Zone Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {locations.map((loc) => (
                  <TableRow key={loc.id}>
                    <TableCell className="font-mono text-xs">{loc.buildingCode}</TableCell>
                    <TableCell className="font-medium">{loc.name}</TableCell>
                    <TableCell className="text-muted-foreground">{loc.zoneNotes ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">
              No locations registered yet for this organization.
            </p>
          )}

          {isOrgAdmin && activeMembership && (
            <form
              onSubmit={locationForm.handleSubmit(onAddLocation)}
              className="flex flex-col gap-4 rounded-lg border bg-muted/30 p-4"
            >
              <p className="text-sm font-medium text-foreground">Add facility location (Admin only)</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field data-invalid={Boolean(locationForm.formState.errors.buildingCode)}>
                  <FieldLabel htmlFor="loc-code">Building code</FieldLabel>
                  <Input
                    id="loc-code"
                    placeholder="ENG-02"
                    aria-invalid={Boolean(locationForm.formState.errors.buildingCode)}
                    {...locationForm.register('buildingCode')}
                  />
                  {locationForm.formState.errors.buildingCode && (
                    <FieldError>{locationForm.formState.errors.buildingCode.message}</FieldError>
                  )}
                </Field>

                <Field data-invalid={Boolean(locationForm.formState.errors.name)}>
                  <FieldLabel htmlFor="loc-name">Location name</FieldLabel>
                  <Input
                    id="loc-name"
                    placeholder="Materials Lab"
                    aria-invalid={Boolean(locationForm.formState.errors.name)}
                    {...locationForm.register('name')}
                  />
                  {locationForm.formState.errors.name && (
                    <FieldError>{locationForm.formState.errors.name.message}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="loc-notes">Zone notes</FieldLabel>
                  <Input id="loc-notes" placeholder="West loading bay" {...locationForm.register('zoneNotes')} />
                </Field>
              </div>
              <Button type="submit" size="sm" disabled={addingLocation} className="w-fit">
                <Plus data-icon="inline-start" />
                <span>{addingLocation ? 'Adding...' : 'Add location'}</span>
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
