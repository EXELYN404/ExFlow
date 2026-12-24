/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      ringColor: { DEFAULT: '#FFFFFF' },
      colors: {
        ink: '#FFFFFF',
        canvas: '#000000',
        surface: '#131316',
        elevated: '#1D1D22',
        hairline: '#26262C',
        muted: '#A1A1AA',
        silver: '#6E6E78',
        accent: '#FFFFFF',
        success: '#30D158',
        danger: '#FF453A',
        warn: '#FFD60A',
      },
      fontFamily: {
        sans: ['Inter Variable', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: 'inset 0 1px 0 rgba(255,255,255,.035), 0 16px 36px -30px rgba(0,0,0,.85)',
        tile: 'inset 0 1px 0 rgba(255,255,255,.03)',
        lift: '0 24px 64px -24px rgba(0,0,0,.9)',
        pill: '0 18px 48px -20px rgba(0,0,0,.95)',
      },
      borderRadius: { '2.5xl': '22px' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        sheet: { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.45' } },
      },
      animation: {
        rise: 'rise .28s cubic-bezier(.22,.8,.28,1) both',
        sheet: 'sheet .32s cubic-bezier(.22,.9,.25,1) both',
        fade: 'fade .2s ease both',
        pulseSoft: 'pulseSoft 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
