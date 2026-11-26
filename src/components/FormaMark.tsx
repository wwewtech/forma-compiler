import React from 'react';

/**
 * Wordmark glyph: a ruled stack with a check, drawn in a single ink colour.
 * Uses currentColor so it follows the theme and never introduces a hue.
 */
export const FormaMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M6.5 8h11M6.5 12h7M6.5 16h4"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="m14.5 15.5 1.6 1.6 3-3.1"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
