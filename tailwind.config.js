/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1B4D3E',
          light: '#276A55',
          dark: '#12362B',
        },
        accent: {
          DEFAULT: '#EBB04A',
          hover: '#D69930',
          light: '#FDF3DC',
        },
        background: {
          DEFAULT: '#FFF6E5',
          soft: '#FFFAF0',
        },
        surface: {
          DEFAULT: '#DCE8DE',
          soft: '#EEF5EF',
          border: '#C3D6C7',
        },
        card: '#FFFFFF',
        text: {
          DEFAULT: '#12261F',
          muted: '#3D5A4F',
          subtle: '#4D6B5F',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
