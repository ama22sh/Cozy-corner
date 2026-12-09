import { motion } from "framer-motion";

/** Title-screen book icon: gently bobs while its cover flaps open and shut. */
export function AnimatedBook({ size = 64 }: { size?: number }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      animate={{ y: [0, -4, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      aria-hidden="true"
      style={{ perspective: 200 }}
    >
      {/* Left page */}
      <path d="M32 16 C24 10 14 10 6 12 V50 C14 48 24 48 32 54 Z" />
      {/* Right page */}
      <path d="M32 16 C40 10 50 10 58 12 V50 C50 48 40 48 32 54 Z" />
      {/* Turning page */}
      <motion.path
        d="M32 16 C40 10 50 10 58 12 V50 C50 48 40 48 32 54 Z"
        fill="currentColor"
        fillOpacity={0.15}
        style={{ originX: "50%", originY: "50%", transformBox: "fill-box" }}
        animate={{ scaleX: [1, -1, 1], x: [0, -13, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", repeatDelay: 1.5 }}
      />
      {/* Spine */}
      <path d="M32 16 V54" />
    </motion.svg>
  );
}
