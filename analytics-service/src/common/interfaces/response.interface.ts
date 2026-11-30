export interface IApiBaseResponse {
  statusCode: number;
  timestamp: string;
  message: string | string[];
}

export interface IApiResponse<T = unknown> extends IApiBaseResponse {
  data: T;
}

export interface IErrorResponse extends IApiBaseResponse {
  path: string;
  method: string;
}
