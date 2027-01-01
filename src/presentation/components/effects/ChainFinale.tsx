import { motion } from 'framer-motion';
import { MarqueeFrame } from './MarqueeFrame';

/** 連鎖がこの数以上のときの締めの文字。上から順に当てはめる */
const TITLES: readonly [minCount: number, title: string][] = [
  [8, 'ルール渋滞'], [6, '超絶大当り'], [5, '確変突入'], [4, '激アツ'], [0, '大当り'],
];

const COINS = Array.from({ length: 46 }, (_, i) => {
  const angle = -Math.PI / 2 + ((i * 0.618) % 1 - .5) * 2.7;
  const power = 34 + (i * 29) % 52;
  return {
    '--x': `${Math.cos(angle) * power}vw`,
    '--y': `${Math.sin(angle) * power * .8}vh`,
    '--spin': `${(i % 2 ? 1 : -1) * (500 + (i * 97) % 700)}deg`,
    width: `${22 + (i * 13) % 30}px`,
    animationDelay: `${(i % 6) * 22}ms`,
  } as React.CSSProperties;
});

/** 連鎖を出し切ったときの大当り */
export const ChainFinale: React.FC<{ count: number }> = ({ count }) => {
  const title = TITLES.find(([minCount]) => count >= minCount)![1];
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <MarqueeFrame />
      {/* 貼り付けたコマの後ろに敷く */}
      <motion.div
        className="finale-rays absolute z-0 w-[150vmax] h-[150vmax]"
        initial={{ scale: 0, rotate: 0 }}
        animate={{ scale: 1, rotate: 50 }}
        transition={{ scale: { duration: .2, ease: 'easeOut' }, rotate: { duration: 1.4, ease: 'linear' } }}
      />
      {COINS.map((style, i) => <span key={i} className="coin-burst" style={style} />)}
      <motion.div
        className="relative z-[70] flex flex-col items-center drop-shadow-[0_8px_0_#000]"
        initial={{ scale: 5, rotate: -14, opacity: 0 }}
        animate={{ scale: [5, .86, 1.08, 1], rotate: [-14, 3, -4, -4], opacity: 1 }}
        transition={{ duration: .34, ease: 'easeOut' }}
      >
        <span
          className={`font-brush leading-none whitespace-nowrap px-[.1em] ${count >= 5 ? 'text-rainbow' : 'text-foil'}`}
          style={{ fontSize: `min(34vh, ${80 / title.length}vw)` }}
        >
          {title}
        </span>
        <span className="font-black italic text-white text-[min(9vh,11vw)] leading-none">
          <span className="font-display">{count}</span>連鎖
        </span>
      </motion.div>
    </div>
  );
};
