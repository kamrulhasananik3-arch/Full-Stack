import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private _isDark = new BehaviorSubject<boolean>(true);
  isDark$ = this._isDark.asObservable();

  get isDark() { return this._isDark.value; }

  constructor() {
    const stored = localStorage.getItem('theme');
    const dark = stored !== 'light';
    this._isDark.next(dark);
    document.documentElement.classList.toggle('light', !dark);
    document.body.style.background = dark ? '#0f1014' : '#f5f5f5';
  }

  toggle(originX: number, originY: number): void {
    const newIsDark = !this.isDark;
    const newBg = newIsDark ? '#0f1014' : '#f5f5f5';

    const maxR = Math.ceil(
      Math.hypot(
        Math.max(originX, window.innerWidth  - originX),
        Math.max(originY, window.innerHeight - originY)
      )
    ) + 20;

    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '9998';
    overlay.style.pointerEvents = 'none';
    overlay.style.background = newBg;
    overlay.style.clipPath = `circle(0px at ${originX}px ${originY}px)`;
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.style.transition = 'clip-path 0.65s cubic-bezier(0.4,0,0.2,1)';
        overlay.style.clipPath = `circle(${maxR}px at ${originX}px ${originY}px)`;
      });
    });

    overlay.addEventListener('transitionend', () => {
      document.documentElement.classList.toggle('light', !newIsDark);
      document.body.style.background = newBg;
      this._isDark.next(newIsDark);
      localStorage.setItem('theme', newIsDark ? 'dark' : 'light');
      document.body.removeChild(overlay);
    }, { once: true });
  }
}
