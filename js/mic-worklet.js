/* 마이크 소리를 박 찾기용 숫자로 줄이는 오디오 처리기(오디오 스레드에서 돈다).
   약 11ms(512샘플)마다 세 대역의 세기를 보낸다: 낮은 소리(킥, ~150Hz 아래), 가운데(스네어·손뼉), 높은 소리(하이햇, ~4kHz 위).
   보내는 시각은 오디오 시계(currentTime) 기준이라 드럼 재생 시계와 바로 맞춰 볼 수 있다. */
class OnsetBands extends AudioWorkletProcessor {
  constructor() {
    super();
    this.hop = 512; this.n = 0; this.acc = [0, 0, 0];
    const bq = (type, f, q) => {   // RBJ 바이쿼드 계수
      const w = 2 * Math.PI * f / sampleRate, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
      let b0, b1, b2; if (type === "lp") { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; } else { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
      const a0 = 1 + al; return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: -2 * cs / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
    };
    this.lo = bq("lp", 150, 0.7); this.hi = bq("hp", 4000, 0.7); this.mh = bq("hp", 150, 0.7); this.ml = bq("lp", 4000, 0.7);
  }
  run(f, x) { const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; return y; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      const a = this.acc;
      for (let i = 0; i < ch.length; i++) {
        const x = ch[i], l = this.run(this.lo, x), h = this.run(this.hi, x), m = this.run(this.ml, this.run(this.mh, x));
        a[0] += l * l; a[1] += m * m; a[2] += h * h;
        if (++this.n >= this.hop) {
          this.port.postMessage({ t: currentTime + (i + 1) / sampleRate, e: [a[0] / this.hop, a[1] / this.hop, a[2] / this.hop] });
          this.n = 0; a[0] = a[1] = a[2] = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("onset-bands", OnsetBands);
