/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        christmas: {
          red: '#A51D2D',
          'red-dark': '#851422',
          'red-light': '#FBECEE',
          emerald: '#176B45',
          'emerald-light': '#E9F5EF',
          forest: '#123C2D',
          arctic: '#1B6B93',
          'arctic-dark': '#134B6B',
          'arctic-light': '#E2F2FA',
          gold: '#D6B76C',
          'gold-dark': '#B89442',
          'gold-light': '#FBF6E8',
          snow: '#F5FAFF',
          cream: '#E9F3FB',
          navy: '#12263F',
          'navy-light': '#1E3A5F',
        },
      },
      fontFamily: {
        hero: ['Fraunces', '"Playfair Display"', 'Georgia', 'serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        festive: '0 10px 30px -10px rgba(23, 36, 58, 0.12), 0 4px 12px -4px rgba(18, 60, 45, 0.08)',
        gold: '0 8px 24px -6px rgba(214, 183, 108, 0.45)',
        card: '0 1px 3px rgba(23, 36, 58, 0.06), 0 6px 16px rgba(23, 36, 58, 0.04)',
      },
      backgroundImage: {
        'festive-gradient': 'linear-gradient(135deg, #0C1E38 0%, #144269 52%, #247299 100%)',
        'crimson-gradient': 'linear-gradient(135deg, #851422 0%, #A51D2D 100%)',
        'gold-gradient': 'linear-gradient(135deg, #D6B76C 0%, #E7CE8E 50%, #C49E48 100%)',
        'snow-radial': 'radial-gradient(circle at top right, rgba(165, 222, 255, 0.22), transparent 55%)',
      },
      animation: {
        'twinkle-slow': 'twinkle 3s ease-in-out infinite',
        'float-gentle': 'floatGentle 4s ease-in-out infinite',
        'snow-fall': 'snowFall 12s linear infinite',
      },
      keyframes: {
        twinkle: {
          '0%, 100%': { opacity: '0.45', transform: 'scale(0.92)' },
          '50%': { opacity: '1', transform: 'scale(1.08)' },
        },
        floatGentle: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        snowFall: {
          '0%': { transform: 'translateY(-10vh) translateX(0px)', opacity: '0' },
          '10%': { opacity: '0.75' },
          '90%': { opacity: '0.75' },
          '100%': { transform: 'translateY(105vh) translateX(24px)', opacity: '0' },
        },
      },
    },
  },
  plugins: [],
};
