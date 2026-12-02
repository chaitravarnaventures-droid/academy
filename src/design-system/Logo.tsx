/**
 * The Chanting Academy logo: five nested arches (blue → magenta → red → orange → yellow)
 * plus the wordmark. The wordmark uses the current text colour, so it reads on light pages,
 * dark pages and the dark sidebar rail.
 * Motion: the arches draw in one after another, then a soft light wave keeps rising through
 * them; hovering gives the jelly bounce used across the OS. Off for reduced-motion users.
 */
import React from "react";

const ARCHES: [string, string][] = [
  ["M25 226 L99.40 51.43 A55 55 0 0 1 200.60 51.43 L275 226", "#1F4BFF"],
  ["M50 226 L108.87 81.18 A44.4 44.4 0 0 1 191.13 81.18 L250 226", "#D3197F"],
  ["M75 226 L118.37 110.88 A33.8 33.8 0 0 1 181.63 110.88 L225 226", "#F2262F"],
  ["M100 226 L127.95 140.49 A23.2 23.2 0 0 1 172.05 140.49 L200 226", "#FF7417"],
  ["M125 226 L137.71 169.82 A12.6 12.6 0 0 1 162.29 169.82 L175 226", "#FFB60A"],
];

export const LogoMark: React.FC<{ size?: number; animated?: boolean; className?: string; title?: string }> = ({ size = 32, animated = true, className = "", title }) => (
  <svg
    viewBox="10 6 280 236"
    width={size * (280 / 236)}
    height={size}
    className={`academy-mark ${animated ? "is-animated" : ""} ${className}`}
    role={title ? "img" : undefined}
    aria-label={title}
    aria-hidden={title ? undefined : true}
  >
    {ARCHES.map(([d, c], i) => (
      <path key={c} d={d} pathLength={1} fill="none" stroke={c} strokeWidth={16.5} strokeLinecap="round" strokeLinejoin="round" style={{ ["--i" as any]: 4 - i }} />
    ))}
  </svg>
);

/** Full lock-up. `size` is the mark height; the wordmark scales with it. */
export const AcademyLogo: React.FC<{ size?: number; animated?: boolean; markOnly?: boolean; stacked?: boolean; sub?: React.ReactNode; className?: string }> = ({
  size = 30,
  animated = true,
  markOnly = false,
  stacked = false,
  sub,
  className = "",
}) => (
  <span className={`academy-logo inline-flex items-center min-w-0 ${className}`} style={{ gap: size * 0.36 }}>
    <LogoMark size={size} animated={animated} title={markOnly ? "The Chanting Academy" : undefined} />
    {!markOnly && (
      <span className="min-w-0 flex flex-col" style={{ gap: size * 0.1 }}>
        {stacked ? (
          <span className="academy-wordmark" style={{ fontSize: size * 0.4, color: "var(--sos-text-1)", lineHeight: 1.08 }}>
            The Chanting<br />Academy
          </span>
        ) : (
          <span className="academy-wordmark whitespace-nowrap" style={{ fontSize: size * 0.5, color: "var(--sos-text-1)" }}>The Chanting Academy</span>
        )}
        {sub && <span className="block truncate" style={{ fontSize: Math.max(11, size * 0.36), color: "var(--sos-text-3)", fontWeight: 500 }}>{sub}</span>}
      </span>
    )}
  </span>
);
