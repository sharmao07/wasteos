import { cn } from '@/lib/utils';

interface BorderBeamProps {
  className?: string;
  durationSec?: number;
}

export function BorderBeam({ className, durationSec = 10 }: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)] motion-reduce:hidden',
        className
      )}
    >
      <div
        className="absolute aspect-square w-36 bg-[conic-gradient(from_0deg,transparent_0%,var(--acid-lime)_25%,#0f3d24_50%,transparent_75%)] opacity-80"
        style={{
          offsetPath: 'rect(0 auto auto 0 round 4px)',
          animation: `border-beam-spin ${durationSec}s linear infinite`,
        }}
      />
    </div>
  );
}
