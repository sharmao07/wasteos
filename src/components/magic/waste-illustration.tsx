import { cn } from '@/lib/utils';

export function WasteIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('h-auto w-full max-w-[240px]', className)}
    >
      {/* Ground hairline */}
      <line x1="16" y1="132" x2="244" y2="132" stroke="#D7D3C7" strokeWidth="1.5" />

      {/* Three sorting stream containers */}
      <rect x="34" y="76" width="38" height="56" rx="2" fill="#EAE6DC" stroke="#121B15" strokeWidth="1.5" />
      <rect x="31" y="70" width="44" height="7" rx="1" fill="#2C5E73" stroke="#121B15" strokeWidth="1.5" />
      <rect x="44" y="94" width="18" height="18" rx="1" fill="#FBFAF6" stroke="#2C5E73" strokeWidth="1.2" />

      <rect x="84" y="64" width="42" height="68" rx="2" fill="#0F3D24" stroke="#121B15" strokeWidth="1.5" />
      <rect x="80" y="57" width="50" height="8" rx="1" fill="#B7F34C" stroke="#121B15" strokeWidth="1.5" />
      <circle cx="105" cy="96" r="10" stroke="#B7F34C" strokeWidth="1.5" strokeDasharray="3 2" />

      <rect x="138" y="80" width="38" height="52" rx="2" fill="#EAE6DC" stroke="#121B15" strokeWidth="1.5" />
      <rect x="135" y="74" width="44" height="7" rx="1" fill="#8A5A2B" stroke="#121B15" strokeWidth="1.5" />

      {/* Humaaans-inspired geometric figure inspecting an item */}
      <circle cx="206" cy="48" r="10" fill="#121B15" />
      <path
        d="M190 92C190 77 197 66 206 66C215 66 222 77 222 92V102H190V92Z"
        fill="#0F3D24"
        stroke="#121B15"
        strokeWidth="1.5"
      />
      {/* Arm holding detected item */}
      <path d="M192 78L168 62" stroke="#121B15" strokeWidth="4" strokeLinecap="round" />
      <rect x="158" y="48" width="16" height="16" rx="2" fill="#B7F34C" stroke="#121B15" strokeWidth="1.5" />
      {/* Legs */}
      <line x1="198" y1="102" x2="195" y2="132" stroke="#121B15" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="214" y1="102" x2="217" y2="132" stroke="#121B15" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}
