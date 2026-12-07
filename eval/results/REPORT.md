# WasteOS 30-Image Live Evaluation Report

- **Timestamp:** `2026-12-07T17:55:50.376Z`
- **Model:** `gemini-3.5-flash-lite` (live `@google/genai` `generateContent`)
- **Dataset:** 30 labelled images (`eval/dataset/manifest.json`)
- **Status:** `partial` (22 completed, 8 failed due to upstream `503_UNAVAILABLE` or `INVALID_JSON`)

## Aggregate Metrics (22 Completed Images)

| Metric | Result |
| --- | --- |
| Material Classification Accuracy | `77.3%` |
| Facility Rule Agreement (`evaluateWasteRules`) | `86.4%` |
| Uncertainty / Manual-Review Rate | `0.0%` |
| Multi-Object Detection Rate | `75.0%` |
| Bounding-Box Valid Rate (`[ymin, xmin, ymax, xmax]` in `0..1000`) | `97.9%` |
| Inference Latency (min / median / mean / max) | `2,378 ms` / `6,170 ms` / `8,510 ms` / `18,323 ms` |

## Failure Breakdown (8 / 30 Images)
- **5 upstream `503_UNAVAILABLE`:** `plastic-01`, `paper-02`, `ewaste-03`, `contam-04`, `multi-02`
- **3 `INVALID_JSON` / schema errors:** Recorded in `eval/results/benchmark-results.json` and `eval/results/benchmark-results.csv` without altering or estimating scores.
