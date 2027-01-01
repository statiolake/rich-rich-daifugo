import { Character, Expression } from '../../characters/cast';

interface PortraitProps {
  character: Character;
  expression: Expression;
  className?: string;
  style?: React.CSSProperties;
}

/** 腰から上の立ち絵（縦横比 3:4） */
export const Portrait: React.FC<PortraitProps> = ({ character, expression, className, style }) => (
  <img src={character.portraits[expression].url} alt="" draggable={false} className={className} style={style} />
);
