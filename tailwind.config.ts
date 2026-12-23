import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#FFC000', deep: '#F2AE00', soft: '#FFF6D8' },
        mart: { DEFAULT: '#1E232A', muted: '#59616D', footer: '#0E1116' },
        canvas: '#F8F9FA',
      },
      boxShadow: {
        soft: '0 8px 30px rgba(30,35,42,0.06)',
        lift: '0 18px 45px rgba(30,35,42,0.12)',
      },
      transitionTimingFunction: {
        'apple': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
