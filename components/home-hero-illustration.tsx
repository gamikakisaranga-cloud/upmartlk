'use client';

import { useReducedMotion, useSpring, useTransform, motion } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, Search } from 'lucide-react';

export function HomeHeroIllustration() {
  const reduceMotion = useReducedMotion();
  const pointerX = useSpring(0, { stiffness: 180, damping: 22, mass: 0.7 });
  const pointerY = useSpring(0, { stiffness: 180, damping: 22, mass: 0.7 });
  const rotateY = useTransform(pointerX, [-1, 1], [-12, 12]);
  const rotateX = useTransform(pointerY, [-1, 1], [10, -10]);

  function moveIllustration(event: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set(((event.clientX - bounds.left) / bounds.width - 0.5) * 2);
    pointerY.set(((event.clientY - bounds.top) / bounds.height - 0.5) * 2);
  }

  function resetIllustration() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return <div
    className="relative mx-auto hidden w-full max-w-[440px] md:block"
    style={{ perspective: 1000 }}
    onPointerMove={moveIllustration}
    onPointerLeave={resetIllustration}
  >
    <motion.div
      className="relative"
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
    >
      <motion.div style={{ z: 45 }} className="absolute -left-7 top-6 z-10 rounded-2xl border border-white bg-white/90 p-3.5 shadow-lift backdrop-blur-lg">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><Search size={19} /></span>
          <span><strong className="block text-sm font-extrabold text-mart">A better find</strong><span className="mt-0.5 block text-[11px] text-slate-500">Closer than you think</span></span>
        </div>
      </motion.div>
      <motion.div
        style={{ z: 20 }}
        className="relative mx-auto flex aspect-square w-[80%] items-center justify-center rounded-[42px] border border-white/80 bg-gradient-to-br from-[#FFD84E] via-[#FFC000] to-[#F2A900] shadow-[0_28px_80px_rgba(206,147,0,.24)]"
      >
        <div className="absolute inset-4 rounded-[32px] border border-white/35" />
        <img
          src="/brand/upmart-bag-logo.png"
          alt="UpMart shopping bag logo"
          className="relative z-10 h-auto w-[70%] rounded-2xl drop-shadow-[0_24px_22px_rgba(124,82,0,.18)]"
        />
      </motion.div>
      <motion.div style={{ z: 50 }} className="absolute -bottom-2 -right-3 rounded-2xl border border-white bg-white/95 p-4 shadow-lift">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><BadgeCheck size={20} /></span>
          <span><strong className="block text-sm font-extrabold text-mart">Made for Sri Lanka</strong><span className="block text-[11px] text-slate-500">Local finds, local people</span></span>
        </div>
      </motion.div>
      <motion.div style={{ z: 60 }} className="absolute -right-4 top-8 flex h-14 w-14 rotate-12 items-center justify-center rounded-[18px] bg-[#252B33] text-brand shadow-xl">
        <ArrowUpRight size={28} />
      </motion.div>
    </motion.div>
  </div>;
}
