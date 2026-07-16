/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#000000",
        surface: "#0D0D0D",
        brand: {
          amber: {
            DEFAULT: "#FF8E72",
            light: "#FFA68E",
            dark: "#FF7A5C",
          },
          violet: {
            DEFAULT: "#6366F1",
            light: "#8B5CF6",
          }
        },
        text: {
          heading: "#F8FAFC",
          body: "#8B94A7",
        },
      },
      borderRadius: {
        'card': '12px',
        'card-lg': '14px',
      },
    },
  },
  plugins: [
    require('tailwindcss/plugin')(function({ addUtilities }) {
      addUtilities({
        '.bg-grid': {
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 31px, rgba(27, 34, 54, 0.08) 31px, rgba(27, 34, 54, 0.08) 32px), repeating-linear-gradient(90deg, transparent, transparent 31px, rgba(27, 34, 54, 0.08) 31px, rgba(27, 34, 54, 0.08) 32px)'
        },
      })
    }),
  ],
}
