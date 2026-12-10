// Zod's settings for every schema here, imported first by each schema file (tutorialLines.ts gets it through
// era1Files.ts and card.ts, which load before its own body; zodSetup.test.ts checks). Jitless: Zod never builds a parser from a
// string of code. The web app's content security policy forbids that (packages/app/securityHeaders.ts), and Zod's
// probe for it (`Function("")`) would be refused and reported on every start. Results are the same either way; only
// the shortcut is gone.
import * as z from "zod";

z.config({ jitless: true });
