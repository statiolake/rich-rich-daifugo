import hallRevolutionUrl from '../../../assets/scene/hall-revolution.webp';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { characterOf } from '../../characters/cast';
import { ActiveCutIn, useCutInStore } from '../../store/cutInStore';
import { useGameStore } from '../../store/gameStore';
import { ChainCounter } from './ChainCounter';
import { ChainFinale } from './ChainFinale';
import { CutInPanel } from './CutInPanel';

/** 見せ終えたコマを貼り付けていく場所。画面の中心からのずれ */
const STICKER_SLOTS = [
  { x: '-29vw', y: '-30vh', rotate: -9 },
  { x: '29vw', y: '-26vh', rotate: 7 },
  { x: '-30vw', y: '25vh', rotate: 8 },
  { x: '30vw', y: '28vh', rotate: -7 },
  { x: '-2vw', y: '-37vh', rotate: 3 },
  { x: '3vw', y: '34vh', rotate: -4 },
  { x: '-34vw', y: '-3vh', rotate: -14 },
  { x: '34vw', y: '2vh', rotate: 13 },
];

/** 起きた効果を1つずつ画面に叩き込み、前のコマを周りに貼り付けながら積み上げる */
export const CutInShow: React.FC = () => {
  const chain = useCutInStore(state => state.chain);
  const isFinale = useCutInStore(state => state.isFinale);
  const gameState = useGameStore(state => state.gameState);
  const current = chain.at(-1);
  const isGrand = current?.act.isGrand ?? false;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {gameState && current && (
          <motion.div
            key="show"
            className="absolute inset-0 overflow-hidden pointer-events-none"
            exit={{ opacity: 0, transition: { duration: .16 } }}
          >
            <motion.div
              className="absolute inset-0 bg-ink bg-cover bg-center"
              style={{ backgroundImage: isGrand && current.act.motion === 'flip' ? `url(${hallRevolutionUrl})` : undefined }}
              initial={{ opacity: 0 }}
              animate={{ opacity: isGrand ? .9 : Math.min(.7, .3 + chain.length * .08) }}
              transition={{ duration: .12 }}
            />
            {chain.map((cutIn, index) => (
              <Hit
                key={cutIn.id}
                cutIn={cutIn}
                index={index}
                isCurrent={cutIn === current && !isFinale}
                character={characterOf(gameState, cutIn.playerId)}
              />
            ))}
            {isFinale && <ChainFinale count={chain.length} />}
            {chain.length >= 2 && !isFinale && <ChainCounter count={chain.length} />}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};

interface HitProps {
  cutIn: ActiveCutIn;
  index: number;
  isCurrent: boolean;
  character: ReturnType<typeof characterOf>;
}

const Hit: React.FC<HitProps> = ({ cutIn, index, isCurrent, character }) => {
  const isFullScreen = cutIn.act.isGrand && isCurrent;
  const tilt = isFullScreen ? -4 : index % 2 ? 2 : -3;
  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ zIndex: isCurrent ? 50 : index + 1 }}>
      <motion.div
        className={isFullScreen ? 'shrink-0 w-[108vw] h-[62vh]' : 'shrink-0 w-[min(980px,97vw)] h-[min(330px,38vh)]'}
        initial={{ scale: 2.1, opacity: 0, rotate: tilt * 4, x: '0vw', y: '-4vh' }}
        animate={isCurrent
          ? { scale: 1, opacity: 1, rotate: tilt, x: '0vw', y: '-4vh' }
          : { scale: .4, opacity: 1, ...STICKER_SLOTS[index % STICKER_SLOTS.length] }}
        transition={{ type: 'spring', stiffness: 720, damping: 34, mass: .7 }}
      >
        <CutInPanel cutIn={cutIn} character={character} />
      </motion.div>
    </div>
  );
};
