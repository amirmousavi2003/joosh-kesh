/** @type {import('tailwindcss').Config} */
export default {
  // class strategy: add/remove `dark` class on <html> via themeStore
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        // Vazirmatn: purpose-built for Persian/Arabic web typography
        sans: ["Vazirmatn", "system-ui", "sans-serif"],
      },
      colors: {
        primary: {
          50:  "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          300: "#fcd34d",
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
          800: "#92400e",
          900: "#78350f",
        },
      },
      animation: {
        "slide-in": "slideIn 0.3s ease-out",
        "fade-in":  "fadeIn 0.2s ease-out",
      },
      keyframes: {
        slideIn: {
          "0%":   { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0)" },
        },
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
