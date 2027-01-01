import { Color } from 'three';

/** 場面の雰囲気。強さの逆転などで卓全体の色が変わる */
export type MoodName = 'calm' | 'revolution' | 'back' | 'chaos' | 'triumph';

export interface Mood {
  felt: Color;
  key: Color;
  accent: Color;
  /** 奥の景色に掛ける色 */
  sky: Color;
  /** 立ち上る火の粉の量（1秒あたり） */
  embers: number;
}

const mood = (felt: string, key: string, accent: string, sky: string, embers: number): Mood => ({
  felt: new Color(felt), key: new Color(key), accent: new Color(accent), sky: new Color(sky), embers,
});

export const MOODS: Record<MoodName, Mood> = {
  calm: mood('#0c6b55', '#ffe3b8', '#ffb84a', '#b9b4c8', 0),
  revolution: mood('#8a0f1f', '#ffb09a', '#ff3a1f', '#c05048', 46),
  back: mood('#124a9a', '#cfe0ff', '#3fa8ff', '#6a86c8', 10),
  chaos: mood('#56158a', '#f0c8ff', '#c34bff', '#8a56b8', 40),
  triumph: mood('#0c6b55', '#ffe0a0', '#ffd060', '#d8c8a8', 14),
};
