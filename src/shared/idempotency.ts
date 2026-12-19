export interface IdempotentRecord {
  statusCode: number;
  responseBody: any;
  createdAt: number;
}

export class IdempotencyStore {
  private store = new Map<string, IdempotentRecord>();
  private ttlMs = 24 * 60 * 60 * 1000; // 24 hours

  public get(key: string): IdempotentRecord | undefined {
    const record = this.store.get(key);
    if (!record) return undefined;
    if (Date.now() - record.createdAt > this.ttlMs) {
      this.store.delete(key);
      return undefined;
    }
    return record;
  }

  public set(key: string, statusCode: number, responseBody: any): void {
    this.store.set(key, {
      statusCode,
      responseBody,
      createdAt: Date.now(),
    });
  }

  public clear(): void {
    this.store.clear();
  }
}

export const globalIdempotencyStore = new IdempotencyStore();
