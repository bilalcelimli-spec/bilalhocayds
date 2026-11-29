CREATE TYPE "SubscriptionOrderStatus" AS ENUM ('PENDING', 'PAID', 'FAILED');

CREATE TABLE "SubscriptionOrder" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT,
    "planId" TEXT,
    "planName" TEXT NOT NULL,
    "billingCycle" "BillingCycle" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "status" "SubscriptionOrderStatus" NOT NULL DEFAULT 'PENDING',
    "subscriptionId" TEXT,
    "providerMessage" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SubscriptionOrder_referenceId_key" ON "SubscriptionOrder"("referenceId");
CREATE INDEX "SubscriptionOrder_userId_idx" ON "SubscriptionOrder"("userId");
CREATE INDEX "SubscriptionOrder_email_idx" ON "SubscriptionOrder"("email");
CREATE INDEX "SubscriptionOrder_status_createdAt_idx" ON "SubscriptionOrder"("status", "createdAt");

ALTER TABLE "SubscriptionOrder"
ADD CONSTRAINT "SubscriptionOrder_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "SubscriptionOrder"
ADD CONSTRAINT "SubscriptionOrder_planId_fkey"
FOREIGN KEY ("planId") REFERENCES "Plan"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
