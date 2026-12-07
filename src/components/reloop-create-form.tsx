'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Lock, Recycle, ScanLine } from 'lucide-react';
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
import type { FacilityLocation, Organization, RouteType } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface EligibleScanItem {
  id: string;
  title: string;
  materialKey: string;
  materials: string[];
  finalCategory: string;
  condition: string;
  confidence: number;
  estimatedWeightKg: number;
  recommendationSummary: string | null;
  locationId: string | null;
  currentStatus: string;
  signedImageUrl: string | null;
  createdAt: string;
}

interface ReloopCreateFormProps {
  authenticated: boolean;
  activeOrganization: Organization | null;
  locations: FacilityLocation[];
  eligibleItems: EligibleScanItem[];
}

export function ReloopCreateForm({
  authenticated,
  activeOrganization,
  locations,
  eligibleItems,
}: ReloopCreateFormProps) {
  const router = useRouter();
  const [selectedItemId, setSelectedItemId] = useState<string>(eligibleItems[0]?.id ?? '');
  const selectedItem = useMemo(
    () => eligibleItems.find((i) => i.id === selectedItemId) ?? eligibleItems[0] ?? null,
    [eligibleItems, selectedItemId]
  );

  const [routeType, setRouteType] = useState<RouteType>(
    selectedItem?.finalCategory === 'e_waste' ? 'repair' : 'reuse'
  );
  const [title, setTitle] = useState(selectedItem?.title ?? '');
  const [description, setDescription] = useState('');
  const [itemCondition, setItemCondition] = useState(selectedItem?.condition ?? 'used');
  const [quantity, setQuantity] = useState('1');
  const [pickupLocationId, setPickupLocationId] = useState(
    selectedItem?.locationId ?? locations[0]?.id ?? ''
  );
  const [pickupWindow, setPickupWindow] = useState('Weekdays 9:00 AM - 5:00 PM');
  const [isCrossOrgOpen, setIsCrossOrgOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleSelectItem(item: EligibleScanItem) {
    setSelectedItemId(item.id);
    setTitle(item.title);
    setItemCondition(item.condition);
    setPickupLocationId(item.locationId ?? locations[0]?.id ?? '');
    if (item.finalCategory === 'e_waste') setRouteType('repair');
    else if (item.finalCategory === 'reusable_donatable') setRouteType('donate');
    else setRouteType('recycle');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/reloop/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: selectedItem.id,
          routeType,
          title,
          description: description || undefined,
          itemCondition,
          quantity: Number(quantity) || 1,
          pickupLocationId: pickupLocationId || null,
          pickupWindow: pickupWindow || undefined,
          isCrossOrgOpen,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Failed to publish recovery listing.');
        return;
      }

      router.push(`/reloop/${data.listingId}`);
      router.refresh();
    } catch {
      setErrorMsg('Network error while publishing listing.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Create Recovery Listing
          </h1>
          <p className="text-sm text-muted-foreground">
            Publish an eligible scanned item from {activeOrganization?.name ?? 'your workspace'} to ReLoop.
          </p>
        </div>
        <Button render={<Link href="/reloop" />} variant="outline" size="sm">
          <ArrowLeft className="size-4" />
          <span>Back to ReLoop</span>
        </Button>
      </div>

      {!authenticated ? (
        <Alert>
          <Lock className="size-4" />
          <AlertTitle>Sign in required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span>Sign in on /login to list eligible scanned items from your organization.</span>
            <Button render={<Link href="/login" />} size="sm">
              Sign in
            </Button>
          </AlertDescription>
        </Alert>
      ) : eligibleItems.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ScanLine className="size-4 text-primary" />
              <span>No eligible scanned items ready to list</span>
            </CardTitle>
            <CardDescription>
              Only saved scans in <code>scanned</code> status (non-hazardous, not already listed or disposed) can be published to ReLoop.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button render={<Link href="/scan" />}>
              <ScanLine className="size-4" />
              <span>Go to AI Scanner</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Select Eligible Scan */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">1. Select Eligible Scan</CardTitle>
              <CardDescription>
                Showing saved scans in {activeOrganization?.name}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {eligibleItems.map((item) => {
                const active = selectedItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`eligible-scan-${item.id}`}
                    onClick={() => handleSelectItem(item)}
                    className={cn(
                      'flex items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                      active ? 'border-primary bg-accent/30 ring-2 ring-primary/20' : 'hover:bg-muted/40'
                    )}
                  >
                    {item.signedImageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.signedImageUrl}
                        alt={item.title}
                        className="size-14 shrink-0 rounded object-cover"
                      />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate text-sm font-medium text-foreground">{item.title}</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {item.finalCategory}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {item.currentStatus}
                        </Badge>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Materials: {item.materials.join(', ')} • Est {item.estimatedWeightKg.toFixed(2)} kg
                      </span>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Right: Listing Details Form */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Recycle className="size-4 text-primary" />
                <span>2. Recovery Route &amp; Pickup Details</span>
              </CardTitle>
              <CardDescription>
                Publishing transitions the item from <code>scanned</code> to <code>listed</code> atomically.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {errorMsg && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="size-4" />
                  <AlertTitle>Unable to publish</AlertTitle>
                  <AlertDescription>{errorMsg}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="listing-route">Recovery Route</FieldLabel>
                    <Select value={routeType} onValueChange={(v) => setRouteType((v as RouteType) ?? 'reuse')}>
                      <SelectTrigger id="listing-route">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="reuse">Reuse</SelectItem>
                          <SelectItem value="repair">Repair / Refurbish</SelectItem>
                          <SelectItem value="donate">Donation</SelectItem>
                          <SelectItem value="resale">Resale</SelectItem>
                          <SelectItem value="recycle">Certified Material Recycling</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="listing-title">Listing Title</FieldLabel>
                    <Input
                      id="listing-title"
                      required
                      minLength={3}
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="listing-description">Description</FieldLabel>
                    <Textarea
                      id="listing-description"
                      rows={3}
                      placeholder="Include model details, completeness, or handling notes..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="listing-condition">Item Condition</FieldLabel>
                      <Input
                        id="listing-condition"
                        required
                        value={itemCondition}
                        onChange={(e) => setItemCondition(e.target.value)}
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="listing-quantity">Quantity</FieldLabel>
                      <Input
                        id="listing-quantity"
                        type="number"
                        min={1}
                        max={1000}
                        required
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                      />
                    </Field>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="listing-location">Collection Location</FieldLabel>
                      <Select value={pickupLocationId} onValueChange={(v) => setPickupLocationId(v ?? '')}>
                        <SelectTrigger id="listing-location">
                          <SelectValue placeholder="Select authorized location" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {locations.map((loc) => (
                              <SelectItem key={loc.id} value={loc.id}>
                                {loc.name} ({loc.buildingCode})
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="listing-window">Pickup Window</FieldLabel>
                      <Input
                        id="listing-window"
                        value={pickupWindow}
                        onChange={(e) => setPickupWindow(e.target.value)}
                      />
                    </Field>
                  </div>

                  <Field>
                    <label className="flex items-start gap-2.5 rounded-md border p-3 text-xs">
                      <input
                        type="checkbox"
                        checked={isCrossOrgOpen}
                        onChange={(e) => setIsCrossOrgOpen(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">
                          Allow verified external recovery partners to discover and claim
                        </span>
                        <FieldDescription>
                          Exact pickup building and notes remain hidden from external partners until claimed.
                        </FieldDescription>
                      </span>
                    </label>
                  </Field>
                </FieldGroup>

                <Button type="submit" disabled={submitting} data-testid="publish-listing-btn">
                  {submitting ? 'Publishing...' : 'Review & Publish Listing'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
