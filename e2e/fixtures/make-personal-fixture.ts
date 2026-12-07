// Regenerates e2e/fixtures/personal-sample.png: invented personal data, one kind per line
// (the document numbers and the IBAN only pass their check digits), and one line of look-alikes.
// Run: node e2e/fixtures/make-personal-fixture.ts
import { writeTextImage } from "./text-image.ts";

await writeTextImage(
  "./personal-sample.png",
  [
    "Customer record",
    "email: ana.souza@example.com",
    "phone: +55 (11) 91234-5678",
    "CPF: 529.982.247-25",
    "CNPJ: 11.222.333/0001-81",
    "IBAN: GB82 WEST 1234 5698 7654 32",
    "host: 192.168.10.25",
    "order 1234567890 on 2024-05-01",
  ],
  { width: 820, height: 440, top: 20, step: 50 },
);
