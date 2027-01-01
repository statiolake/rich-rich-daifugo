import { PropName } from './CutInAct';

const urls = import.meta.glob<string>('../../assets/props/*.webp', { eager: true, import: 'default', query: '?url' });

export const propUrl = (name: PropName): string => urls[`../../assets/props/${name}.webp`];

/** カットインの途中で絵が抜けないように、先に読み込む */
export function preloadProps(): void {
  for (const url of Object.values(urls)) new Image().src = url;
}
