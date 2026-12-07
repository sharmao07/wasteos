'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  MapPin,
  ShieldCheck,
  Truck,
  Upload,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { canManageOrganization, canVerifyRecovery } from '@/lib/lifecycle';
import type { MarketplaceListing, MemberRole, RouteType } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface ListingTimelineEvent {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string;
  weightVerifiedKg: number | null;
  createdAt: string;
}

interface ReloopDetailProps {
  listing: MarketplaceListing;
  userId: string;
  userRole: MemberRole | null;
  isOwningOrgMember: boolean;
  scanImageUrl: string | null;
  evidenceUrl: string | null;
  events: ListingTimelineEvent[];
}

const STEPS = ['listed', 'claimed', 'collected', 'recovered'] as const;

export function ReloopDetail({
  listing: initialListing,
  userId,
  userRole,
  isOwningOrgMember,
  scanImageUrl,
  evidenceUrl,
  events,
}: ReloopDetailProps) {
  const router = useRouter();
  const [listing, setListing] = useState(initialListing);
  const [busy, setBusy] = useState(false);
  const [confirmClaim, setConfirmClaim] = useState(false);
  const [collectNote, setCollectNote] = useState('');
  const [weightKg, setWeightKg] = useState(
    initialListing.estimatedWeightKg > 0 ? String(initialListing.estimatedWeightKg) : '1.0'
  );
  const [finalRoute, setFinalRoute] = useState<RouteType>(initialListing.routeType);
  const [completionNotes, setCompletionNotes] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [confirmVerify, setConfirmVerify] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const isPartnerOrAdmin = userRole ? canVerifyRecovery(userRole) : false;
  const isOwningAdmin = isOwningOrgMember && userRole ? canManageOrganization(userRole) : false;
  const isClaimant = listing.claimedBy === userId;
  const canClaim =
    listing.status === 'listed' &&
    isPartnerOrAdmin &&
    (isOwningOrgMember || listing.isCrossOrgOpen);
  const canManageHandover = isClaimant || isOwningAdmin;

  const currentStepIdx = STEPS.indexOf(
    listing.status === 'unavailable' ? 'listed' : listing.status
  );

  async function refreshFromServer() {
    const res = await fetch(`/api/reloop/listings/${listing.id}`);
    if (res.ok) {
      const data = await res.json();
      if (data.listing) setListing(data.listing);
    }
    router.refresh();
  }

  async function handleClaim() {
    setBusy(true);
    setErrorMsg(null);
    setOkMsg(null);
    try {
      const res = await fetch(`/api/reloop/listings/${listing.id}/claim`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Unable to claim listing.');
        return;
      }
      setConfirmClaim(false);
      setOkMsg('Listing claimed. You can now manage collection and recovery verification.');
      await refreshFromServer();
    } catch {
      setErrorMsg('Network error claiming listing.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCollect(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setOkMsg(null);
    try {
      const res = await fetch(`/api/reloop/listings/${listing.id}/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: collectNote || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Unable to mark listing collected.');
        return;
      }
      setOkMsg('Collection recorded. Upload evidence and verified weight to complete recovery.');
      await refreshFromServer();
    } catch {
      setErrorMsg('Network error marking collection.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyRecovery(e: React.FormEvent) {
    e.preventDefault();
    if (!evidenceFile) {
      setErrorMsg('Please attach a recovery evidence photo or PDF receipt.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setOkMsg(null);
    try {
      const formData = new FormData();
      formData.append('weightVerifiedKg', weightKg);
      formData.append('routeType', finalRoute);
      formData.append('completionNotes', completionNotes);
      formData.append('evidence', evidenceFile);

      const res = await fetch(`/api/reloop/listings/${listing.id}/verify`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Recovery verification failed.');
        return;
      }

      setConfirmVerify(false);
      setOkMsg(`Recovery verified (${data.verifiedWeightKg} kg) and recorded to audit ledger.`);
      await refreshFromServer();
    } catch {
      setErrorMsg('Network error verifying recovery.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {listing.title}
            </h1>
            <Badge variant={listing.status === 'recovered' ? 'default' : 'secondary'}>
              {listing.status}
            </Badge>
            <Badge variant="outline" className="font-mono text-xs uppercase">
              {listing.routeType}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {listing.orgName} ({listing.orgRegion}) • Material: {listing.materialKey} • Qty {listing.quantity}
          </p>
        </div>

        <Button render={<Link href="/reloop" />} variant="outline" size="sm">
          <ArrowLeft className="size-4" />
          <span>Back to Marketplace</span>
        </Button>
      </div>

      {/* Stepper */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {STEPS.map((step, idx) => {
              const reached = idx <= currentStepIdx;
              const current = idx === currentStepIdx;
              return (
                <div
                  key={step}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
                    current
                      ? 'border-primary bg-accent/40 font-semibold text-foreground'
                      : reached
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                        : 'text-muted-foreground'
                  )}
                >
                  <CheckCircle2 className={cn('size-4 shrink-0', reached ? 'text-primary' : 'text-muted-foreground/40')} />
                  <span className="capitalize">{step}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {errorMsg && (
        <Alert variant="destructive" data-testid="reloop-detail-error">
          <AlertCircle className="size-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      )}

      {okMsg && (
        <Alert data-testid="reloop-detail-ok">
          <FileCheck2 className="size-4" />
          <AlertTitle>Updated</AlertTitle>
          <AlertDescription>{okMsg}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Listing Info, Images & Timeline */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Listing &amp; Collection Details</CardTitle>
              <CardDescription>
                Private pickup details and photos are restricted by organization RLS and claim status.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              {scanImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={scanImageUrl}
                  alt={listing.title}
                  className="max-h-72 w-full rounded-lg border object-cover"
                />
              )}

              {listing.description && (
                <p className="text-foreground">{listing.description}</p>
              )}

              <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground">Collection Location</span>
                  <span className="flex items-center gap-1 font-medium text-foreground">
                    <MapPin className="size-3.5 text-primary" />
                    {listing.pickupLocationName
                      ? `${listing.pickupLocationName} (${listing.pickupBuildingCode})`
                      : 'Hidden until claimed by an authorized partner'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground">Pickup Window</span>
                  <span className="font-medium text-foreground">
                    {listing.pickupWindow ?? 'Shared after claim'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground">Condition &amp; Quantity</span>
                  <span className="font-medium text-foreground">
                    {listing.itemCondition} • Qty {listing.quantity}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground">Weight Status</span>
                  <span className="font-medium tabular-nums text-foreground">
                    {listing.status === 'recovered' && listing.verifiedWeightKg
                      ? `Verified: ${listing.verifiedWeightKg.toFixed(3)} kg`
                      : `Estimated (unverified): ${listing.estimatedWeightKg.toFixed(3)} kg`}
                  </span>
                </div>
              </div>

              {listing.status === 'recovered' && evidenceUrl && (
                <div className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-950">
                      <ShieldCheck className="size-4 text-emerald-700" />
                      <span>Verified Recovery Evidence</span>
                    </span>
                    <a
                      href={evidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary underline"
                    >
                      Open signed evidence
                    </a>
                  </div>
                  {listing.completionNotes && (
                    <p className="text-emerald-950">{listing.completionNotes}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Activity History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="size-4 text-primary" />
                <span>Append-Only Activity History</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5 text-xs">
              {events.length > 0 ? (
                events.map((ev) => (
                  <div key={ev.id} className="flex items-start justify-between gap-3 rounded-md border p-2.5">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-foreground">
                        {ev.fromStatus ? `${ev.fromStatus} -> ${ev.toStatus}` : ev.toStatus}
                      </span>
                      <span className="text-muted-foreground">{ev.note}</span>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5 text-muted-foreground">
                      {ev.weightVerifiedKg !== null && (
                        <Badge variant="default" className="text-[10px] tabular-nums">
                          {ev.weightVerifiedKg.toFixed(3)} kg
                        </Badge>
                      )}
                      <span>{new Date(ev.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col gap-1 text-muted-foreground">
                  <p>Created: {new Date(listing.createdAt).toLocaleString()}</p>
                  {listing.claimedAt && <p>Claimed: {new Date(listing.claimedAt).toLocaleString()}</p>}
                  {listing.collectedAt && <p>Collected: {new Date(listing.collectedAt).toLocaleString()}</p>}
                  {listing.recoveredAt && <p>Recovered: {new Date(listing.recoveredAt).toLocaleString()}</p>}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Partner / Admin Workflow Panel */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Handover &amp; Verification Workflow</CardTitle>
              <CardDescription>
                Transitions are enforced atomically in PostgreSQL and recorded in <code>status_events</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {listing.status === 'listed' && (
                canClaim ? (
                  confirmClaim ? (
                    <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-3 text-xs">
                      <p className="font-medium text-foreground">
                        Confirm claiming this listing? Competing partner claims will be locked out.
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={handleClaim}
                          data-testid="detail-confirm-claim"
                        >
                          <ClipboardCheck className="size-4" />
                          <span>{busy ? 'Claiming...' : 'Confirm Claim'}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmClaim(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => setConfirmClaim(true)}
                      data-testid="detail-claim-btn"
                    >
                      <ClipboardCheck className="size-4" />
                      <span>Claim for Recovery</span>
                    </Button>
                  )
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Only an authorized recovery partner or organization admin can claim this listing.
                  </p>
                )
              )}

              {listing.status === 'claimed' && (
                canManageHandover ? (
                  <form onSubmit={handleCollect} className="flex flex-col gap-3">
                    <Field>
                      <FieldLabel htmlFor="collect-note">Collection Handover Note</FieldLabel>
                      <Input
                        id="collect-note"
                        placeholder="Picked up from facility dock..."
                        value={collectNote}
                        onChange={(e) => setCollectNote(e.target.value)}
                      />
                      <FieldDescription>
                        Marking collected confirms physical handover only — it does not yet count as verified recovery.
                      </FieldDescription>
                    </Field>
                    <Button type="submit" disabled={busy} data-testid="mark-collected-btn">
                      <Truck className="size-4" />
                      <span>{busy ? 'Updating...' : 'Mark Collected'}</span>
                    </Button>
                  </form>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Claimed by another partner. Only the assigned claimant or an organization admin can record collection.
                  </p>
                )
              )}

              {listing.status === 'collected' && (
                canManageHandover ? (
                  <form onSubmit={handleVerifyRecovery} className="flex flex-col gap-4">
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor="verify-weight">Actual Recovered Weight (kg)</FieldLabel>
                        <Input
                          id="verify-weight"
                          type="number"
                          step="0.001"
                          min="0.001"
                          required
                          value={weightKg}
                          onChange={(e) => setWeightKg(e.target.value)}
                        />
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="verify-route">Final Recovery Route</FieldLabel>
                        <Select value={finalRoute} onValueChange={(v) => setFinalRoute((v as RouteType) ?? listing.routeType)}>
                          <SelectTrigger id="verify-route">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="reuse">Reuse</SelectItem>
                              <SelectItem value="repair">Repair</SelectItem>
                              <SelectItem value="donate">Donation</SelectItem>
                              <SelectItem value="resale">Resale</SelectItem>
                              <SelectItem value="recycle">Certified Recycling</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="verify-notes">Completion Notes</FieldLabel>
                        <Textarea
                          id="verify-notes"
                          required
                          minLength={3}
                          rows={2}
                          placeholder="Weighed on certified scale and transferred for refurbishment..."
                          value={completionNotes}
                          onChange={(e) => setCompletionNotes(e.target.value)}
                        />
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="verify-evidence">Evidence Photo or Receipt (JPEG/PNG/WebP/PDF)</FieldLabel>
                        <Input
                          id="verify-evidence"
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          required
                          onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                        />
                        <FieldDescription>
                          Stored in private bucket <code>recovery-evidence</code> via RLS.
                        </FieldDescription>
                      </Field>
                    </FieldGroup>

                    {!confirmVerify ? (
                      <Button
                        type="button"
                        onClick={() => setConfirmVerify(true)}
                        data-testid="prepare-verify-btn"
                      >
                        <Upload className="size-4" />
                        <span>Review &amp; Verify Recovery</span>
                      </Button>
                    ) : (
                      <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3 text-xs">
                        <p className="font-medium text-foreground">
                          Confirm recording {weightKg} kg as permanently verified recovery?
                        </p>
                        <div className="flex gap-2">
                          <Button type="submit" size="sm" disabled={busy} data-testid="confirm-verify-btn">
                            <ShieldCheck className="size-4" />
                            <span>{busy ? 'Verifying...' : 'Confirm Verified Recovery'}</span>
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmVerify(false)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </form>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Awaiting recovery verification by the assigned partner or organization admin.
                  </p>
                )
              )}

              {listing.status === 'recovered' && (
                <div className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="size-4 text-emerald-700" />
                    <span>Recovery Verified &amp; Immutable</span>
                  </span>
                  <p>
                    {listing.verifiedWeightKg?.toFixed(3)} kg recorded under {listing.routeType}. This terminal state is permanently audited in <code>status_events</code>.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
