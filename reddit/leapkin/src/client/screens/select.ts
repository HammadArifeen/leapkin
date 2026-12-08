// Character select: the big character on a sticker pedestal, slowly turning
// sunburst rays in its colour, waving name label, arrows + swipe to flip
// (the old one hops off, the new one drops in), picked animation with
// confetti and a blip, locked silhouettes with their unlock condition.

import type { CharacterId } from '../../shared/api';
import { CHAR_STYLE, RAY_COLORS, ROSTER, charInfo, confettiColors } from '../chars';
import { PEDESTAL_FOOT_Y, PEDESTAL_H, PEDESTAL_W, confetti, drawPedestal, drawRays } from '../fx';
import { sfx } from '../sfx';
import { Sprite } from '../sprites';
import { $, el, pressable } from '../ui';

type Shown = { wrap: HTMLDivElement; sprite: Sprite };

const LOCKED_RAYS: [string, string] = ['#e2d2b4', '#ece0c8'];

export class CharacterSelect {
  private readonly stage = $('stage');
  private readonly heroWrap = $('hero-wrap');
  private readonly nameLabel = $('name-label');
  private readonly lockTag = $('lock-tag');
  private readonly roster = $('roster');
  private readonly rays: HTMLCanvasElement;
  private readonly pedestal: HTMLCanvasElement;
  private readonly prev = $('prev');
  private readonly next = $('next');

  private index = 0;
  private committedId: CharacterId = 'leapkin';
  private unlocked = new Set<CharacterId>(['leapkin', 'puff', 'volt', 'mochi']);
  private scale = 6;
  private current: Shown | null = null;
  private flipSeq = 0;
  private rosterButtons: { btn: HTMLButtonElement; sprite: Sprite; id: CharacterId }[] = [];
  private raysAngle = 0;
  private raysLast = 0;
  private raysRaf = 0;
  private raysOn = false;
  private rayColors: [string, string] = RAY_COLORS.leapkin;
  private readonly onCommit: (id: CharacterId) => void;

  constructor(onCommit: (id: CharacterId) => void) {
    this.onCommit = onCommit;
    const rays = document.getElementById('rays');
    const ped = document.getElementById('pedestal');
    if (!(rays instanceof HTMLCanvasElement) || !(ped instanceof HTMLCanvasElement)) throw new Error('stage canvases missing');
    this.rays = rays;
    this.pedestal = ped;
    this.buildRoster();
    this.bindInput();
    window.addEventListener('resize', () => this.layout());
  }

  get committed(): CharacterId {
    return this.committedId;
  }

  get displayedLocked(): boolean {
    const id = ROSTER[this.index]?.id;
    return id ? !this.unlocked.has(id) : false;
  }

  /** Sets the roster state without animation. */
  init(character: CharacterId, unlocked: CharacterId[]): void {
    this.unlocked = new Set(unlocked);
    const ok = this.unlocked.has(character) ? character : 'leapkin';
    this.committedId = ok;
    this.layout();
    this.show(Math.max(0, ROSTER.findIndex((c) => c.id === ok)), 1, false);
  }

  setUnlocked(unlocked: CharacterId[]): void {
    this.unlocked = new Set(unlocked);
    this.paintRoster();
    this.paintMeta();
  }

  /** Puts the committed character back on the stage (e.g. a locked one is showing). */
  showCommitted(animate = true): void {
    const i = ROSTER.findIndex((c) => c.id === this.committedId);
    if (i >= 0 && i !== this.index) this.show(i, i > this.index ? 1 : -1, animate);
  }

  flip(dir: 1 | -1): void {
    const n = ROSTER.length;
    this.show((this.index + dir + n) % n, dir, true);
  }

