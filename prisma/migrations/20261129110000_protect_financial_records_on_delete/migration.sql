-- Paket, canlı ders veya sınav silindiğinde ödeme/abonelik kayıtlarının
-- zincirleme silinmesini engelle.
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_planId_fkey";
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "LiveClassPurchase" DROP CONSTRAINT "LiveClassPurchase_liveClassId_fkey";
ALTER TABLE "LiveClassPurchase" ADD CONSTRAINT "LiveClassPurchase_liveClassId_fkey"
  FOREIGN KEY ("liveClassId") REFERENCES "LiveClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExamPurchase" DROP CONSTRAINT "ExamPurchase_examModuleId_fkey";
ALTER TABLE "ExamPurchase" ADD CONSTRAINT "ExamPurchase_examModuleId_fkey"
  FOREIGN KEY ("examModuleId") REFERENCES "ExamModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Kullanıcı silindiğinde denetim kayıtları korunur.
ALTER TABLE "AdminAuditLog" ALTER COLUMN "actorUserId" DROP NOT NULL;
ALTER TABLE "AdminAuditLog" DROP CONSTRAINT "AdminAuditLog_actorUserId_fkey";
ALTER TABLE "AdminAuditLog" ADD CONSTRAINT "AdminAuditLog_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
