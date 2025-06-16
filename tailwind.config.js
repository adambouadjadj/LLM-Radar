/** @type {import('tailwindcss').Config} */
module.exports = {
  // Mode important pour éviter les conflits avec Bootstrap
  important: true,
  // Nous ne voulons pas que Tailwind affecte le code existant
  corePlugins: {
    preflight: false,
  },
  content: [
    // Uniquement les nouveaux fichiers pour le dashboard
    "./src/dashboard/**/*.{js,jsx}",
    "./public/dashboard/**/*.{js,jsx,html}",
  ],
  theme: {
    extend: {
      colors: {
        // Utiliser votre palette de couleurs existante
        primary: {
          DEFAULT: "#10B981",
          dark: "#059669",
          light: "#D1FAE5",
          text: "#065F46",
        },
        secondary: "#0d6efd",
        danger: "#dc3545",
        success: "#198754",
      },
    },
  },
  plugins: [],
}
