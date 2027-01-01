/** 画面の縁で交互に灯る電飾 */
export const MarqueeFrame: React.FC = () => (
  <div className="absolute inset-0 z-[55]">
    {['inset-x-0 top-0 h-6', 'inset-x-0 bottom-0 h-6', 'inset-y-0 left-0 w-6', 'inset-y-0 right-0 w-6'].map(edge => (
      <div key={edge} className={`marquee absolute ${edge}`} />
    ))}
  </div>
);
