import { motion } from 'framer-motion';

/** コマの中を横に流れる線 */
export const SpeedLines: React.FC = () => (
  <motion.div
    className="absolute inset-y-0 left-0 w-[200%]"
    initial={{ x: '0%' }}
    animate={{ x: '-50%' }}
    transition={{ duration: .5, ease: 'linear', repeat: Infinity }}
  >
    <svg className="w-full h-full" viewBox="0 0 2000 400" preserveAspectRatio="none">
      {/* 半分ずつ同じ模様にして、つなぎ目なく繰り返す */}
      {[0, 1000].flatMap(offset => Array.from({ length: 30 }, (_, i) => (
        <rect
          key={offset + i}
          x={offset + (i * 367) % 1000}
          y={(i * 83) % 400}
          width={120 + (i * 71) % 420}
          height={1 + (i % 4) * 1.8}
          fill={i % 3 ? '#fff' : '#000'}
          opacity={.14 + (i % 5) * .06}
        />
      )))}
    </svg>
  </motion.div>
);
