import { Character, Expression } from '../../characters/cast';
import { Portrait } from './Portrait';

interface FacePortraitProps {
  character: Character;
  expression: Expression;
  className?: string;
}

/** 立ち絵の頭から肩までを、親の枠いっぱいに切り出す。枠の縦横比や立ち絵の構図が違っても、顔の大きさと位置が揃う */
export const FacePortrait: React.FC<FacePortraitProps> = ({ character, expression, className = '' }) => {
  const { face } = character.portraits[expression];
  // 枠の幅に対する割合（%）。margin の % は縦方向でも親の幅を基準にするので、高さもこの単位で計算できる
  const faceHeight = 56;
  const height = faceHeight / face.size;
  const width = height * 3 / 4;
  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`}>
      <Portrait
        character={character}
        expression={expression}
        className="absolute max-w-none top-1/2"
        style={{ width: `${width}%`, left: `${50 - face.x * width}%`, marginTop: `${-face.y * height}%` }}
      />
    </div>
  );
};
