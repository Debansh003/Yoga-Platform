-- CreateEnum
CREATE TYPE "CertificateRenderStatus" AS ENUM ('PENDING', 'RENDERING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "CertificateEventType" AS ENUM (
  'ISSUED',
  'RENDER_STARTED',
  'RENDER_SUCCEEDED',
  'RENDER_FAILED',
  'REVOKED',
  'REINSTATED',
  'REGENERATED',
  'EMAILED',
  'MANUAL_ISSUE'
);

-- AlterTable: CertificateTemplate
ALTER TABLE "CertificateTemplate"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "logoPath" TEXT,
  ADD COLUMN "signatureImagePath" TEXT,
  ADD COLUMN "sealPath" TEXT,
  ADD COLUMN "signerTitle" TEXT,
  ADD COLUMN "issuerName" TEXT NOT NULL DEFAULT 'ZenFlow Yoga',
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "CertificateTemplate_isActive_idx" ON "CertificateTemplate"("isActive");
CREATE UNIQUE INDEX "CertificateTemplate_single_default_key"
  ON "CertificateTemplate"("isDefault") WHERE "isDefault" = true;

-- AlterTable: Milestone
ALTER TABLE "Milestone"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "certificateTitle" TEXT NOT NULL DEFAULT 'Certificate of Completion',
  ADD COLUMN "bodyTemplate" TEXT NOT NULL DEFAULT 'has successfully completed {count} live yoga classes and {hours} hours of mindful practice at ZenFlow.',
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "Milestone_isActive_sortOrder_idx" ON "Milestone"("isActive", "sortOrder");

-- AlterTable: Certificate
ALTER TABLE "Certificate"
  DROP CONSTRAINT IF EXISTS "Certificate_userId_fkey",
  ADD COLUMN "templateVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "renderStatus" "CertificateRenderStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "holderName" TEXT NOT NULL DEFAULT 'ZenFlow Practitioner',
  ADD COLUMN "description" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "locale" "Locale" NOT NULL DEFAULT 'en',
  ADD COLUMN "metrics" JSONB,
  ADD COLUMN "pdfPath" TEXT,
  ADD COLUMN "pdfSha256" TEXT,
  ADD COLUMN "pdfSizeBytes" INTEGER,
  ADD COLUMN "renderAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastRenderError" TEXT,
  ADD COLUMN "revokedById" TEXT,
  ADD COLUMN "reinstatedAt" TIMESTAMP(3),
  ADD COLUMN "verifyCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "Certificate"
  ADD CONSTRAINT "Certificate_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Certificate_revokedById_fkey"
    FOREIGN KEY ("revokedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Certificate_status_idx" ON "Certificate"("status");
CREATE INDEX "Certificate_renderStatus_idx" ON "Certificate"("renderStatus");
CREATE INDEX "Certificate_milestoneId_issuedAt_idx" ON "Certificate"("milestoneId", "issuedAt");

-- CreateTable: CertificateEvent
CREATE TABLE "CertificateEvent" (
  "id" TEXT NOT NULL,
  "certificateId" TEXT NOT NULL,
  "type" "CertificateEventType" NOT NULL,
  "actorId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CertificateEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CertificateEvent_certificateId_createdAt_idx"
  ON "CertificateEvent"("certificateId", "createdAt");

ALTER TABLE "CertificateEvent"
  ADD CONSTRAINT "CertificateEvent_certificateId_fkey"
    FOREIGN KEY ("certificateId") REFERENCES "Certificate"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "CertificateEvent_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
