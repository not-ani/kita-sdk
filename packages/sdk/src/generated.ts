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
      "/api/v1/applications",
      input,
      options,
    ).then((envelope) => envelope.data);
  }

  private async request<TEnvelope>(
    path: string,
    body: unknown,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const response = await this.fetchImplementation(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: options.signal,
    });
    const decoded: unknown = await response.json();
    if (!response.ok) {
      throw new UnderwriterError(response.status, decoded as ErrorResponse);
    }
    return decoded as TEnvelope;
  }
}
