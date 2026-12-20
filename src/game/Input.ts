const preventedKeys = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export class Input {
  private keys = new Set<string>();
  private pressedKeys = new Set<string>();
  private padKeys = new Set<string>();
  private pressedPadKeys = new Set<string>();
  private previousButtons = new Set<number>();
  private padX = 0;

  constructor() {
    window.addEventListener('keydown', (event) => {
      if (!this.keys.has(event.code)) this.pressedKeys.add(event.code);
      this.keys.add(event.code);
      if (preventedKeys.has(event.code)) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.padKeys.clear();
    });
  }

  update(): void {
    this.padKeys.clear();
    this.pressedPadKeys.clear();
    this.padX = 0;
    const pads = navigator.getGamepads?.();
    const pad = pads?.[0];
    if (!pad) {
      this.previousButtons.clear();
      return;
    }
    const buttons: Record<string, number> = {
      Space: 0,
      KeyE: 2,
      KeyR: 3,
      ShiftLeft: 5,
      KeyW: 7,
      Escape: 9,
      Enter: 9,
    };
    const nextButtons = new Set<number>();
    for (const [code, index] of Object.entries(buttons)) {
      const button = pad.buttons[index];
      if (!button) continue;
      if (button.pressed) {
        nextButtons.add(index);
        this.padKeys.add(code);
        if (!this.previousButtons.has(index)) this.pressedPadKeys.add(code);
      }
    }
    this.previousButtons = nextButtons;
    const axis = pad.axes[0] ?? 0;
    if (Math.abs(axis) > 0.18) this.padX = axis;
    if (axis < -0.35) this.padKeys.add('KeyA');
    if (axis > 0.35) this.padKeys.add('KeyD');
  }

  isDown(code: string): boolean {
    return this.keys.has(code) || this.padKeys.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressedKeys.has(code) || this.pressedPadKeys.has(code);
  }

  get lateral(): number {
    let value = this.padX;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) value -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) value += 1;
    return Math.max(-1, Math.min(1, value));
  }

  get throttle(): boolean {
    return this.isDown('KeyW') || this.isDown('ArrowUp');
  }

  get brake(): boolean {
    return this.isDown('KeyS') || this.isDown('ArrowDown');
  }

  consume(code: string): void {
    this.pressedKeys.delete(code);
    this.pressedPadKeys.delete(code);
  }

  endFrame(): void {
    this.pressedKeys.clear();
    this.pressedPadKeys.clear();
  }
}
