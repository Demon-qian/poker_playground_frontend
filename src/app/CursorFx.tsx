/**
 * 光标氛围层（第九阶段，B+E 方案）：
 * - B 光标光晕：fixed 光晕跟随指针（只动 transform，rAF 节流）
 * - E 面板聚光：给当前 hover 的 .glow-panel / .spotlight-panel 写入 --spot-x / --spot-y
 *
 * 硬约束：不隐藏系统指针、不拦截事件（pointer-events: none）；仅指针设备启用；
 * prefers-reduced-motion 下不挂监听（CSS 亦隐藏，双层保险）。
 * 媒体查询**动态同步**（八评 P0-1）：系统「减少动效」开关或外接鼠标变化时即时挂载 / 卸载监听。
 */
import { useEffect, useRef } from 'react';

const PANEL_SELECTOR = '.glow-panel, .spotlight-panel';

export function CursorFx() {
  const haloRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // matchMedia 缺失（jsdom / 老旧环境）时整体不启用
    if (typeof window.matchMedia !== 'function') return;
    const halo = haloRef.current;
    if (!halo) return;

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let attached = false;
    let frame = 0;
    let x = 0;
    let y = 0;
    let hoverTarget: Element | null = null;

    const apply = () => {
      frame = 0;
      halo.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      halo.style.opacity = '1';

      // 用 mousemove 的 event.target 定位面板（省去 elementFromPoint 命中测试）
      const panel = hoverTarget?.closest(PANEL_SELECTOR);
      if (panel instanceof HTMLElement) {
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--spot-x', `${x - rect.left}px`);
        panel.style.setProperty('--spot-y', `${y - rect.top}px`);
      }
    };

    const onMove = (event: MouseEvent) => {
      x = event.clientX;
      y = event.clientY;
      hoverTarget = event.target instanceof Element ? event.target : null;
      if (frame === 0) frame = requestAnimationFrame(apply);
    };

    const onLeave = () => {
      halo.style.opacity = '0';
    };

    const attach = () => {
      if (attached) return;
      attached = true;
      window.addEventListener('mousemove', onMove, { passive: true });
      document.addEventListener('mouseleave', onLeave);
    };

    const detach = () => {
      if (!attached) return;
      attached = false;
      if (frame !== 0) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      halo.style.opacity = '0';
    };

    /** 按当前媒体查询状态同步：指针设备且未减少动效 → 挂载；否则卸载 */
    const sync = () => {
      if (finePointer.matches && !reducedMotion.matches) {
        attach();
      } else {
        detach();
      }
    };

    sync();
    finePointer.addEventListener('change', sync);
    reducedMotion.addEventListener('change', sync);

    return () => {
      finePointer.removeEventListener('change', sync);
      reducedMotion.removeEventListener('change', sync);
      detach();
    };
  }, []);

  return <div ref={haloRef} aria-hidden="true" className="cursor-halo" />;
}