  /** The picked animation plus confetti (tap on the hero, or Start). */
  async celebrate(big = false): Promise<void> {
    const cur = this.current;
    if (!cur) return;
    if (this.displayedLocked) {
      sfx.locked();
      cur.wrap.animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }],
        { duration: 240, easing: 'steps(4)' }
      );
      return;
    }
    const seq = this.flipSeq;
    sfx.pick();
    window.setTimeout(() => this.burst(big ? 90 : 46, big ? 1.25 : 1), 260);
    await cur.sprite.picked();
    if (seq === this.flipSeq) cur.sprite.idle();
  }

  pause(): void {
    this.raysOn = false;
    cancelAnimationFrame(this.raysRaf);
    this.raysRaf = 0;
  }

  resume(): void {
    if (this.raysOn) return;
    this.raysOn = true;
    this.raysLast = performance.now();
    this.raysRaf = requestAnimationFrame((t) => this.spinRays(t));
  }

  private applyScale(s: number): void {
    if (s !== this.scale) {
      this.scale = s;
      this.current?.sprite.setScale(s);
    }
    this.stage.style.setProperty('--s', String(s));
    this.pedestal.style.width = `${PEDESTAL_W * s}px`;
    this.pedestal.style.height = `${PEDESTAL_H * s}px`;
    this.heroWrap.style.marginBottom = `${-(PEDESTAL_FOOT_Y + 1) * s}px`;
  }

  /** Recomputes the pixel scale from the viewport and positions the stage pieces. */
  layout(): void {
    const h = window.innerHeight;
    const w = Math.min(window.innerWidth, 440);
    let s = h < 620 ? 4 : h < 780 ? 5 : h < 900 ? 7 : 8;
    s = Math.min(s, Math.floor((w - 120) / 24));
    s = Math.max(3, s);
    this.applyScale(s);
    // Then shrink the hero until the start column fits: the top-3 panel, the
    // login link and Reddit's shorter webviews all eat into its room.
    const col = this.stage.closest<HTMLElement>('.col');
    while (col && s > 4 && col.scrollHeight > col.clientHeight + 1) {
      s--;
      this.applyScale(s);
    }

    // Rays use half the character's pixel size so they read finer than the hero.
    const rp = Math.max(2, Math.round(s / 2));
    const diameter = Math.min(w + 20, 24 * s * 2.1);
    const res = Math.max(16, Math.round(diameter / rp));
    if (this.rays.width !== res) {
      this.rays.width = res;
      this.rays.height = res;
    }
    this.rays.style.width = `${res * rp}px`;
    this.rays.style.height = `${res * rp}px`;
    // Centre rays and arrows on the hero once the flex layout has settled.
    requestAnimationFrame(() => {
      const heroMid = this.heroWrap.offsetTop + (24 * s) / 2 + s * 2;
      this.rays.style.top = `${heroMid - (res * rp) / 2}px`;
      this.rays.style.bottom = 'auto';
      this.rays.style.transform = 'translateX(-50%)';
      for (const a of [this.prev, this.next]) {
        a.style.top = `${heroMid - 26}px`;
        a.style.bottom = 'auto';
      }
      drawRays(this.rays, this.rayColors, this.raysAngle);
    });
  }

  // ---------------------------------------------------------------- private

  private show(index: number, dir: 1 | -1, animate: boolean): void {
    const info = ROSTER[index];
    if (!info) return;
    const seq = ++this.flipSeq;
    this.index = index;
    const id = info.id;
    const locked = !this.unlocked.has(id);
    this.paintMeta();
    this.paintRoster();

    const old = this.current;
    const wrap = el('div', 'hero');
    const sprite = new Sprite(id, this.scale, locked);
    wrap.appendChild(sprite.el);
    this.heroWrap.appendChild(wrap);
    this.current = { wrap, sprite };

    if (old) this.hopOff(old, dir, animate);
    if (!locked && id !== this.committedId) {
      this.committedId = id;
      this.onCommit(id);
    }
    if (!animate) {
      sprite.idle();
      return;
    }
    void this.dropIn(wrap, sprite, locked, seq);
  }

  private hopOff(old: Shown, dir: 1 | -1, animate: boolean): void {
    for (const a of old.wrap.getAnimations()) a.cancel();
    old.sprite.still(3, 1);
    if (!animate) {
      old.sprite.stop();
      old.wrap.remove();
      return;
    }
    const away = old.wrap.animate(
      [
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: `translate(${-dir * 36}px, -70px) rotate(${-dir * 8}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${-dir * 320}px, 90px) rotate(${-dir * 40}deg)`, opacity: 0 },
      ],
      { duration: 420, easing: 'cubic-bezier(.35,0,.85,.55)', fill: 'forwards' }
    );
    void away.finished
      .catch(() => undefined)
      .then(() => {
        old.sprite.stop();
        old.wrap.remove();
      });
  }

  private async dropIn(wrap: HTMLDivElement, sprite: Sprite, locked: boolean, seq: number): Promise<void> {
    sfx.flip();
    sprite.still(8, 1);
    const drop = wrap.animate(
      [
        { transform: 'translateY(-110vh)', easing: 'cubic-bezier(.55,0,1,.45)' },
        { transform: 'translateY(0) scale(1, 1)', offset: 0.62 },
        { transform: 'translateY(0) scale(1.28, 0.72)', offset: 0.72 },
        { transform: 'translateY(0) scale(0.9, 1.12)', offset: 0.86 },
        { transform: 'translateY(0) scale(1, 1)' },
      ],
      { duration: 560 }
    );
    window.setTimeout(() => {
      if (seq !== this.flipSeq) return;
      sfx.land();
      sprite.still(9, 1);
      this.dust();
    }, 350);
    await drop.finished.catch(() => undefined);
    if (seq !== this.flipSeq) return;
    if (locked) {
      sprite.idle();
      return;
    }
    await this.celebrate(false);
  }

  private burst(count: number, power: number): void {
    const r = this.heroWrap.getBoundingClientRect();
    const id = ROSTER[this.index]?.id ?? 'leapkin';
    confetti(r.left + r.width / 2, r.top + r.height * 0.45, confettiColors(id), count, power);
  }

  private dust(): void {
    const r = this.heroWrap.getBoundingClientRect();
    const y = r.bottom - this.scale * 4;
    confetti(r.left + r.width * 0.3, y, ['#ffffff', '#efe2c8', '#e4d1ae'], 8, 0.55);
    confetti(r.left + r.width * 0.7, y, ['#ffffff', '#efe2c8', '#e4d1ae'], 8, 0.55);
  }

  private paintMeta(): void {
    const info = ROSTER[this.index];
    if (!info) return;
    const locked = !this.unlocked.has(info.id);
    const style = CHAR_STYLE[info.id];
    this.nameLabel.replaceChildren();
    const name = info.name.toUpperCase();
    [...name].forEach((ch, i) => {
      const span = el('span', '', ch);
      span.style.setProperty('--i', String(i));
      this.nameLabel.appendChild(span);
    });
    this.nameLabel.style.color = locked ? '#8a7656' : info.id === 'mochi' ? '#b59276' : style.dk;
    const unlock = charInfo(info.id).unlock;
    const tagWasHidden = this.lockTag.hidden;
    this.lockTag.hidden = !locked;
    this.lockTag.textContent = locked && unlock ? `LOCKED: ${unlock.toUpperCase()}` : 'LOCKED';
    // The tag takes a row: refit the hero so START stays on screen.
    if (tagWasHidden !== this.lockTag.hidden) this.layout();
    this.rayColors = locked ? LOCKED_RAYS : RAY_COLORS[info.id];
    drawPedestal(this.pedestal, locked ? '#cdbb98' : style.base, locked ? '#a8946f' : style.sh, locked ? '#e2d2b4' : style.hi);
    drawRays(this.rays, this.rayColors, this.raysAngle);
  }

  private buildRoster(): void {
    this.roster.replaceChildren();
    this.rosterButtons = ROSTER.map((c, i) => {
      const btn = el('button', 'stk white');
      btn.setAttribute('aria-label', c.name);
      const sprite = new Sprite(c.id, 2, false, 'char-icon');
      btn.appendChild(sprite.el);
      pressable(btn);
      btn.addEventListener('click', () => {
        if (i === this.index) {
          void this.celebrate(false);
          return;
        }
        this.show(i, i > this.index ? 1 : -1, true);
      });
      this.roster.appendChild(btn);
      return { btn, sprite, id: c.id };
    });
  }

  private paintRoster(): void {
    this.rosterButtons.forEach(({ btn, sprite, id }, i) => {
      const locked = !this.unlocked.has(id);
      sprite.setChar(id, locked);
      const on = i === this.index;
      btn.classList.toggle('on', on);
      btn.classList.toggle('locked', locked);
      btn.classList.toggle('yellow', on && !locked);
      btn.classList.toggle('paper', locked && !on);
      btn.classList.toggle('red', on && locked);
      btn.classList.toggle('white', !on && !locked);
    });
  }

  private bindInput(): void {
    pressable(this.prev, () => undefined);
    pressable(this.next, () => undefined);
    this.prev.addEventListener('click', () => this.flip(-1));
    this.next.addEventListener('click', () => this.flip(1));

    let startX = 0;
    let startY = 0;
    let tracking = false;
    this.stage.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('button')) return;
      tracking = true;
      startX = e.clientX;
      startY = e.clientY;
    });
    window.addEventListener('pointerup', (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
        this.flip(dx < 0 ? 1 : -1);
        return;
      }
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && e.target instanceof Element && this.heroWrap.contains(e.target)) {
        void this.celebrate(false);
      }
    });
    window.addEventListener('pointercancel', () => {
      tracking = false;
    });
  }

  private spinRays(now: number): void {
    if (!this.raysOn) return;
    if (now - this.raysLast >= 66) {
      const dt = (now - this.raysLast) / 1000;
      this.raysLast = now;
      this.raysAngle = (this.raysAngle + dt * 0.22) % (Math.PI * 2);
      drawRays(this.rays, this.rayColors, this.raysAngle);
    }
    this.raysRaf = requestAnimationFrame((t) => this.spinRays(t));
  }
}
