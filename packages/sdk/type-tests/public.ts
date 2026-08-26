import {
  Underwriter,
  type Application,
  type CreditMemo,
  type CreditPicture,
  type Document,
  type Operation,
} from "../src/index.js";

const underwriter = new Underwriter({ apiKey: "explicit" });
const created: Promise<Application> = underwriter.createApplication({
  borrowerName: "Northstar Coffee",
});
const retrieved: Promise<Application> = underwriter.getApplication("app_123", {
  signal: new AbortController().signal,
});

void created;
void retrieved;

const uploaded: Promise<Document> = underwriter.uploadDocument("app_123", {
  data: new Blob(["financials"]),
  filename: "financials.txt",
  contentType: "text/plain",
});

void uploaded;

const assessment: Promise<Operation> = underwriter.startAssessment("app_123");
const observed: Promise<Operation> = underwriter.getOperation("op_123", {
  signal: new AbortController().signal,
});

void assessment;
void observed;

const creditPicture: Promise<CreditPicture> = underwriter.getCreditPicture("app_123");
const memoOperation: Promise<Operation> = underwriter.generateMemo("app_123");
const memo: Promise<CreditMemo> = underwriter.getMemo("app_123");

void creditPicture;
void memoOperation;
void memo;

// @ts-expect-error The API key is explicit and required.
new Underwriter({});

// @ts-expect-error borrowerName is required by the generated request type.
underwriter.createApplication({});

// @ts-expect-error JSON uses borrowerName rather than Python's internal snake_case name.
underwriter.createApplication({ borrower_name: "Northstar Coffee" });

// @ts-expect-error The application identifier is required.
underwriter.getApplication();

// @ts-expect-error Application identifiers are strings.
underwriter.getApplication(123);

// @ts-expect-error Reads do not accept a request body.
underwriter.getApplication("app_123", { borrowerName: "Northstar Coffee" });

// @ts-expect-error Request options only expose cancellation.
underwriter.getApplication("app_123", { timeout: 1000 });

// @ts-expect-error The SDK accepts a Blob boundary, not a filesystem path.
underwriter.uploadDocument("app_123", "./financials.pdf");

// @ts-expect-error Multipart metadata is required alongside the Blob.
underwriter.uploadDocument("app_123", { data: new Blob() });

// @ts-expect-error Assessment starts have no request body.
underwriter.startAssessment("app_123", { borrowerName: "Northstar Coffee" });

// @ts-expect-error Operation identifiers are required.
underwriter.getOperation();

// @ts-expect-error Credit-picture reads require an application identifier.
underwriter.getCreditPicture();

// @ts-expect-error Credit-picture reads do not accept a request body.
underwriter.getCreditPicture("app_123", { calculate: true });

// @ts-expect-error Memo generation requires an application identifier.
underwriter.generateMemo();

// @ts-expect-error Memo generation has no request body.
underwriter.generateMemo("app_123", { creditPicture: true });

// @ts-expect-error Memo reads require an application identifier.
underwriter.getMemo();

// @ts-expect-error Memo reads do not accept a request body.
underwriter.getMemo("app_123", { includeDraft: true });
