/** @type {import('tailwindcss').Config} */
// Slotted design tokens, taken from the approved Stitch design (project "Slotted Student Habit Planner").
export default {
  content: ['./app.html', './src/client/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F4F5F7',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#14213D',
          soft: '#47506A',
          faint: '#5D6578',
        },
        // Class blocks: quiet, so habits stand out.
        block: {
          DEFAULT: '#E9ECF1',
          strong: '#DDE2EA',
        },
        // The one accent: habits and the main action only.
        coral: {
          DEFAULT: '#FF6B4A',
          strong: '#F0532F',
          soft: '#FFEDE8',
          ink: '#B13617',
        },
        done: {
          DEFAULT: '#1D7A52',
          soft: '#E4F3EB',
        },
      },
      fontFamily: {
        sans: ['Manrope', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
      },
      boxShadow: {
        // Only for things that truly float: the bottom bar, menus, dialogs.
        float: '0 -1px 0 rgba(20,33,61,0.06), 0 -8px 24px rgba(20,33,61,0.06)',
        pop: '0 12px 32px rgba(20,33,61,0.16)',
      },
    },
  },
  plugins: [],
};
