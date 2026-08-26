// Generated from contracts/golden.openapi.json by @kita-lab/compiler v0.0.0. Do not edit.

export interface Application {
  "borrowerName": string;
  "createdAt": string;
  "id": string;
  "status": ApplicationStatus;
}

export interface ApplicationCreateRequest {
  "borrowerName": string;
}

export interface ApplicationEnvelope {
  "data": Application;
}

export type ApplicationStatus = "created";

export interface ErrorResponse {
  "code": string;
  "message": string;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface UnderwriterOptions {
  apiKey: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
}

export class UnderwriterError extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorResponse,
  ) {
    super(body.message);
    this.name = "UnderwriterError";
  }
}

export class Underwriter {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImplementation: typeof globalThis.fetch;

  constructor(options: UnderwriterOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
    this.fetchImplementation = options.fetch ?? globalThis.fetch;
  }

  /** Creates an application for a named borrower. */
  async createApplication(input: ApplicationCreateRequest, options: RequestOptions = {}): Promise<Application> {
    return this.request<ApplicationEnvelope>(
      "POST",
      "/api/v1/applications",
      input,
      options,
    ).then((envelope) => envelope.data);
  }

  /** Retrieves an application by identifier. */
  async getApplication(id: string, options: RequestOptions = {}): Promise<Application> {
    return this.request<ApplicationEnvelope>(
      "GET",
      `/api/v1/applications/${encodeURIComponent(id)}`,
      undefined,
      options,
    ).then((envelope) => envelope.data);
  }

  private async request<TEnvelope>(
    method: "GET" | "POST",
    path: string,
    body: unknown,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${this.apiKey}`,
    };
    const init: RequestInit = {
      method,
      headers,
      signal: options.signal,
    };
    if (body !== undefined) {
      headers["content-type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const response = await this.fetchImplementation(`${this.baseUrl}${path}`, init);
    const decoded: unknown = await response.json();
    if (!response.ok) {
      throw new UnderwriterError(response.status, decoded as ErrorResponse);
    }
    return decoded as TEnvelope;
  }
}
