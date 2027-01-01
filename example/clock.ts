/** What the card took for each pass by its own clock (`timestamp-query`), in milliseconds: a mean that runs along. */
export class Clock {
  readonly ms = new Map<string, number>();
  private names: string[] = [];
  private readonly set: GPUQuerySet | null;
  private readonly told: GPUBuffer | null = null;
  private readonly free: GPUBuffer[] = [];
  private since = {};

  constructor(private readonly device: GPUDevice) {
    this.set = device.features.has('timestamp-query') ? device.createQuerySet({ type: 'timestamp', count: 32 }) : null;
    if (this.set) this.told = device.createBuffer({ size: 256, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
  }

  /** Begins anew: what is still under way is not counted. */
  clear(): void {
    this.ms.clear();
    this.since = {};
  }

  /** For a pass's `timestampWrites`; passes of one name are added up. */
  of(name: string): { querySet: GPUQuerySet; beginningOfPassWriteIndex: number; endOfPassWriteIndex: number } | undefined {
    if (!this.set || this.names.length === 16) return undefined;
    const at = this.names.push(name) * 2 - 2;
    return { querySet: this.set, beginningOfPassWriteIndex: at, endOfPassWriteIndex: at + 1 };
  }

  /** Sends the frame to the card, and reads what it took once that is known. */
  submit(enc: GPUCommandEncoder): void {
    const { names, since } = this;
    this.names = [];
    const { set, told, device } = this;
    if (!set || !told || !names.length) return device.queue.submit([enc.finish()]);
    const read = this.free.pop() ?? device.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.resolveQuerySet(set, 0, names.length * 2, told, 0);
    enc.copyBufferToBuffer(told, 0, read, 0, 256);
    device.queue.submit([enc.finish()]);
    void read.mapAsync(GPUMapMode.READ).then(() => {
      const t = new BigUint64Array(read.getMappedRange());
      const sums = new Map<string, number>();
      names.forEach((name, i) => sums.set(name, (sums.get(name) ?? 0) + Number(t[i * 2 + 1]! - t[i * 2]!) / 1e6));
      read.unmap();
      this.free.push(read);
      if (since !== this.since) return;
      // (Now and then a card gives a time that makes no sense.)
      for (const [name, v] of sums) if (v >= 0 && v < 500) this.ms.set(name, this.ms.has(name) ? this.ms.get(name)! * 0.95 + v * 0.05 : v);
    }, () => undefined);
  }
}
