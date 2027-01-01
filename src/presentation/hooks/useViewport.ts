import { useEffect, useState } from 'react';
import { Viewport } from '../utils/cardLayout';

const currentViewport = (): Viewport => ({ width: window.innerWidth, height: window.innerHeight });

/** ウィンドウの大きさ。変わると再描画される */
export function useViewport(): Viewport {
  const [viewport, setViewport] = useState(currentViewport);
  useEffect(() => {
    const update = () => setViewport(currentViewport());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return viewport;
}
