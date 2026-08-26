import { Underwriter, type Application } from "../src/index.js";

const underwriter = new Underwriter({ apiKey: "explicit" });
const created: Promise<Application> = underwriter.createApplication({
  borrowerName: "Northstar Coffee",
});

void created;

// @ts-expect-error The API key is explicit and required.
new Underwriter({});

// @ts-expect-error borrowerName is required by the generated request type.
underwriter.createApplication({});

// @ts-expect-error JSON uses borrowerName rather than Python's internal snake_case name.
underwriter.createApplication({ borrower_name: "Northstar Coffee" });
