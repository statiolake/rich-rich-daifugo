import hallRevolutionUrl from '../../../assets/scene/hall-revolution.webp';
import { AnimatePresence, motion } from 'framer-motion';
import { Character, characterOf } from '../../characters/cast';
import { ActiveCutIn, useCutInStore } from '../../store/cutInStore';
import { useGameStore } from '../../store/gameStore';
import { Portrait } from '../player/Portrait';
import { CUT_IN_COLORS } from './cutInColors';

/** 表示を始めてから、文字が画面に叩きつけられるまでの時間 */
export const CUT_IN_IMPACT_MS = 300;

/** 大きな効果を、画面全体で見せる */
export const GrandCutIn: React.FC = () => {
  const grand = useCutInStore(state => state.grand);
  const gameState = useGameStore(state => state.gameState);

  return (
    <AnimatePresence>
      {grand && gameState && (
        <GrandScene key={grand.id} cutIn={grand} character={characterOf(gameState, grand.playerId)} />
      )}
    </AnimatePresence>
  );
};

const GrandScene: React.FC<{ cutIn: ActiveCutIn; character: Character }> = ({ cutIn, character }) => {
  const { light, dark } = CUT_IN_COLORS[cutIn.variant];
  const letters = [...cutIn.effect];
  const { face } = character.portraits.fierce;
  // 帯の高さに対する割合（%）
  const portraitHeight = 66 / face.size;
  // 長い名前でも、顔の右側に1行で収める
  const fontSize = `min(27vh, ${62 / letters.length}vw)`;

  return (
    <motion.div
      className="absolute inset-0 overflow-hidden pointer-events-none"
      exit={{ opacity: 0 }}
      transition={{ duration: .22 }}
    >
      <motion.div
        className="absolute inset-0 bg-black bg-cover bg-center"
        style={{ backgroundImage: cutIn.effect.includes('革命') ? `url(${hallRevolutionUrl})` : undefined }}
        initial={{ opacity: 0 }}
        animate={{ opacity: cutIn.effect.includes('革命') ? .95 : .62 }}
        transition={{ duration: .18 }}
      />

      <motion.div
        className="absolute -inset-x-[10%] top-[22%] h-[56%] overflow-hidden"
        style={{
          rotate: -5,
          background: `linear-gradient(180deg, ${dark}, ${light} 50%, ${dark})`,
          boxShadow: `0 0 90px ${light}, inset 0 6px 0 #fff3c4, inset 0 -6px 0 #fff3c4`,
        }}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        exit={{ scaleY: 0 }}
        transition={{ duration: .2, ease: [.2, .9, .3, 1] }}
      >
        <SpeedLines />
        <div
          className="absolute left-[22%] aspect-[3/4]"
          style={{
            height: `${portraitHeight}%`, top: `${50 - face.y * portraitHeight}%`, transform: `translateX(${-face.x * 100}%)`,
          }}
        >
          <motion.div
            className="h-full"
            style={{ rotate: 5, filter: `drop-shadow(18px 10px 0 ${dark})` }}
            initial={{ x: '-90%' }}
            animate={{ x: ['-90%', '0%', '5%'] }}
            transition={{ duration: 2.1, times: [0, .14, 1], ease: ['easeOut', 'linear'] }}
          >
            <Portrait character={character} expression="fierce" className="h-full max-w-none" />
          </motion.div>
        </div>
      </motion.div>

      <div className="absolute inset-y-0 left-[34%] right-[2%] flex items-center justify-center" style={{ rotate: '-5deg' }}>
        {letters.map((letter, i) => (
          <motion.span
            key={i}
            className="font-brush leading-none"
            style={{
              fontSize,
              color: '#fff',
              WebkitTextStroke: `.06em ${dark}`,
              paintOrder: 'stroke fill',
              filter: `drop-shadow(0 .04em 0 #000) drop-shadow(0 0 .16em ${light})`,
            }}
            initial={{ scale: 4.5, opacity: 0, rotate: i % 2 ? 14 : -14 }}
            animate={{ scale: [4.5, 1, 1.05], opacity: [0, 1, 1], rotate: [i % 2 ? 14 : -14, 0, 0] }}
            transition={{
              delay: CUT_IN_IMPACT_MS / 1000 - .18 + i * .05, duration: 1.7, times: [0, .11, 1], ease: ['easeIn', 'linear'],
            }}
          >
            {letter}
          </motion.span>
        ))}
      </div>
    </motion.div>
  );
};

/** 帯の中を横に流れる線 */
const SpeedLines: React.FC = () => (
  <motion.div
    className="absolute inset-y-0 left-0 w-[200%]"
    initial={{ x: '0%' }}
    animate={{ x: '-50%' }}
    transition={{ duration: .5, ease: 'linear', repeat: Infinity }}
  >
    <svg className="w-full h-full" viewBox="0 0 2000 400" preserveAspectRatio="none">
      {/* 半分ずつ同じ模様にして、つなぎ目なく繰り返す */}
      {[0, 1000].flatMap(offset => Array.from({ length: 34 }, (_, i) => (
        <rect
          key={offset + i}
          x={offset + (i * 367) % 1000}
          y={(i * 83) % 400}
          width={120 + (i * 71) % 420}
          height={1 + (i % 4) * 1.6}
          fill={i % 3 ? '#fff' : '#000'}
          opacity={.16 + (i % 5) * .06}
        />
      )))}
    </svg>
  </motion.div>
);
