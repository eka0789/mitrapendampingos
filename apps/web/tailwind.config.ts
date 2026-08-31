import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#16697A', foreground: '#FFFFFF' },
        secondary: { DEFAULT: '#489FB5' },
        accent: { DEFAULT: '#FFA62B' },
        ink: '#12343B',
        muted: '#E6EDEF',
        'muted-foreground': '#5A737A',
        border: '#D7E0E3',
        success: '#2E9E6B',
        warning: '#D9822B',
        danger: '#C0392B',
        info: '#2F80C9',
      },
      borderRadius: { DEFAULT: '12px' },
      boxShadow: {
        card: '0 1px 3px rgba(18,52,59,0.08), 0 1px 2px rgba(18,52,59,0.04)',
      },
    },
  },
  plugins: [],
};

export default config;
