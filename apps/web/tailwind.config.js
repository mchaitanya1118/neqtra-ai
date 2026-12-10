/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        canvas: '#F8F9FB',
        surface: '#FFFFFF',
        subtle: '#F1F3F6',
        charcoal: '#111827',
        brand: '#2563EB',
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 24, 39, 0.04), 0 1px 1px rgba(17, 24, 39, 0.02)',
        elevated: '0 10px 25px -5px rgba(17, 24, 39, 0.08), 0 4px 10px -6px rgba(17, 24, 39, 0.04)',
      },
    },
  },
  plugins: [],
};
