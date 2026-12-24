'use client';
import { InputHTMLAttributes, useState } from 'react';

/** A password box with an eye: click it to see what was typed, click again to hide it. Takes the same props as an input. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [show, setShow] = useState(false);
  const { style, className, ...rest } = props;
  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <input {...rest} type={show ? 'text' : 'password'} className={className ?? 'input'} style={{ ...style, paddingRight: 46 }} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} title={show ? 'Hide password' : 'Show password'}
        style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', width: 38, height: 38, display: 'grid', placeItems: 'center', background: 'transparent', border: 0, borderRadius: 8, cursor: 'pointer', color: 'var(--muted, #6b7280)' }}>
        {show ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3l18 18" /><path d="M10.6 10.6a3 3 0 004.2 4.2" /><path d="M9.9 5.1A10.7 10.7 0 0112 5c6 0 9.5 7 9.5 7a17 17 0 01-3.2 4.2M6.1 6.1A17 17 0 002.5 12S6 19 12 19a10.6 10.6 0 004-.8" /></svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7S2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></svg>
        )}
      </button>
    </div>
  );
}
