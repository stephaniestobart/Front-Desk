/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        stone: {
          50: '#FAF9F7',
          100: '#F3F1EC',
          200: '#E7E3DB',
          300: '#D4CEC3',
          400: '#A8A094',
          500: '#787166',
          600: '#57524A',
          800: '#292622',
          900: '#1C1A17',
        },
        sage: {
          50: '#F2F6F3',
          100: '#E2ECE5',
          600: '#3D6B52',
          700: '#2F5440',
        },
        terracotta: {
          50: '#FDF4F1',
          100: '#FAE6DF',
          600: '#B84A2E',
          700: '#933922',
        },
      },
    },
  },
  plugins: [],
};
