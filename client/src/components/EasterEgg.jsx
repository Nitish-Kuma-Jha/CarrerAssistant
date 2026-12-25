import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const KONAMI = ["ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"];

function Confetti() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#2563eb", "#6366f1", "#f59e0b", "#10b981", "#ec4899"];
    const pieces = Array.from({ length: 160 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height,
      r: 4 + Math.random() * 6,
      c: colors[Math.floor(Math.random() * colors.length)],
      vy: 2 + Math.random() * 3,
      vx: -1.5 + Math.random() * 3,
      rot: Math.random() * 360,
      vr: -6 + Math.random() * 12,
    }));
    let frame;
    let running = true;
    const tick = () => {
      if (!running) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        if (p.y > canvas.height + 20) p.y = -20;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.6);
        ctx.restore();
      });
      frame = requestAnimationFrame(tick);
    };
    tick();
    const t = setTimeout(() => { running = false; cancelAnimationFrame(frame); }, 4500);
    return () => { running = false; cancelAnimationFrame(frame); clearTimeout(t); };
  }, []);
  return <canvas ref={ref} className="fixed inset-0 z-[9998] pointer-events-none" />;
}

export default function EasterEgg() {
  const [open, setOpen] = useState(false);
  const progress = useRef(0);

  useEffect(() => {
    const onKey = (e) => {
      const key = e.key;
      const expected = KONAMI[progress.current];
      if (key.toLowerCase() === expected?.toLowerCase()) {
        progress.current += 1;
        if (progress.current === KONAMI.length) {
          progress.current = 0;
          setOpen(true);
        }
      } else {
        progress.current = key.toLowerCase() === KONAMI[0].toLowerCase() ? 1 : 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <AnimatePresence>
      {open && (
        <>
          <Confetti />
          <motion.div
            className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              className="bg-white rounded-3xl p-8 md:p-10 max-w-sm w-full text-center shadow-2xl border border-slate-100"
              initial={{ scale: 0.8, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 18 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-5xl mb-4">🕹️</div>
              <h3 className="text-2xl font-display font-bold text-slate-900 mb-2">Konami Code Unlocked!</h3>
              <p className="text-slate-500 text-sm mb-6 leading-relaxed">
                You found the secret. Curious minds make the best career explorers — that's exactly who we built CareerMinds for.
              </p>
              <div className="bg-slate-50 border border-dashed border-blue-300 rounded-xl px-4 py-3 mb-6">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-1">Founding Explorer Badge</div>
                <div className="font-mono text-blue-600 font-bold tracking-wide">EXPLORER-UNLOCKED</div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors"
              >
                Nice, close this
              </button>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
