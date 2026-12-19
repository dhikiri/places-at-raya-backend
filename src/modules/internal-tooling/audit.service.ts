export interface AuditLogEntry {
  id: string;
  actorId: string;
  action: string;
  targetResource: string;
  details: any;
  timestamp: Date;
}

export class AuditService {
  private logs: AuditLogEntry[] = [];

  public log(actorId: string, action: string, targetResource: string, details: any): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      actorId,
      action,
      targetResource,
      details,
      timestamp: new Date(),
    };
    this.logs.push(entry);
    return entry;
  }

  public getLogs(limit = 50): AuditLogEntry[] {
    return this.logs.slice(-limit).reverse();
  }
}

export const globalAuditService = new AuditService();
