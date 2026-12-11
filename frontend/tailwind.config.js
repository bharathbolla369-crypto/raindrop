/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        rain: {
          50: "#f0f9ff",
          100: "#e0f2fe",
          200: "#bae6fd",
          400: "#38bdf8",
          500: "#0ea5e9",
          600: "#0284c7",
          700: "#0369a1",
          900: "#0c4a6e",
        },
        leaf: {
          50: "#ecfdf5",
          100: "#d1fae5",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
        },
      },
      keyframes: {
        wave: {
          "0%, 100%": { transform: "translateX(0)" },
          "50%": { transform: "translateX(-25%)" },
        },
        raindropFall: {
          "0%": { transform: "translateY(-12px)", opacity: "0" },
          "30%": { opacity: "0.85" },
          "100%": { transform: "translateY(42px)", opacity: "0" },
        },
      },
      animation: {
        wave: "wave 4s ease-in-out infinite",
        raindrop: "raindropFall 1.1s linear infinite",
      },
    },
  },
  plugins: [],
};
