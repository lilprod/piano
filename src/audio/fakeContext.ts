/** Faux AudioContext pour les tests : retient ce qui est programmé, sans produire de son. */

export class FakeParam {
  value: number;
  events: [string, number, number?][] = [];
  constructor(value = 0) {
    this.value = value;
  }
  setValueAtTime(value: number, time: number) {
    this.events.push(['set', value, time]);
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.events.push(['ramp', value, time]);
  }
  setTargetAtTime(value: number, time: number) {
    this.events.push(['target', value, time]);
  }
  cancelScheduledValues(time: number) {
    this.events.push(['cancel', time]);
  }
}

export class FakeNode {
  gain = new FakeParam(1);
  frequency = new FakeParam();
  detune = new FakeParam();
  playbackRate = new FakeParam(1);
  Q = new FakeParam();
  type = '';
  curve: Float32Array | null = null;
  buffer: unknown = null;
  outputs: FakeNode[] = [];
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  readonly kind: string;
  constructor(kind: string) {
    this.kind = kind;
  }
  connect(node: FakeNode) {
    this.outputs.push(node);
  }
  setPeriodicWave() {}
  start(time = 0) {
    this.startedAt = time;
  }
  stop(time = 0) {
    this.stoppedAt = time;
  }
}

export class FakeContext {
  currentTime = 10;
  sampleRate = 8000;
  state: 'running' | 'suspended' | 'interrupted' | 'closed' = 'suspended';
  resumeCalls = 0;
  nodes: FakeNode[] = [];
  destination = new FakeNode('destination');

  private make(kind: string) {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }
  createGain() {
    return this.make('gain');
  }
  createOscillator() {
    return this.make('oscillator');
  }
  createBufferSource() {
    return this.make('source');
  }
  createBiquadFilter() {
    return this.make('filter');
  }
  createWaveShaper() {
    return this.make('shaper');
  }
  createPeriodicWave() {
    return {};
  }
  createBuffer(_channels: number, length: number, sampleRate: number) {
    const data = new Float32Array(length);
    return { duration: length / sampleRate, getChannelData: () => data };
  }
  async resume() {
    this.resumeCalls++;
    this.state = 'running';
  }

  /** Oscillateurs et tampons lancés, dans l'ordre de création. */
  get started() {
    return this.nodes.filter((node) => node.startedAt !== null);
  }
  asAudioContext() {
    return this as unknown as AudioContext;
  }
}
