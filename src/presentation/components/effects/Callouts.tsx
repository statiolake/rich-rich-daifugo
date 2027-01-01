import { AnimatePresence, motion } from 'framer-motion';
import { characterOf } from '../../characters/cast';
import { useCutInStore } from '../../store/cutInStore';
import { useGameStore } from '../../store/gameStore';
import { FacePortrait } from '../player/FacePortrait';
import { CUT_IN_COLORS } from './cutInColors';

/** 卓を隠さずに、効果の名前を知らせる帯 */
export const Callouts: React.FC = () => {
  const callouts = useCutInStore(state => state.callouts);
  const gameState = useGameStore(state => state.gameState);
  if (!gameState) return null;

  return (
    <div className="absolute inset-x-0 top-[21%] pointer-events-none">
      <AnimatePresence>
        {callouts.map(({ id, effect, variant, playerId }, index) => {
          const { light, dark } = CUT_IN_COLORS[variant];
          return (
            <motion.div
              key={id}
              className="absolute left-1/2 w-[min(620px,92vw)] h-[74px] overflow-hidden"
              style={{
                top: index * 84,
                marginLeft: 'max(-310px, -46vw)',
                background: `linear-gradient(90deg, transparent, ${dark} 18%, ${dark} 82%, transparent)`,
                borderImage: `linear-gradient(90deg, transparent, ${light}, transparent) 1`,
                borderWidth: '2px 0',
              }}
              initial={{ clipPath: 'inset(0 50% 0 50%)', opacity: 0 }}
              animate={{ clipPath: 'inset(0 0% 0 0%)', opacity: 1 }}
              exit={{ clipPath: 'inset(50% 0% 50% 0%)', opacity: 0, transition: { duration: .16 } }}
              transition={{ duration: .2, delay: index * .06, ease: 'easeOut' }}
            >
              <motion.div
                className="absolute inset-y-0 w-1/2"
                style={{ background: `linear-gradient(100deg, transparent, ${light}66, transparent)` }}
                initial={{ x: '-100%' }}
                animate={{ x: '300%' }}
                transition={{ duration: .7, delay: index * .06, ease: 'easeOut' }}
              />
              <motion.div
                className="absolute left-[7%] inset-y-0 w-[104px]"
                initial={{ x: -60, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 22, delay: index * .06 }}
              >
                <FacePortrait character={characterOf(gameState, playerId)} expression="fierce" />
              </motion.div>
              <motion.div
                className="absolute inset-0 pl-[16%] flex items-center justify-center font-display font-black text-4xl whitespace-nowrap text-white"
                style={{ textShadow: `0 0 18px ${light}, 0 3px 0 rgba(0,0,0,.8)` }}
                initial={{ scale: 1.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 460, damping: 26, delay: .06 + index * .06 }}
              >
                {effect}
              </motion.div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
