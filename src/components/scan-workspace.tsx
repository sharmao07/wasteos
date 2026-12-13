'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Loader2,
  Lock,
  MapPin,
  Recycle,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { BorderBeam } from '@/components/magic/border-beam';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { SEED_ORGANIZATIONS, SEED_WASTE_RULES } from '@/lib/demo-data';
import { evaluateWasteRules } from '@/lib/rules-engine';
import { BUNDLED_SCAN_SAMPLES, type BundledScanSample } from '@/lib/scan-samples';
import { boxToPercentageRect } from '@/lib/scan-schema';
import type { FacilityLocation, Organization, RuleDecision, RuleDecisionStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface SavedScanItemSummary {
  id: string;
  title: string;
  materialKey: string;
  finalCategory: string;
  confidence: number;
  currentStatus: string;
  requiresHumanReview: boolean;
  locationName: string;
  signedImageUrl: string | null;
  createdAt: string;
}

interface ScanWorkspaceProps {
  authenticated: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
  maxDetectedObjects: number;
  activeOrganization: Organization | null;
  locations: FacilityLocation[];
  initialHistory: SavedScanItemSummary[];
}

function decisionMeta(status: RuleDecisionStatus) {
  switch (status) {
    case 'accepted':
      return {
        label: 'Accepted',
        badgeVariant: 'default' as const,
        boxClass: 'border-emerald-700 bg-emerald-600/15',
        pillClass: 'bg-emerald-800 text-white',
        Icon: CheckCircle2,
      };
    case 'rejected':
      return {
        label: 'Rejected',
        badgeVariant: 'destructive' as const,
        boxClass: 'border-red-700 bg-red-600/15',
        pillClass: 'bg-red-700 text-white',
        Icon: XCircle,
      };
    case 'requires_clarification':
      return {
        label: 'Requires clarification',
        badgeVariant: 'secondary' as const,
        boxClass: 'border-amber-600 bg-amber-500/20',
        pillClass: 'bg-amber-700 text-white',
        Icon: HelpCircle,
      };
    case 'manual_review_needed':
      return {
        label: 'Manual review needed',
        badgeVariant: 'outline' as const,
        boxClass: 'border-amber-700 bg-amber-500/15',
        pillClass: 'bg-amber-800 text-white',
        Icon: AlertTriangle,
      };
  }
}

export function ScanWorkspace({
  authenticated,
  geminiConfigured,
  geminiModel,
  maxDetectedObjects,
  activeOrganization,
  locations,
  initialHistory,
}: ScanWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activeSample, setActiveSample] = useState<BundledScanSample | null>(null);
  const [selectedLocationId, setSelectedLocationId] = useState<string>(locations[0]?.id ?? '');

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSourceMode, setScanSourceMode] = useState<'gemini_live' | 'sample_preview' | null>(null);
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [noObjectsDetected, setNoObjectsDetected] = useState(false);

  const [decisions, setDecisions] = useState<RuleDecision[]>([]);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [clarifications, setClarifications] = useState<
    Record<string, { isCleanAfterRinse?: boolean; powersOn?: boolean }>
  >({});

  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedScanItemSummary[]>(initialHistory);

  const effectiveOrg = activeOrganization ?? SEED_ORGANIZATIONS[0];
  const selectedDecision = useMemo(
    () => decisions.find((d) => d.detected.id === selectedObjectId) ?? decisions[0] ?? null,
    [decisions, selectedObjectId]
  );

  function resetResults() {
    setDecisions([]);
    setSelectedObjectId(null);
    setClarifications({});
    setScanError(null);
    setSavedNotice(null);
    setNoObjectsDetected(false);
    setScanSourceMode(null);
    setUsedModel(null);
    setLatencyMs(null);
  }

  function handleLocalFileSelected(file: File | undefined) {
    if (!file) return;
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setActiveSample(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    resetResults();
  }

  function handleSelectSample(sample: BundledScanSample) {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setActiveSample(sample);
    setPreviewUrl(sample.imageUrl);
    resetResults();
  }

  async function resolveFileForLiveScan(): Promise<File | null> {
    if (selectedFile) return selectedFile;
    if (!activeSample) return null;

    const res = await fetch(activeSample.imageUrl);
    const blob = await res.blob();
    return new File([blob], activeSample.filename, { type: blob.type || 'image/jpeg' });
  }

  async function handleRunLiveGeminiScan() {
    if (!authenticated || !activeOrganization) {
      setScanError('Sign in on /login before running live AI scans against your organization rules.');
      return;
    }

    setScanning(true);
    setScanError(null);
    setSavedNotice(null);
    setNoObjectsDetected(false);

    try {
      const fileToScan = await resolveFileForLiveScan();
      if (!fileToScan) {
        setScanError('Upload a photo or select a sample image first.');
        return;
      }

      const formData = new FormData();
      formData.append('file', fileToScan);
      formData.append('orgId', activeOrganization.id);
      if (selectedLocationId) {
        formData.append('locationId', selectedLocationId);
      }

      const res = await fetch('/api/scan', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setDecisions([]);
        setSelectedObjectId(null);
        setScanError(data.error ?? 'AI scan failed.');
        return;
      }

      const nextDecisions: RuleDecision[] = data.decisions ?? [];
      setDecisions(nextDecisions);
      setSelectedObjectId(nextDecisions[0]?.detected.id ?? null);
      setClarifications({});
      setScanSourceMode('gemini_live');
      setUsedModel(data.model ?? geminiModel);
      setLatencyMs(typeof data.latencyMs === 'number' ? data.latencyMs : null);
      setNoObjectsDetected(Boolean(data.noObjectsDetected));
    } catch {
      setScanError('Network error while scanning image. No scan record was saved.');
    } finally {
      setScanning(false);
    }
  }

  function handleManualReviewFallback() {
    const manualItem = {
      id: `manual-${Date.now()}`,
      label: selectedFile?.name.replace(/\.[^.]+$/, '') || activeSample?.title || 'Unclassified Item',
      box_2d: [50, 50, 950, 950] as [number, number, number, number],
      materials: ['unknown'],
      materialKey: 'unknown',
      aiCategory: 'uncertain' as const,
      condition: 'clean' as const,
      confidence: 0,
      explanation: 'AI vision was unavailable; created for manual facility inspection.',
      uncertain: true,
      contaminationFlags: [],
      hazards: [],
      estimatedWeightKg: 0.25,
    };
    const decision = evaluateWasteRules(manualItem, effectiveOrg, SEED_WASTE_RULES);
    setDecisions([decision]);
    setSelectedObjectId(manualItem.id);
    setScanSourceMode(null);
    setUsedModel('manual-fallback');
    setLatencyMs(null);
    setScanError(null);
  }

  async function handlePreviewSampleRules() {
    if (!activeSample) return;
    setScanning(true);
    setScanError(null);
    setSavedNotice(null);
    setNoObjectsDetected(false);

    try {
      if (authenticated && activeOrganization) {
        const res = await fetch('/api/scan/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orgId: activeOrganization.id,
            items: activeSample.detections,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setScanError(data.error ?? 'Failed to evaluate facility rules.');
          return;
        }
        const nextDecisions: RuleDecision[] = data.decisions ?? [];
        setDecisions(nextDecisions);
        setSelectedObjectId(nextDecisions[0]?.detected.id ?? null);
      } else {
        const nextDecisions = activeSample.detections.map((item) =>
          evaluateWasteRules(item, effectiveOrg, SEED_WASTE_RULES)
        );
        setDecisions(nextDecisions);
        setSelectedObjectId(nextDecisions[0]?.detected.id ?? null);
      }
      setClarifications({});
      setScanSourceMode('sample_preview');
      setUsedModel('Sample Preset (No Live Gemini Call)');
      setLatencyMs(null);
    } catch {
      setScanError('Failed to evaluate bundled sample detection.');
    } finally {
      setScanning(false);
    }
  }

  async function handleClarify(
    itemId: string,
    patch: { isCleanAfterRinse?: boolean; powersOn?: boolean }
  ) {
    const nextClarifications = {
      ...clarifications,
      [itemId]: { ...clarifications[itemId], ...patch },
    };
    setClarifications(nextClarifications);

    const rawItems = decisions.map((d) => d.detected);
    if (authenticated && activeOrganization) {
      const res = await fetch('/api/scan/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: activeOrganization.id,
          items: rawItems,
          clarifications: nextClarifications,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setDecisions(data.decisions ?? []);
        return;
      }
    }

    setDecisions(
      rawItems.map((item) =>
        evaluateWasteRules(item, effectiveOrg, SEED_WASTE_RULES, nextClarifications[item.id])
      )
    );
  }

  async function handleSaveScan(
    decision: RuleDecision,
    action: 'save_scanned' | 'mark_disposed' | 'flag_review'
  ) {
    if (!authenticated || !activeOrganization) {
      setScanError('Sign in on /login to persist scans to your organization workspace.');
      return;
    }

    setSavingId(decision.detected.id);
    setScanError(null);
    setSavedNotice(null);

    try {
      const formData = new FormData();
      formData.append(
        'payload',
        JSON.stringify({
          orgId: activeOrganization.id,
          locationId: selectedLocationId || null,
          item: decision.detected,
          clarifications: clarifications[decision.detected.id],
          action,
          rawModel: usedModel ?? undefined,
        })
      );

      if (selectedFile) {
        formData.append('file', selectedFile);
      } else if (activeSample) {
        const sampleFile = await resolveFileForLiveScan();
        if (sampleFile) formData.append('file', sampleFile);
      }

      const res = await fetch('/api/scan/save', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setScanError(data.error ?? 'Failed to save scan record.');
        return;
      }

      setSavedNotice(
        `Saved "${decision.detected.label}" (${data.currentStatus}) to ${activeOrganization.name}.`
      );

      const histRes = await fetch(`/api/scan/history?orgId=${activeOrganization.id}`);
      if (histRes.ok) {
        const histData = await histRes.json();
        setHistory(histData.items ?? []);
      }
    } catch {
      setScanError('Network error while saving scan record.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
              AI Waste Intelligence
            </h1>
            <Badge variant="outline" className="font-mono text-xs">
              {geminiModel}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Gemini Vision identifies objects and materials. Your facility&apos;s deterministic rules engine decides acceptance and preparation.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Badge variant={geminiConfigured ? 'lime' : 'outline'} className="font-mono">
            {geminiConfigured ? 'Gemini API Ready' : 'GEMINI_API_KEY Missing'}
          </Badge>
        </div>
      </div>

      {!authenticated && (
        <Alert>
          <Lock className="size-4" />
          <AlertTitle>Sign in to scan and save organization records</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span>
              Live Gemini scanning and database persistence require an authenticated organization member. You can still inspect the bundled sample presets below.
            </span>
            <Button render={<Link href="/login" />} size="sm">
              Sign in
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {authenticated && !geminiConfigured && (
        <Alert>
          <ShieldAlert className="size-4" />
          <AlertTitle>Live Gemini API key not configured</AlertTitle>
          <AlertDescription className="text-xs leading-relaxed">
            Set <code>GEMINI_API_KEY</code> in <code>.env.local</code> (server-side only) to enable live photo scanning with <code>{geminiModel}</code>. You can use <strong>Preview Sample Rules (Demo)</strong> on any bundled sample below to test facility rules without live AI inference.
          </AlertDescription>
        </Alert>
      )}

      {scanError && (
        <Alert variant="destructive" data-testid="scan-error-alert">
          <AlertCircle className="size-4" />
          <AlertTitle>AI scan could not be completed</AlertTitle>
          <AlertDescription className="flex flex-col gap-2.5 text-xs">
            <span>{scanError}</span>
            {authenticated && (selectedFile || activeSample) && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={scanning}
                  onClick={handleRunLiveGeminiScan}
                >
                  Retry Live Scan
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  disabled={scanning}
                  onClick={handleManualReviewFallback}
                  data-testid="manual-fallback-button"
                >
                  Log for Manual Review
                </Button>
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      {savedNotice && (
        <Alert data-testid="scan-saved-alert">
          <FileCheck2 className="size-4" />
          <AlertTitle>Scan persisted to WasteOS</AlertTitle>
          <AlertDescription>{savedNotice}</AlertDescription>
        </Alert>
      )}

      {/* Main Responsive Workspace Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Capture/Upload, Samples, Interactive Bounding-Box Canvas */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ScanLine className="size-4 text-primary" />
                <span>Photo Input &amp; Interactive Detection Overlay</span>
              </CardTitle>
              <CardDescription>
                Upload a JPEG, PNG, or WebP photo (max 5 MB, up to {maxDetectedObjects} objects) or pick a bundled sample.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              {/* Controls Row */}
              <div className="flex flex-wrap items-end gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  aria-label="Upload waste photo"
                  data-testid="scan-file-input"
                  onChange={(e) => handleLocalFileSelected(e.target.files?.[0])}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  aria-label="Capture waste photo with camera"
                  data-testid="scan-camera-input"
                  onChange={(e) => handleLocalFileSelected(e.target.files?.[0])}
                />

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="size-4" />
                  <span>Upload photo</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera className="size-4" />
                  <span>Camera capture</span>
                </Button>

                <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                  <Label htmlFor="scan-location-select" className="flex items-center gap-1 text-xs">
                    <MapPin className="size-3 text-muted-foreground" />
                    <span>Drop-off location ({effectiveOrg.name})</span>
                  </Label>
                  {locations.length > 0 ? (
                    <Select
                      value={selectedLocationId}
                      onValueChange={(val) => setSelectedLocationId(val ?? '')}
                    >
                      <SelectTrigger id="scan-location-select" className="h-9 text-xs">
                        <SelectValue placeholder="Select facility location" />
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
                  ) : (
                    <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                      {authenticated ? 'No locations configured for this org' : 'Sign in for facility locations'}
                    </div>
                  )}
                </div>
              </div>

              {/* Image Preview + Normalized Bounding-Box Overlay */}
              <div className="bg-obsidian-studio relative w-full overflow-hidden rounded-md border border-[#25352b] text-[#f4f2ec] shadow-md">
                {(previewUrl || scanning) && <BorderBeam durationSec={scanning ? 4 : 11} />}
                {/* Optical HUD Top Telemetry Bar */}
                <div className="flex items-center justify-between border-b border-[#25352b]/90 bg-[#0b130e]/90 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#9db3a5]">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'size-1.5 rounded-full',
                        scanning ? 'animate-pulse bg-[var(--acid-lime)]' : 'bg-[#2e6f40]'
                      )}
                    />
                    VISION STUDIO · [0..1000] NORMALIZED
                  </span>
                  <span>{decisions.length > 0 ? `${decisions.length} OBJECT(S) LOCKED` : 'OPTICAL READY'}</span>
                </div>
                {previewUrl ? (
                  <div className="relative w-full" data-testid="scan-overlay-container">
                    {/* Corner HUD Reticle Brackets */}
                    <span aria-hidden="true" className="pointer-events-none absolute top-2 left-2 z-20 size-3.5 border-t-2 border-l-2 border-[var(--acid-lime)]/80" />
                    <span aria-hidden="true" className="pointer-events-none absolute top-2 right-2 z-20 size-3.5 border-t-2 border-r-2 border-[var(--acid-lime)]/80" />
                    <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 z-20 size-3.5 border-b-2 border-l-2 border-[var(--acid-lime)]/80" />
                    <span aria-hidden="true" className="pointer-events-none absolute right-2 bottom-2 z-20 size-3.5 border-r-2 border-b-2 border-[var(--acid-lime)]/80" />
                    {scanning && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 z-30 h-0.5 bg-[var(--acid-lime)] shadow-[0_0_14px_2px_rgba(183,243,76,0.75)] animate-[scan-sweep_2.2s_ease-in-out_infinite] motion-reduce:hidden"
                      />
                    )}
                    {/* Preserve exact aspect ratio so percentage bounding boxes stay aligned */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt={activeSample?.title ?? 'Uploaded waste item preview'}
                      className="block h-auto w-full select-none"
                    />
                    {decisions.map((decision, idx) => {
                      const rect = boxToPercentageRect(decision.detected.box_2d);
                      const isSelected = selectedDecision?.detected.id === decision.detected.id;
                      const meta = decisionMeta(decision.decisionStatus);

                      return (
                        <button
                          key={decision.detected.id}
                          type="button"
                          data-testid={`bbox-${decision.detected.id}`}
                          aria-pressed={isSelected}
                          aria-label={`Select detected object ${idx + 1}: ${decision.detected.label}`}
                          onClick={() => setSelectedObjectId(decision.detected.id)}
                          style={{
                            top: `${rect.topPct}%`,
                            left: `${rect.leftPct}%`,
                            width: `${rect.widthPct}%`,
                            height: `${rect.heightPct}%`,
                          }}
                          className={cn(
                            'absolute overflow-hidden cursor-pointer rounded-xs border-2 text-left transition-colors focus-visible:outline-none',
                            meta.boxClass,
                            isSelected
                              ? 'z-20 ring-2 ring-[var(--acid-lime)] ring-offset-2 ring-offset-[#0f1712] shadow-md'
                              : 'z-10 opacity-85 hover:opacity-100'
                          )}
                        >
                          <span
                            className={cn(
                              'inline-flex max-w-full items-center gap-1 truncate rounded-br px-1.5 py-0.5 text-[11px] font-medium shadow-sm',
                              meta.pillClass
                            )}
                          >
                            <span>#{idx + 1}</span>
                            <span className="truncate">{decision.detected.label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex min-h-72 flex-col items-center justify-center gap-2.5 p-8 text-center">
                    <ScanLine className="size-8 text-[var(--acid-lime)]" />
                    <p className="text-sm font-medium text-[#f4f2ec]">Vision studio ready</p>
                    <p className="max-w-sm text-xs text-[#b5c2b9]">
                      Upload a photo, take a picture on mobile, or select one of the three demonstration images below.
                    </p>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="acid"
                    disabled={scanning || (!selectedFile && !activeSample) || !authenticated}
                    onClick={handleRunLiveGeminiScan}
                    data-testid="run-live-scan-button"
                  >
                    {scanning ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                    <span>{scanning ? 'Analyzing...' : 'Scan with Gemini AI'}</span>
                  </Button>

                  {activeSample && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={scanning}
                      onClick={handlePreviewSampleRules}
                      data-testid="preview-sample-button"
                    >
                      <Recycle className="size-4" />
                      <span>Preview Sample Rules (Demo)</span>
                    </Button>
                  )}
                </div>

                {scanSourceMode && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant={scanSourceMode === 'gemini_live' ? 'default' : 'outline'}>
                      {scanSourceMode === 'gemini_live' ? 'Live Gemini Vision' : 'Sample Demo Data'}
                    </Badge>
                    {usedModel && <span>{usedModel}</span>}
                    {latencyMs !== null && <span className="tabular-nums">{latencyMs} ms</span>}
                  </div>
                )}
              </div>
            </CardContent>

            {/* Bundled Sample Strip */}
            <Separator />
            <CardFooter className="flex flex-col items-start gap-3 pt-4">
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  Bundled Demonstration Images
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Click a sample to load into the scanner
                </span>
              </div>
              <div className="grid w-full gap-3 sm:grid-cols-3">
                {BUNDLED_SCAN_SAMPLES.map((sample) => {
                  const active = activeSample?.id === sample.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      data-testid={`sample-card-${sample.id}`}
                      onClick={() => handleSelectSample(sample)}
                      className={cn(
                        'flex flex-col gap-2 rounded-sm border bg-card p-2 text-left transition-colors hover:bg-muted/60',
                        active && 'border-primary bg-[var(--acid-lime)]/15 ring-1 ring-primary'
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sample.imageUrl}
                        alt={sample.title}
                        className="aspect-video w-full rounded object-cover"
                      />
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-medium text-foreground">{sample.title}</span>
                        <span className="line-clamp-2 text-[11px] text-muted-foreground">
                          {sample.subtitle}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardFooter>
          </Card>
        </div>

        {/* Right Column: Detected Object Cards + Deterministic Facility Decisions */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Detected Objects &amp; Facility Rules</CardTitle>
                <Badge variant="outline" className="tabular-nums">
                  {decisions.length} {decisions.length === 1 ? 'object' : 'objects'}
                </Badge>
              </div>
              <CardDescription>
                Facility policy context: <strong className="text-foreground">{effectiveOrg.name}</strong>
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-3">
              {noObjectsDetected && (
                <Alert>
                  <AlertTriangle className="size-4" />
                  <AlertTitle>No identifiable items detected</AlertTitle>
                  <AlertDescription>
                    Gemini did not detect clear waste or recoverable objects in this frame. Try a closer photo with clearer lighting.
                  </AlertDescription>
                </Alert>
              )}

              {decisions.length === 0 && !noObjectsDetected && (
                <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                  Run a Gemini AI scan or preview a bundled sample image to inspect detected materials, bounding boxes, and local facility rules.
                </div>
              )}

              {decisions.map((decision, idx) => {
                const isSelected = selectedDecision?.detected.id === decision.detected.id;
                const meta = decisionMeta(decision.decisionStatus);
                const StatusIcon = meta.Icon;

                return (
                  <div
                    key={decision.detected.id}
                    data-testid={`result-card-${decision.detected.id}`}
                    onClick={() => setSelectedObjectId(decision.detected.id)}
                    className={cn(
                      'flex cursor-pointer flex-col gap-3 rounded-sm border p-3.5 text-left transition-colors break-words',
                      isSelected ? 'border-primary bg-[var(--acid-lime)]/10 ring-1 ring-primary' : 'bg-card hover:bg-muted/30'
                    )}
                  >
                    {/* Card Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => setSelectedObjectId(decision.detected.id)}
                          className="text-left text-sm font-semibold text-foreground hover:underline"
                        >
                          #{idx + 1} {decision.detected.label}
                        </button>
                        <span className="text-xs text-muted-foreground">
                          Materials: {decision.detected.materials.join(', ')} | Estimate:{' '}
                          <span className="tabular-nums font-medium">
                            {Math.round(decision.detected.confidence * 100)}%
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={meta.badgeVariant} className="gap-1">
                          <StatusIcon className="size-3" />
                          <span>{meta.label}</span>
                        </Badge>
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {decision.finalCategory}
                        </Badge>
                      </div>
                    </div>

                    {decision.detected.explanation && (
                      <p className="text-xs text-muted-foreground">
                        {decision.detected.explanation}
                      </p>
                    )}

                    {(decision.requiresHumanReview || decision.detected.uncertain) && (
                      <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-950">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                        <span>
                          Manual verification advised ({decision.detected.uncertain ? 'ambiguous visual identification' : 'safety / hazard check'}).
                        </span>
                      </div>
                    )}

                    <div className="rounded-md bg-muted/50 p-2.5 text-xs">
                      <p className="font-medium text-foreground">{decision.reason}</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
                        {decision.prepSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        Rule source: {decision.ruleCitation.sourceName}
                      </p>
                    </div>

                    {/* Interactive Clarification Prompts */}
                    {decision.clarificationKind === 'rinse' && (
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-2.5 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="font-medium text-foreground">{decision.clarificationPrompt}</span>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => handleClarify(decision.detected.id, { isCleanAfterRinse: true })}
                          >
                            Yes, rinsed clean
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => handleClarify(decision.detected.id, { isCleanAfterRinse: false })}
                          >
                            Cannot rinse
                          </Button>
                        </div>
                      </div>
                    )}

                    {decision.clarificationKind === 'powers_on' && (
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-2.5 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="font-medium text-foreground">{decision.clarificationPrompt}</span>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => handleClarify(decision.detected.id, { powersOn: true })}
                          >
                            Powers on cleanly
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => handleClarify(decision.detected.id, { powersOn: false })}
                          >
                            Damaged / dead
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Review & Save Actions */}
                    <div
                      className="flex flex-wrap items-center gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        size="xs"
                        disabled={!authenticated || savingId === decision.detected.id}
                        onClick={() => handleSaveScan(decision, 'save_scanned')}
                        data-testid={`save-scan-${decision.detected.id}`}
                      >
                        {savingId === decision.detected.id ? 'Saving...' : 'Review & Save Scan'}
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={!authenticated || savingId === decision.detected.id}
                        onClick={() => handleSaveScan(decision, 'mark_disposed')}
                      >
                        Mark Disposed
                      </Button>
                      {(decision.requiresHumanReview || decision.decisionStatus === 'manual_review_needed') && (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          disabled={!authenticated || savingId === decision.detected.id}
                          onClick={() => handleSaveScan(decision, 'flag_review')}
                        >
                          Flag for Review
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Saved Organization Scan History */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Saved Scans</CardTitle>
              <CardDescription>
                Scoped to {effectiveOrg.name} via RLS. Private photos load via short-lived signed URLs.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {!authenticated ? (
                <p className="text-xs text-muted-foreground">
                  Sign in to view saved scans for your active organization.
                </p>
              ) : history.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No scans saved for this organization yet.
                </p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-md border p-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.signedImageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.signedImageUrl}
                          alt={item.title}
                          className="size-10 shrink-0 rounded object-cover"
                        />
                      )}
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-medium text-foreground">{item.title}</span>
                        <span className="truncate text-[11px] text-muted-foreground">
                          {item.locationName} • {Math.round(item.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {item.finalCategory}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px]">
                        {item.currentStatus}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
