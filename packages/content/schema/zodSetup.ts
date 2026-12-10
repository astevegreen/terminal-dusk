// Zod's settings for every schema here, imported first by each schema file. Jitless: Zod never builds a parser from a
// string of code. The web app's content security policy forbids that (packages/app/securityHeaders.ts), and Zod's
// probe for it (`Function("")`) would be refused and reported on every start. Results are the same either way; only
// the shortcut is gone.
import * as z from "zod";

z.config({ jitless: true });
