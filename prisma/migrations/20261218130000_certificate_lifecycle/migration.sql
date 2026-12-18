-- Add lifecycle fields while preserving certificates issued before status tracking.
CREATE TYPE "CertificateStatus" AS ENUM ('PENDING_PARTNER', 'ISSUED', 'REVOKED');

ALTER TABLE "Certificate"
ADD COLUMN "issuer" TEXT NOT NULL DEFAULT 'The Coffee Yard Company Limited',
ADD COLUMN "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "reviewedById" TEXT,
ADD COLUMN "status" "CertificateStatus" NOT NULL DEFAULT 'PENDING_PARTNER',
ADD COLUMN "verificationUrl" TEXT;

UPDATE "Certificate"
SET "status" = 'ISSUED'
WHERE "code" IS NOT NULL;

ALTER TABLE "Certificate"
ALTER COLUMN "code" DROP NOT NULL,
ALTER COLUMN "issuedAt" DROP NOT NULL,
ALTER COLUMN "issuedAt" DROP DEFAULT;

CREATE INDEX "Certificate_status_requestedAt_idx" ON "Certificate"("status", "requestedAt");

ALTER TABLE "Certificate"
ADD CONSTRAINT "Certificate_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
