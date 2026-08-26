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

export interface CreditMemo {
  "applicationId": string;
  "generatedAt": string;
  "id": string;
  "recommendation": MemoRecommendation;
  "status": MemoStatus;
  "summary": string;
}

export interface CreditMemoEnvelope {
  "data": CreditMemo;
}

export interface CreditPicture {
  "annualRevenue": number;
  "applicationId": string;
  "debtServiceCoverageRatio": number;
  "ebitda": number;
  "riskRating": RiskRating;
  "totalDebt": number;
}

export interface CreditPictureEnvelope {
  "data": CreditPicture;
}

export interface Document {
  "applicationId": string;
  "contentType": string;
  "filename": string;
  "id": string;
  "status": DocumentStatus;
}

export interface DocumentEnvelope {
  "data": Document;
}

export type DocumentStatus = "uploaded";

export interface DocumentUploadRequest {
  "file": Blob;
}

export interface ErrorResponse {
  "code": string;
  "message": string;
}

export type MemoRecommendation = "approve" | "decline" | "review";

export type MemoStatus = "completed";

export interface Operation {
  "applicationId": string;
  "completionAt": string | null;
  "createdAt": string;
  "id": string;
  "kind": OperationKind;
  "status": OperationStatus;
}

export interface OperationEnvelope {
  "data": Operation;
}

export type OperationKind = "assessment" | "memo";

export type OperationStatus = "pending" | "succeeded";

export type RiskRating = "high" | "low" | "medium";

export interface FileInput {
  data: Blob;
  filename: string;
  contentType: string;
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
    return this.requestJson<ApplicationEnvelope>(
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
      undefined, {},
      options,
    ).then((envelope) => envelope.data);
  }

  /** Starts a durable assessment for an application with an uploaded document. */
  async startAssessment(id: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<OperationEnvelope>(
      "POST",
      `/api/v1/applications/${encodeURIComponent(id)}/assessment/run`,
      undefined, {},
      options,
    ).then((envelope) => envelope.data);
  }

  /** Retrieves the deterministic credit picture after assessment succeeds. */
  async getCreditPicture(id: string, options: RequestOptions = {}): Promise<CreditPicture> {
    return this.request<CreditPictureEnvelope>(
      "GET",
      `/api/v1/applications/${encodeURIComponent(id)}/credit`,
      undefined, {},
      options,
    ).then((envelope) => envelope.data);
  }

  /** Attaches one financial document to an existing application. */
  async uploadDocument(id: string, file: FileInput, options: RequestOptions = {}): Promise<Document> {
    return this.requestMultipart<DocumentEnvelope>(
      "POST",
      `/api/v1/applications/${encodeURIComponent(id)}/documents`,
      file, "file",
      options,
    ).then((envelope) => envelope.data);
  }

  /** Retrieves the deterministic credit memo after generation succeeds. */
  async getMemo(id: string, options: RequestOptions = {}): Promise<CreditMemo> {
    return this.request<CreditMemoEnvelope>(
      "GET",
      `/api/v1/applications/${encodeURIComponent(id)}/memo`,
      undefined, {},
      options,
    ).then((envelope) => envelope.data);
  }

  /** Starts durable memo generation after the credit picture is ready. */
  async generateMemo(id: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<OperationEnvelope>(
      "POST",
      `/api/v1/applications/${encodeURIComponent(id)}/memo/generate`,
      undefined, {},
      options,
    ).then((envelope) => envelope.data);
  }

  /** Retrieves the current state of a durable operation. */
  async getOperation(id: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<OperationEnvelope>(
      "GET",
      `/api/v1/operations/${encodeURIComponent(id)}`,
      undefined, {},
      options,
    ).then((envelope) => envelope.data);
  }

  private requestJson<TEnvelope, TBody extends object = object>(
    method: "GET" | "POST",
    path: string,
    body: TBody,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    return this.request(
      method,
      path,
      JSON.stringify(body),
      { "content-type": "application/json" },
      options,
    );
  }

  private requestMultipart<TEnvelope>(
    method: "GET" | "POST",
    path: string,
    file: FileInput,
    fieldName: string,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const body = new FormData();
    body.append(fieldName, new Blob([file.data], { type: file.contentType }), file.filename);
    return this.request(method, path, body, {}, options);
  }

  private async request<TEnvelope>(
    method: "GET" | "POST",
    path: string,
    body: BodyInit | undefined,
    headers: Record<string, string>,
    options: RequestOptions,
  ): Promise<TEnvelope> {
    const requestInit: RequestInit = {
      method,
      headers: { authorization: `Bearer ${this.apiKey}`, ...headers },
      signal: options.signal,
    };
    if (body !== undefined) requestInit.body = body;
    const response = await this.fetchImplementation(`${this.baseUrl}${path}`, requestInit);
    const decoded = await response.json();
    if (!response.ok) {
      // SAFETY: Error responses are defined by the generated contract as ErrorResponse.
      throw new UnderwriterError(response.status, decoded as ErrorResponse);
    }
    // SAFETY: TEnvelope is selected from the generated operation's declared success envelope.
    return decoded as TEnvelope;
  }
}
