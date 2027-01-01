import React from 'react';

const PATHS = {
  pause: (
    <>
      <rect x="6" y="5" width="4" height="14" rx="1.2" />
      <rect x="14" y="5" width="4" height="14" rx="1.2" />
    </>
  ),
  play: <path d="M8 5.2v13.6a1 1 0 0 0 1.52.85l11-6.8a1 1 0 0 0 0-1.7l-11-6.8A1 1 0 0 0 8 5.2z" />,
  soundOn: (
    <>
      <path d="M4 9.5h3.2L12 5.4v13.2l-4.8-4.1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" />
      <path
        d="M15.5 8.6a5 5 0 0 1 0 6.8M18.2 6a8.6 8.6 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  soundOff: (
    <>
      <path d="M4 9.5h3.2L12 5.4v13.2l-4.8-4.1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" />
      <path
        d="M16 9.5l5 5M21 9.5l-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </>
  ),
  heart: (
    <path d="M12 20.3l-1.45-1.32C5.4 14.36 2 11.28 2 7.5 2 4.42 4.42 2 7.5 2c1.74 0 3.41.81 4.5 2.09C13.09 2.81 14.76 2 16.5 2 19.58 2 22 4.42 22 7.5c0 3.78-3.4 6.86-8.55 11.54L12 20.3z" />
  ),
  camera: (
    <>
      <path d="M4 7.5h2.6l1.4-2h8l1.4 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" />
      <circle cx="12" cy="13.5" r="3.6" fill="#0c0e22" />
      <circle cx="12" cy="13.5" r="2" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <g fill="#0c0e22">
        <rect x="5" y="9" width="2" height="2" rx="0.5" />
        <rect x="8.5" y="9" width="2" height="2" rx="0.5" />
        <rect x="12" y="9" width="2" height="2" rx="0.5" />
        <rect x="15.5" y="9" width="2" height="2" rx="0.5" />
        <rect x="6.5" y="13" width="11" height="2" rx="0.6" />
      </g>
    </>
  ),
  trophy: (
    <>
      <path d="M7 3h10v2h3v2.5c0 2.2-1.6 4-3.7 4.3A5 5 0 0 1 13 14.7V17h3v2H8v-2h3v-2.3a5 5 0 0 1-3.3-2.9C5.6 11.5 4 9.7 4 7.5V5h3V3zm0 4H6v.5c0 1.2.7 2.2 1.7 2.6A5.4 5.4 0 0 1 7 7.5V7zm10 0v.5c0 .9-.2 1.7-.7 2.6 1-.4 1.7-1.4 1.7-2.6V7h-1z" />
    </>
  ),
  arrowLeft: (
    <path
      d="M14.5 5.5L8 12l6.5 6.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  touch: (
    <>
      <path d="M9.4 11.8V5.7a1.45 1.45 0 0 1 2.9 0v4.8l4.3.9c1 .2 1.7 1.1 1.6 2.1l-.5 4.1a2.7 2.7 0 0 1-2.65 2.25h-3.2c-.85 0-1.65-.4-2.15-1.05L6.05 15.4a1.45 1.45 0 0 1 2.2-1.85l1.15 1.2z" />
      <path
        d="M4.6 3.6 3.2 2.2M12 2.6V1M19.4 3.6l1.4-1.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  bolt: <path d="M13.5 2L5 13.2h5.2L9.6 22 19 10.3h-5.4L13.5 2z" />,
};

export function Icon({ name, size = 20, className = '' }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name] || null}
    </svg>
  );
}

export default Icon;
