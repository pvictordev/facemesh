import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/facemesh/",
  optimizeDeps: {
    include: [
      "@tensorflow/tfjs",
      "@tensorflow-models/face-landmarks-detection",
    ],
    exclude: ["@mediapipe/face_mesh"],
  },
  server: {
    fs: {
      allow: [".."],
    },
  },
});
