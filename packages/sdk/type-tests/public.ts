import { Underwriter, type Application, type Document } from "../src/index.js";

const underwriter = new Underwriter({ apiKey: "explicit" });
const created: Promise<Application> = underwriter.createApplication({
  borrowerName: "Northstar Coffee",
});

void created;

const uploaded: Promise<Document> = underwriter.uploadDocument("app_123", {
  data: new Blob(["financials"]),
  filename: "financials.txt",
  contentType: "text/plain",
});

void uploaded;

// @ts-expect-error The API key is explicit and required.
new Underwriter({});

// @ts-expect-error borrowerName is required by the generated request type.
underwriter.createApplication({});

// @ts-expect-error JSON uses borrowerName rather than Python's internal snake_case name.
underwriter.createApplication({ borrower_name: "Northstar Coffee" });

// @ts-expect-error The SDK accepts a Blob boundary, not a filesystem path.
underwriter.uploadDocument("app_123", "./financials.pdf");

// @ts-expect-error Multipart metadata is required alongside the Blob.
underwriter.uploadDocument("app_123", { data: new Blob() });
