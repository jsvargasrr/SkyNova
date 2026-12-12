export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
  path: string;
  timestamp: string;
  correlationId?: string;
  database?: 'down';
}
