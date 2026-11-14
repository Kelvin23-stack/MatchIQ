import React from 'react'
import {LogoGlyph} from './Logo'
export {LogoGlyph}
// The MatchIQ logo (see Logo.jsx) as a loading indicator. It swings smoothly clockwise one full turn, then back anticlockwise (see .logo-swing in index.css).
// Inline spinner (buttons, search boxes). Announces itself to screen readers.
export const LogoLoader=({size=56,label='Loading',className=''})=><span role="status" aria-live="polite" className={`inline-flex shrink-0 ${className}`}><span className="logo-swing inline-block" style={{width:size,height:size}}><LogoGlyph size={size}/></span><span className="sr-only">{label}</span></span>;
// Centered block for a loading screen or panel.
export const Loading=({label='Loading…',size=56,min='min-h-[9rem]'})=><div className={`grid place-items-center py-6 ${min}`}><div className="flex flex-col items-center gap-3"><LogoLoader size={size} label={label}/><p className="text-xs text-mute" aria-hidden="true">{label}</p></div></div>;
