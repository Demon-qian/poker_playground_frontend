/**
 * 光标氛围层（第九阶段，B+E 方案）：
 * - B 光标光晕：fixed 光晕跟随指针（只动 transform，rAF 节流）
 * - E 面板聚光：给当前 hover 的 .glow-panel / .spotlight-panel 写入 --spot-x / --spot-y
 *
 * 硬约束：不隐藏系统指针、不拦截事件（pointer-events: none）；仅指针设备启用；
 * prefers-reduced-motion 下不挂监听（CSS 亦隐藏，双层保险）。
 */
import { useEffect, useRef } from 'react';

const PANEL_SELECTOR = '.glow-panel, .spotlight-panel';

export function CursorFx() {
  const haloRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 触屏无 mousemove（且 :hover 会粘连）；reduced-motion 下不启用任何跟随动效。
    // matchMedia 缺失（jsdom / 老旧环境）时同样不启用。
    if (typeof window.matchMedia !== 'function') return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    const halo = haloRef.current;
    if (!halo) return;

    let frame = 0;
    let x = 0;
    let y = 0;

    const apply = () => {
      frame = 0;
      halo.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      halo.style.opacity = '1';

      const target = document.elementFromPoint(x, y);
      const panel = target?.closest(PANEL_SELECTOR);
      if (panel instanceof HTMLElement) {
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--spot-x', `${x - rect.left}px`);
        panel.style.setProperty('--spot-y', `${y - rect.top}px`);
      }
    };

    const onMove = (event: MouseEvent) => {
      x = event.clientX;
      y = event.clientY;
      if (frame === 0) frame = requestAnimationFrame(apply);
    };

    const onLeave = () => {
      halo.style.opacity = '0';
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return <div ref={haloRef} aria-hidden="true" className="cursor-halo" />;
}
