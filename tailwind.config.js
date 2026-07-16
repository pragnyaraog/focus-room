/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#0D0F12",
        surface: "#1D1D22",
        border: "#2A2D33",
        accent: {
          DEFAULT: "#B36357",
          hover: "#C96C5E",
          light: "#D98B7D",
        },
        ai: {
          DEFAULT: "#6366F1",
          hover: "#8B5CF6",
        },
        success: "#22C55E",
        ink: {
          DEFAULT: "#FDFDFD",
          secondary: "#9E9B9A",
          muted: "#737171",
        },
        line: {
          DEFAULT: "#2A2D33",
          hover: "rgba(255, 255, 255, 0.12)",
        },
      },
      fontFamily: {
        heading: ["'Space Grotesk'", "system-ui", "sans-serif"],
        body: ["'Inter'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "'Fira Code'", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "10px",
        lg: "12px",
        xl: "16px",
      },
      maxWidth: {
        workspace: "1280px",
      },
      transitionTimingFunction: {
        "out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [],
};
