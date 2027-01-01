/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Zen Kaku Gothic New"', '"Hiragino Sans"', 'sans-serif'],
        /** 見出しと数字 */
        display: ['"Playfair Display"', '"Shippori Mincho B1"', '"Hiragino Mincho ProN"', 'serif'],
        /** タイトルとカットインの筆文字 */
        brush: ['"Yuji Boku"', '"Shippori Mincho B1"', 'serif'],
      },
      colors: {
        gold: { light: '#ffe9a8', DEFAULT: '#e9b949', dark: '#8f5f14' },
        ink: '#0b0814',
        cream: '#fff4d8',
      },
    },
  },
  plugins: [],
}
