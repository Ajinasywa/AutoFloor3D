import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, Triangle, PenTool } from 'lucide-react';

const TEXTS = [
  'Loading architectural modules...',
  'Calibrating 3D viewport...',
  'Preparing floor plan schemas...',
  'Booting Civil 3D engine...',
  'System ready.'
];

export default function InitialLoadingScreen({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [loadingText, setLoadingText] = useState('Initializing CAD engine...');
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    let currentProgress = 0;
    const interval = setInterval(() => {
      currentProgress += Math.random() * 4 + 1; // Tambahkan progres
      if (currentProgress > 100) {
        currentProgress = 100;
      }
      setProgress(currentProgress);

      const textIndex = Math.min(
        Math.floor((currentProgress / 100) * TEXTS.length),
        TEXTS.length - 1
      );
      setLoadingText(TEXTS[textIndex]);

      if (currentProgress === 100) {
        clearInterval(interval);
        setTimeout(() => {
          setIsVisible(false);
          setTimeout(() => onComplete(), 800);
        }, 800);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.8, ease: "easeInOut" } }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-surface-900 font-mono text-accent"
        >
          {/* Latar Belakang Grid Blueprint */}
          <div 
            className="absolute inset-0 z-0 opacity-20"
            style={{
              backgroundImage: `linear-gradient(var(--color-accent) 1px, transparent 1px), linear-gradient(90deg, var(--color-accent) 1px, transparent 1px)`,
              backgroundSize: '50px 50px',
              backgroundPosition: 'center center'
            }}
          />
          
          {/* Grid halus Blueprint tambahan */}
          <div 
            className="absolute inset-0 z-0 opacity-10"
            style={{
              backgroundImage: `linear-gradient(var(--color-accent) 1px, transparent 1px), linear-gradient(90deg, var(--color-accent) 1px, transparent 1px)`,
              backgroundSize: '10px 10px',
              backgroundPosition: 'center center'
            }}
          />

          <div className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-12 px-8">
            
            {/* Area Logo/Ikon */}
            <div className="relative flex items-center justify-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                className="absolute h-48 w-48 rounded-full border-4 border-dashed border-accent/30"
              />
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}
                className="absolute h-36 w-36 rounded-full border-2 border-accent/50"
              />
              <div className="relative flex h-24 w-24 items-center justify-center rounded-lg bg-surface-800/80 border border-accent/40 backdrop-blur-md shadow-[0_0_30px_rgba(56,189,248,0.2)]">
                <Compass className="h-12 w-12 text-accent animate-pulse" />
              </div>

              {/* Ikon mengambang dekoratif */}
              <motion.div className="absolute -top-12 -left-16 text-accent/50" animate={{ y: [0, -10, 0] }} transition={{ duration: 3, repeat: Infinity }}>
                <Triangle className="h-6 w-6" />
              </motion.div>
              <motion.div className="absolute -bottom-8 -right-16 text-accent/50" animate={{ y: [0, 10, 0] }} transition={{ duration: 4, repeat: Infinity }}>
                <PenTool className="h-6 w-6" />
              </motion.div>
            </div>

            {/* Tipografi */}
            <div className="text-center space-y-2">
              <h1 className="text-4xl font-bold tracking-widest text-slate-100 uppercase">
                AutoFloor<span className="text-accent">3D</span>
              </h1>
              <p className="text-sm font-medium tracking-widest text-accent/70 uppercase">
                Civil Engineering & Architecture
              </p>
            </div>

            {/* Area Bilah Progres */}
            <div className="flex w-full flex-col gap-3">
              <div className="flex justify-between text-xs tracking-wider">
                <span className="text-accent/80">{loadingText}</span>
                <span className="font-bold text-accent">{Math.round(progress)}%</span>
              </div>
              
              <div className="relative h-2 w-full overflow-hidden rounded bg-surface-800 border border-accent/20">
                <motion.div
                  className="absolute bottom-0 left-0 top-0 bg-accent"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.1, ease: 'linear' }}
                />
              </div>
              
              <div className="flex w-full justify-between px-1 mt-1">
                {[...Array(20)].map((_, i) => (
                  <div key={i} className="h-1 w-[1px] bg-accent/30" />
                ))}
              </div>
            </div>

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

