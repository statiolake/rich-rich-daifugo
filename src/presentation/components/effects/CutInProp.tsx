import { motion, TargetAndTransition } from 'framer-motion';
import { CutInMotion, PropName } from '../../cutin/CutInAct';
import { propUrl } from '../../cutin/propUrls';

interface Entrance {
  initial: TargetAndTransition;
  animate: TargetAndTransition;
}

/** 絵の現れ方。移動量は絵の大きさに対する割合 */
const ENTRANCES: Record<CutInMotion, Entrance> = {
  slash: {
    initial: { x: '70%', y: '-90%', rotate: 50 },
    animate: { x: '0%', y: '0%', rotate: [50, -24, 0], transition: { duration: .3, ease: 'easeOut' } },
  },
  flip: {
    initial: { scale: .3, rotate: 0 },
    animate: { scale: [.3, 1.35, 1], transition: { duration: .36, ease: 'easeOut' } },
  },
  bind: {
    initial: { scale: 2.6, opacity: 0 },
    animate: { scale: 1, opacity: 1, rotate: [0, -7, 7, -5, 5, 0], transition: { duration: .4 } },
  },
  drive: {
    initial: { x: '230%', skewX: 24 },
    animate: {
      x: ['230%', '-22%', '0%'], skewX: [24, 24, -14, 0], rotate: [0, 0, -9, 0], transition: { duration: .46, ease: 'easeOut' },
    },
  },
  drop: {
    initial: { y: '-190%' },
    animate: {
      y: ['-190%', '0%', '-16%', '0%'], scaleY: [1.2, .62, 1.08, 1], scaleX: [.85, 1.35, .95, 1],
      transition: { duration: .46, times: [0, .42, .7, 1] },
    },
  },
  rise: {
    initial: { y: '150%', rotate: -10 },
    animate: { y: ['150%', '-12%', '0%'], rotate: [-10, 8, 0], transition: { duration: .4, ease: 'easeOut' } },
  },
  spin: {
    initial: { rotate: 900, scale: .1 },
    animate: { rotate: 0, scale: [.1, 1.25, 1], transition: { duration: .55, ease: 'easeOut' } },
  },
  rain: {
    initial: { scale: 0 },
    animate: { scale: [0, 1.3, 1], transition: { duration: .34, ease: 'easeOut' } },
  },
  pop: {
    initial: { scale: 0, rotate: -35 },
    animate: { scale: [0, 1.5, 1], rotate: [-35, 12, 0], transition: { duration: .32, ease: 'easeOut' } },
  },
};

/** コマの右側に出る、効果にちなんだ絵 */
export const CutInProp: React.FC<{ name: PropName; motion: CutInMotion }> = ({ name, motion: kind }) => {
  const image = <img src={propUrl(name)} alt="" draggable={false} className="w-full h-full object-contain" />;
  return (
    <>
      {kind === 'rain' && Array.from({ length: 11 }, (_, i) => (
        <motion.div
          key={i}
          className="absolute h-[34%] aspect-square"
          style={{ left: `${(i * 37) % 96}%`, top: 0 }}
          initial={{ y: '-130%', rotate: i * 50 }}
          animate={{ y: '330%', rotate: i * 50 + (i % 2 ? 260 : -260) }}
          transition={{ duration: .55 + (i % 4) * .14, delay: i * .045, ease: 'easeIn' }}
        >
          {image}
        </motion.div>
      ))}
      <motion.div
        className="absolute right-[3%] top-[3%] h-[86%] aspect-square max-w-[46%]"
        {...ENTRANCES[kind]}
      >
        {/* 出終わったあとも止まって見えないように、揺らし続ける */}
        <div className="cutin-wobble h-full">{image}</div>
      </motion.div>
    </>
  );
};
