const MAX_ERRORS = 50;

export interface ErrorEntry {
  timestamp: string;
  message: string;
  err?: { message: string; stack?: string; type?: string };
  context?: Record<string, unknown>;
}

const buffer: ErrorEntry[] = [];

export function pushError(entry: ErrorEntry): void {
  if (buffer.length >= MAX_ERRORS) buffer.shift();
  buffer.push(entry);
}

export function getErrors(): ErrorEntry[] {
  return [...buffer].reverse();
}
