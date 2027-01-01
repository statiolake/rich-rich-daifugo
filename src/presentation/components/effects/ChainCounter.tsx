import { motion } from 'framer-motion';
import { MarqueeFrame } from './MarqueeFrame';

/** 連鎖が伸びるたびに大きくなる数字 */
export const ChainCounter: React.FC<{ count: number }> = ({ count }) => (
  <>
    {count >= 3 && <MarqueeFrame />}
    <div className="absolute inset-x-0 top-[65%] z-[60] flex justify-center">
      <motion.div
        key={count}
        className={`flex items-baseline font-black italic leading-none drop-shadow-[0_5px_0_#000] ${count >= 5 ? 'text-rainbow' : 'text-foil'}`}
        initial={{ scale: 3, rotate: 18, opacity: 0 }}
        animate={{ scale: 1, rotate: -7, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 800, damping: 24 }}
      >
        <span className="font-display pr-[.06em]" style={{ fontSize: `min(${13 + count * 1.6}vh, ${18 + count * 1.5}vw)` }}>{count}</span>
        <span className="text-[min(6vh,8vw)] pr-[.15em]">連鎖</span>
      </motion.div>
    </div>
  </>
);
