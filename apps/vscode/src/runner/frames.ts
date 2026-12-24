/** Splits the driver's stdout into printed output and results. Mirrors judge-harness/src/frames.rs. */
export type Piece = { text: Buffer } | { frame: unknown } | { broken: string };

export class FrameParser {
  private readonly marker: Buffer;
  private buf: Buffer = Buffer.alloc(0);
  private inFrame = false;
  private scanned = 0;

  constructor(
    nonce: string,
    private readonly maxFrame: number,
  ) {
    this.marker = Buffer.from(`\x1eIPP${nonce}\x1f`);
  }

  push(chunk: Buffer): Piece[] {
    this.buf = Buffer.concat([this.buf, chunk]);
    const out: Piece[] = [];
    for (;;) {
      if (this.inFrame) {
        const end = this.buf.indexOf(0x0a, this.scanned);
        if (end < 0) {
          this.scanned = this.buf.length;
          if (this.buf.length <= this.maxFrame) return out;
          this.buf = Buffer.alloc(0);
          this.scanned = 0;
          this.inFrame = false;
          out.push({ broken: 'the returned value is too large' });
          return out;
        }
        const body = this.buf.subarray(0, end).toString('utf8');
        this.buf = this.buf.subarray(end + 1);
        this.scanned = 0;
        this.inFrame = false;
        try {
          out.push({ frame: JSON.parse(body) });
        } catch {
          out.push({ broken: 'the result could not be read' });
        }
        continue;
      }
      const at = this.buf.indexOf(this.marker);
      if (at >= 0) {
        if (at > 0) out.push({ text: this.buf.subarray(0, at) });
        this.buf = this.buf.subarray(at + this.marker.length);
        this.inFrame = true;
        continue;
      }
      const emit = this.buf.length - this.partialMarker();
      if (emit > 0) {
        out.push({ text: this.buf.subarray(0, emit) });
        this.buf = this.buf.subarray(emit);
      }
      return out;
    }
  }

  /** Length of the longest tail that could still become a marker. */
  private partialMarker(): number {
    for (let k = Math.min(this.marker.length - 1, this.buf.length); k > 0; k--)
      if (this.buf.subarray(this.buf.length - k).equals(this.marker.subarray(0, k))) return k;
    return 0;
  }
}
