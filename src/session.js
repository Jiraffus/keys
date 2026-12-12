export const sprintDuration = 30_000;

export class Session {
  constructor(text, mode, repairErrors = true) {
    this.text = text;
    this.mode = mode;
    this.repairErrors = repairErrors;
    this.position = 0;
    this.mistakes = new Set();
    this.words = 0;
    this.correct = 0;
    this.errors = 0;
    this.started = null;
    this.ended = null;
  }

  elapsed(now) {
    return this.started === null ? 0 : (this.ended ?? now) - this.started;
  }

  expire(now) {
    if (this.mode !== 'sprint' || this.ended !== null || this.elapsed(now) < sprintDuration) return false;
    this.ended = this.started + sprintDuration;
    return true;
  }

  get textComplete() {
    return this.position === this.text.length && this.mistakes.size === 0;
  }

  type(character, now) {
    if (this.ended !== null) return 'finished';
    if (this.expire(now)) return 'finished';
    if (this.position === this.text.length) return 'blocked';
    this.started ??= now;
    if (character !== this.text[this.position]) {
      this.errors++;
      if (this.repairErrors) {
        this.mistakes.add(this.position);
        this.position++;
      }
      return 'error';
    }
    this.correct++;
    this.position++;
    if (character === ' ' && this.position > 1 && this.text[this.position - 2] !== ' ') this.words++;
    if (this.textComplete && this.mode !== 'sprint') this.ended = now;
    return 'correct';
  }

  erase() {
    if (!this.repairErrors || this.ended !== null || this.position === 0) return false;
    this.position--;
    if (this.mistakes.delete(this.position)) return true;
    this.correct--;
    const character = this.text[this.position];
    if (character === ' ' && this.position > 0 && this.text[this.position - 1] !== ' ') this.words--;
    return true;
  }

  replaceText(text) {
    this.text = text;
    this.position = 0;
  }

  stats(now) {
    const elapsed = this.elapsed(now);
    const attempts = this.correct + this.errors;
    const charactersPerMinute = elapsed >= 1000 ? this.correct * 60_000 / elapsed : 0;
    const trailingWord = this.position === this.text.length && this.text.length > 0 && !/\s$/.test(this.text) ? 1 : 0;
    const wordsPerMinute = elapsed >= 1000 ? (this.words + trailingWord) * 60_000 / elapsed : 0;
    return {
      speed: Math.round(charactersPerMinute),
      wordsPerMinute: Math.round(wordsPerMinute),
      accuracy: attempts ? Math.round(this.correct / attempts * 100) : null,
      errors: this.errors,
      elapsed,
    };
  }
}
