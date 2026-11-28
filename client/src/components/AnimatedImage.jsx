import { useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Image as ImageIcon } from 'lucide-react';

function AnimatedImageInner({ src, alt, className, wrapperClassName, hoverZoom }) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const handleImgRef = useCallback((node) => {
    if (node && node.complete && node.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  return (
    <div className={`relative overflow-hidden bg-slate-200/80 ${wrapperClassName}`}>
      {/* Premium Shimmer Sweep & Spinner Overlay While Image Fetches */}
      {!loaded && !errored && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="w-full h-full img-shimmer-wave bg-gradient-to-r from-transparent via-white/75 to-transparent" />
          </div>
          <div className="relative z-10 flex flex-col items-center gap-2 text-slate-500">
            <div className="w-10 h-10 rounded-full bg-white/85 shadow-sm flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-blue-900" />
            </div>
            <span className="text-[11px] font-medium tracking-wide text-slate-500 flex items-center gap-1">
              <ImageIcon className="w-3 h-3" /> Loading visual...
            </span>
          </div>
        </div>
      )}

      {errored ? (
        <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-blue-950 flex items-center justify-center text-xs text-slate-300 p-4 text-center">
          {alt || 'Luxury Sanctuary'}
        </div>
      ) : (
        <motion.img
          ref={handleImgRef}
          src={src}
          alt={alt}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setErrored(true);
            setLoaded(true);
          }}
          initial={false}
          animate={loaded ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className={`${className} ${
            hoverZoom ? 'transition-transform duration-500 ease-out group-hover:scale-105' : ''
          }`}
        />
      )}
    </div>
  );
}

export default function AnimatedImage(props) {
  return <AnimatedImageInner key={props.src} {...props} />;
}
