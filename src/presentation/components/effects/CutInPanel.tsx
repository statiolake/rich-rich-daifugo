import { motion } from 'framer-motion';
import { Character } from '../../characters/cast';
import { CUT_IN_COLORS } from '../../cutin/cutInColors';
import { ActiveCutIn } from '../../store/cutInStore';
import { Portrait } from '../player/Portrait';
import { CutInProp } from './CutInProp';
import { SpeedLines } from './SpeedLines';

interface CutInPanelProps {
  cutIn: ActiveCutIn;
  character: Character;
}

const FRAME = 'polygon(1.5% 0, 100% 5%, 98.5% 100%, 0 95%)';
/** 斬られた上半分と下半分 */
const HALVES = [
  { clipPath: 'polygon(-5% -5%, 105% -5%, 105% 34%, -5% 66%)', x: '-1.6%', y: '-4%' },
  { clipPath: 'polygon(-5% 66%, 105% 34%, 105% 105%, -5% 105%)', x: '1.6%', y: '4%' },
];

/** 漫画の1コマのように、起こした人・効果の名前・絵・説明を見せる。親の大きさに合わせて伸び縮みする */
export const CutInPanel: React.FC<CutInPanelProps> = ({ cutIn, character }) => {
  const body = <PanelBody cutIn={cutIn} character={character} />;
  switch (cutIn.act.motion) {
    case 'slash':
      return (
        <div className="relative w-full h-full">
          {HALVES.map(({ clipPath, x, y }) => (
            <motion.div
              key={y}
              className="absolute inset-0"
              style={{ clipPath }}
              initial={{ x: '0%', y: '0%' }}
              animate={{ x, y }}
              transition={{ delay: .17, duration: .12, ease: 'easeOut' }}
            >
              {body}
            </motion.div>
          ))}
          <motion.div
            className="absolute -left-[10%] top-1/2 w-[120%] h-[5%] bg-white"
            style={{ rotate: -6.5, boxShadow: '0 0 40px #fff', clipPath: 'polygon(0 50%, 50% 0, 100% 50%, 50% 100%)' }}
            initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: [0, 1, 1], opacity: [1, 1, 0] }}
            transition={{ delay: .08, duration: .3, times: [0, .35, 1] }}
          />
        </div>
      );
    case 'flip':
      return (
        <motion.div
          className="w-full h-full"
          initial={{ rotate: -180 }}
          animate={{ rotate: [-180, -180, 10, 0] }}
          transition={{ duration: .42, times: [0, .2, .8, 1], ease: 'easeOut' }}
        >
          {body}
        </motion.div>
      );
    default:
      return body;
  }
};

const PanelBody: React.FC<CutInPanelProps> = ({ cutIn: { effect, variant, act }, character }) => {
  const { light, dark } = CUT_IN_COLORS[variant];
  const { face } = character.portraits.fierce;
  // コマの高さに対する割合（%）
  const portraitHeight = 60 / face.size;

  return (
    <div className="relative w-full h-full" style={{ containerType: 'size', filter: `drop-shadow(0 0 22px ${light}aa)` }}>
      <div className="absolute inset-0 bg-cream" style={{ clipPath: FRAME }} />
      <div
        className="absolute inset-[max(3px,1.6cqh)] overflow-hidden"
        style={{ clipPath: FRAME, background: `linear-gradient(115deg, ${dark} 8%, ${light} 46%, ${dark})` }}
      >
        <div className="cutin-halftone absolute inset-0" />
        <SpeedLines />
        <div
          className="absolute left-[17%] aspect-[3/4]"
          style={{
            height: `${portraitHeight}%`, top: `${46 - face.y * portraitHeight}%`, transform: `translateX(${-face.x * 100}%)`,
          }}
        >
          <motion.div
            className="h-full"
            style={{ filter: `drop-shadow(10px 6px 0 ${dark})` }}
            initial={{ x: '-90%' }}
            animate={{ x: ['-90%', '0%', '4%'] }}
            transition={{ duration: 1.8, times: [0, .1, 1], ease: ['easeOut', 'linear'] }}
          >
            <Portrait character={character} expression="fierce" className="h-full max-w-none" />
          </motion.div>
        </div>
        <CutInProp name={act.prop} motion={act.motion} />
        {act.motion === 'bind' && <BindingTapes />}
        <Title text={effect} light={light} dark={dark} />
        <p
          className="absolute inset-x-0 bottom-0 h-[15%] pr-[6%] flex items-center justify-end bg-gradient-to-l from-ink via-ink/90 to-transparent font-bold whitespace-nowrap text-white"
          // 長い説明も1行に収める
          style={{ fontSize: `min(21px, 8.5cqh, ${86 / act.description.length}cqw)` }}
        >
          {act.description}
        </p>
      </div>
    </div>
  );
};

/** 叩きつけられる効果の名前 */
const Title: React.FC<{ text: string; light: string; dark: string }> = ({ text, light, dark }) => {
  const letters = [...text];
  return (
    <div
      // 絵の顔が隠れないように、下に寄せる。長くて小さくなる名前は、縦に伸ばして迫力を保つ
      className="absolute left-[25%] right-[6%] bottom-[15%] flex items-end justify-center whitespace-nowrap origin-bottom"
      style={{ transform: letters.length >= 6 ? 'scaleY(1.4)' : undefined }}
    >
      {letters.map((letter, i) => (
        <motion.span
          key={i}
          className="font-brush leading-none text-white"
          style={{
            // 長い名前でも、顔の右側に1行で収める
            fontSize: `min(50cqh, ${68 / letters.length}cqw)`,
            WebkitTextStroke: `.14em ${dark}`,
            paintOrder: 'stroke fill',
            filter: `drop-shadow(0 .05em 0 #000) drop-shadow(0 0 .12em ${light})`,
          }}
          initial={{ scale: 4, opacity: 0, rotate: i % 2 ? 24 : -24 }}
          animate={{ scale: [4, .88, 1.04, 1], opacity: 1, rotate: [i % 2 ? 24 : -24, i % 2 ? -5 : 5, i % 2 ? 2 : -2] }}
          transition={{ delay: .05 + i * .022, duration: .24, ease: 'easeOut' }}
        >
          {letter}
        </motion.span>
      ))}
    </div>
  );
};

/** 左右から走ってきて、コマを縛り上げる帯 */
const BindingTapes: React.FC = () => (
  <>
    {[{ top: '14%', rotate: 9, from: '-110%' }, { top: '66%', rotate: -8, from: '110%' }].map(({ top, rotate, from }) => (
      <div key={top} className="absolute -inset-x-[5%] h-[15%]" style={{ top, rotate: `${rotate}deg` }}>
        <motion.div
          className="h-full"
          style={{
            background: 'repeating-linear-gradient(115deg, #ffd400 0 5cqh, #16101f 5cqh 10cqh)',
            boxShadow: '0 1cqh 2cqh #000a, inset 0 0 0 .8cqh #ffd400',
          }}
          initial={{ x: from }}
          animate={{ x: '0%' }}
          transition={{ duration: .2, delay: .08, ease: 'easeOut' }}
        />
      </div>
    ))}
  </>
);
