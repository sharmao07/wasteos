import { ScanLine } from 'lucide-react';
import { WorkspaceLayout } from '@/components/workspace-layout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SEED_ORGANIZATIONS, SEED_WASTE_RULES } from '@/lib/demo-data';
import { evaluateWasteRules } from '@/lib/rules-engine';
import type { DetectedWasteItem } from '@/lib/types';

const SAMPLE_PLA_ITEM: DetectedWasteItem = {
  id: 'sample-pla-cup',
  label: 'PLA #7 Cold Brew Cup',
  box_2d: [180, 300, 780, 660],
  materials: ['pla_bioplastic'],
  materialKey: 'pla_bioplastic',
  condition: 'clean',
  confidence: 0.91,
  contaminationFlags: [],
  hazards: [],
  estimatedWeightKg: 0.04,
};

export default function ScanPlaceholderPage() {
  const campusRule = evaluateWasteRules(SAMPLE_PLA_ITEM, SEED_ORGANIZATIONS[0], SEED_WASTE_RULES);
  const aptRule = evaluateWasteRules(SAMPLE_PLA_ITEM, SEED_ORGANIZATIONS[1], SEED_WASTE_RULES);

  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              AI Waste Intelligence
            </h1>
            <Badge variant="outline">Phase 2 Placeholder</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Image upload, Gemini Vision extraction, and Supabase Storage scan history will be wired here in Phase 2.
          </p>
        </div>

        <Alert>
          <ScanLine className="size-4" />
          <AlertTitle>Gemini Vision pipeline deferred to Phase 2</AlertTitle>
          <AlertDescription>
            This route currently serves as the Phase 2 scaffold. Below is the real deterministic TypeScript
            rules engine evaluating an illustrative material classification across two facility policies.
          </AlertDescription>
        </Alert>

        <div className="grid gap-4 md:grid-cols-2">
          {[campusRule, aptRule].map((decision) => (
            <Card key={decision.ruleCitation.facilityName}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">{decision.ruleCitation.facilityName}</Badge>
                  <Badge variant={decision.acceptedLocally ? 'default' : 'destructive'}>
                    {decision.finalCategory}
                  </Badge>
                </div>
                <CardTitle className="pt-2 text-base">{decision.detected.label}</CardTitle>
                <CardDescription>
                  Rule citation: {decision.ruleCitation.sourceName}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
                <p className="text-foreground">{decision.reason}</p>
                <ul className="list-disc pl-5">
                  {decision.prepSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
