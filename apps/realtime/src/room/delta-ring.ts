export type DeltaEntry = { seq: number; json: string; bytes: number };
export type KeyEntry = { seq: number; isKey: true };
export type RingEntry = DeltaEntry | KeyEntry;

export type DeltaRingOptions = {
  maxEntries?: number;
  maxBytes?: number;
};

/**
 * 최근 sequenced frame을 보관하는 bounded ring.
 * 개수(기본 512)와 delta 직렬화 크기 합(기본 512 KiB)을 모두 넘지 않도록 오래된 것부터 버린다.
 * keyframe 자리는 `isKey` 표식만 남겨 그 구간을 delta로 재생하지 못하게 막는다.
 */
export class DeltaRing {
  private entries: RingEntry[] = [];
  private head = 0;
  private totalBytes = 0;
  private readonly maxEntries: number;
  private readonly maxBytes: number;

  constructor(options: DeltaRingOptions = {}) {
    this.maxEntries = options.maxEntries ?? 512;
    this.maxBytes = options.maxBytes ?? 512 * 1024;
  }

  get size() {
    return this.entries.length - this.head;
  }

  get bytes() {
    return this.totalBytes;
  }

  pushDelta(seq: number, json: string, bytes = Buffer.byteLength(json)) {
    this.push({ seq, json, bytes });
  }

  pushKey(seq: number) {
    this.push({ seq, isKey: true });
  }

  clear() {
    this.entries = [];
    this.head = 0;
    this.totalBytes = 0;
  }

  /**
   * `[fromSeq..toSeq]`의 모든 seq가 연속으로 남아 있고 keyframe 표식이 없으면
   * 그 delta들과 크기 합을 돌려준다. 하나라도 빠졌으면 null.
   */
  covers(
    fromSeq: number,
    toSeq: number,
  ): { entries: DeltaEntry[]; bytes: number } | null {
    if (fromSeq > toSeq) return { entries: [], bytes: 0 };
    if (this.size === 0) return null;
    const first = this.entries[this.head].seq;
    const startIndex = this.head + (fromSeq - first);
    const endIndex = this.head + (toSeq - first);
    if (startIndex < this.head || endIndex >= this.entries.length) return null;
    const result: DeltaEntry[] = [];
    let bytes = 0;
    for (let index = startIndex; index <= endIndex; index += 1) {
      const entry = this.entries[index];
      if (entry.seq !== fromSeq + (index - startIndex) || "isKey" in entry) {
        return null;
      }
      result.push(entry);
      bytes += entry.bytes;
    }
    return { entries: result, bytes };
  }

  private push(entry: RingEntry) {
    const last = this.size > 0 ? this.entries[this.entries.length - 1] : null;
    if (last && entry.seq !== last.seq + 1) {
      // seq가 연속이 아니면(재시작 등) 이전 기록으로는 재생할 수 없다.
      this.clear();
    }
    this.entries.push(entry);
    if (!("isKey" in entry)) this.totalBytes += entry.bytes;
    while (
      this.size > this.maxEntries ||
      (this.totalBytes > this.maxBytes && this.size > 0)
    ) {
      const evicted = this.entries[this.head];
      this.head += 1;
      if (!("isKey" in evicted)) this.totalBytes -= evicted.bytes;
    }
    if (this.head > 1024 && this.head * 2 > this.entries.length) {
      this.entries = this.entries.slice(this.head);
      this.head = 0;
    }
  }
}
