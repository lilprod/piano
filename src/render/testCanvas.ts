/** Canvas factice pour les tests : enregistre les appels et les textes écrits. */
export function createTestCanvas(width = 0, height = 0) {
  const calls: string[] = [];
  const texts: { text: string; x: number; y: number }[] = [];
  const fills: string[] = [];
  const state: Record<string, unknown> = {};
  const context = new Proxy(state, {
    get(target, name: string) {
      if (name in target) return target[name];
      return (...args: unknown[]) => {
        if (args.some((arg) => typeof arg === 'number' && !Number.isFinite(arg))) {
          throw new Error(`${name} appelé avec ${args.join(', ')}`);
        }
        calls.push(name);
        if (name === 'fillText') texts.push({ text: String(args[0]), x: Number(args[1]), y: Number(args[2]) });
        if (name === 'fill' || name === 'fillRect') fills.push(String(target.fillStyle));
      };
    },
  });
  const canvas = { width, height, getContext: () => context } as unknown as HTMLCanvasElement;
  const reset = () => {
    calls.length = 0;
    texts.length = 0;
    fills.length = 0;
  };
  return { canvas, calls, texts, fills, reset, words: () => texts.map((entry) => entry.text) };
}
