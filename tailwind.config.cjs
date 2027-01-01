const defaultTheme = require("tailwindcss/defaultTheme");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-body)", ...defaultTheme.fontFamily.sans],
        display: ["var(--font-display)", ...defaultTheme.fontFamily.sans],
      },
      colors: {
        coral: "#ff7a4d",
        // Ink blue greys, so every page sits on the same background
        neutral: {
          50: "#f4f6fd",
          100: "#e6eaf7",
          200: "#cfd6ec",
          300: "#b3bddb",
          400: "#8f9bc0",
          500: "#6f7ca3",
          600: "#4f5b82",
          700: "#35406a",
          800: "#212a48",
          900: "#151c33",
          950: "#0b1020",
        },
      },
    },
  },
};
