/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: '#D97757',
          50: '#FBF0EC',
          100: '#F6DDD5',
          200: '#EEB8A7',
          300: '#E69379',
          400: '#DF8468',
          500: '#D97757',
          600: '#C35A3A',
          700: '#96452C',
          800: '#6A311F',
          900: '#3D1C12',
        },
        background: '#FAFAFA',
        foreground: '#171717',
        muted: {
          DEFAULT: '#F5F5F5',
          foreground: '#737373'
        },
        card: {
          DEFAULT: '#FFFFFF',
          foreground: '#171717'
        },
        border: '#E5E5E5',
        input: '#E5E5E5',
        ring: '#D97757',
        success: '#22C55E',
        warning: '#F59E0B',
        destructive: '#EF4444'
      },
      fontFamily: {
        sans: ['Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', 'sans-serif'],
      },
      borderRadius: {
        lg: '0.75rem',
        md: '0.5rem',
        sm: '0.25rem'
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgb(0 0 0 / 0.04), 0 1px 2px -1px rgb(0 0 0 / 0.04)',
        'card-hover': '0 4px 6px -1px rgb(0 0 0 / 0.05), 0 2px 4px -2px rgb(0 0 0 / 0.05)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'pulse-slow': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
