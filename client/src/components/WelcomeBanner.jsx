import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function WelcomeBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem("cm_welcomed");
    if (!seen) {
      const t = setTimeout(() => setShow(true), 1600);
      return () => clearTimeout(t);
    }
  }, []);

  const dismiss = () => {
    setShow(false);
    localStorage.setItem("cm_welcomed", "1");
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] w-[92%] max-w-md"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ type: "spring", stiffness: 180, damping: 20 }}
        >
          <div className="bg-slate-900 text-white rounded-2xl shadow-2xl px-5 py-4 flex items-start gap-3">
            <span className="text-xl">👋</span>
            <div className="flex-1">
              <p className="text-sm font-semibold leading-snug">
                First time here? Welcome aboard.
              </p>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Psst — there's a hidden easter egg somewhere on this page for the curious. Old-school gamers might know where to start. 👀
              </p>
            </div>
            <button onClick={dismiss} className="text-slate-400 hover:text-white transition-colors text-lg leading-none">×</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
