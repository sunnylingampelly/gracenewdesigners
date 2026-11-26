/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Admin panel: "gray" and "blue" are re-tinted to the storefront's warm ivory/stone and
        // peacock blue, so every admin screen matches the brand. The storefront itself uses the
        // named palette below (ink/ivory/peacock/gold), not these.
        gray: {
          50:  '#FAF8F4',
          100: '#F3EFE7',
          200: '#E6E0D4',
          300: '#D3CBBC',
          400: '#A39C90',
          500: '#7A746B',
          600: '#5C5850',
          700: '#3F3D3A',
          800: '#1F2632',
          900: '#0B1424',
          950: '#070D18',
        },
        blue: {
          50:  '#EEF4FB',
          100: '#DAE7F6',
          200: '#B5CEEC',
          300: '#82AEDD',
          400: '#4C8BCB',
          500: '#2373C4',
          600: '#1565C0',
          700: '#0E4A8F',
          800: '#0B3B72',
          900: '#082B54',
        },
        brand: {
          50:  '#fdf8ef',
          100: '#f8edda',
          200: '#f1d8b0',
          300: '#e8be7e',
          400: '#dda04a',
          500: '#c4974a',  // primary gold
          600: '#a07830',
          700: '#7d5e28',
          800: '#5c4620',
          900: '#3d2e15',
        },
        dark: {
          bg:      '#0D0C0B',
          surface: '#161412',
          border:  '#262220',
          muted:   '#7A746E',
        },
        // ── Storefront palette (peacock blue signature on warm ivory) ──
        ink:     { DEFAULT: '#0B1424', soft: '#16233A' },
        night:   '#0A1220',
        peacock: { DEFAULT: '#1565C0', deep: '#0E4A8F', plume: '#29ABE2' },
        gold:    { DEFAULT: '#B8925A', soft: '#D8C29C' },
        ivory:   { DEFAULT: '#F8F5EF', deep: '#F1ECE2' },
        sand:    '#E9E1D3',
        stone:   '#6E6A62',
        hair:    '#E2DCD0',
      },
      fontFamily: {
        display: ['Cormorant Garamond', 'Georgia', 'serif'],
        body:    ['DM Sans', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        luxe: '0.28em',
      },
      transitionTimingFunction: {
        luxe: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      },
      keyframes: {
        'ken-burns': { from: { transform: 'scale(1.08)' }, to: { transform: 'scale(1)' } },
        'fade-up':   { from: { opacity: 0, transform: 'translateY(18px)' }, to: { opacity: 1, transform: 'none' } },
        'fade-in':   { from: { opacity: 0 }, to: { opacity: 1 } },
        marquee:     { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        'slide-in':  { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        'scroll-cue':{ '0%': { transform: 'scaleY(0)', transformOrigin: 'top' }, '50%': { transform: 'scaleY(1)', transformOrigin: 'top' }, '51%': { transformOrigin: 'bottom' }, '100%': { transform: 'scaleY(0)', transformOrigin: 'bottom' } },
      },
      animation: {
        'ken-burns': 'ken-burns 2.4s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'fade-up':   'fade-up 0.9s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'fade-in':   'fade-in 0.5s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        marquee:     'marquee 36s linear infinite',
        'slide-in':  'slide-in 0.45s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'scroll-cue':'scroll-cue 2.2s cubic-bezier(0.65, 0, 0.35, 1) infinite',
      },
    },
  },
  plugins: [],
};
