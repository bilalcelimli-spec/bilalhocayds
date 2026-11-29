import { isAbsolute, join, normalize, relative } from "node:path";

/**
 * Sınav PDF'leri (cevap anahtarı içerebilir) web kökünün (public/) dışında saklanır.
 * EXAM_UPLOAD_DIR ile kalıcı bir diske (ör. Render persistent disk) yönlendirilebilir.
 */
export const EXAM_UPLOAD_STORAGE_PREFIX = "exam-uploads";
const STORAGE_ROOT = process.env.EXAM_UPLOAD_DIR
  ? normalize(process.env.EXAM_UPLOAD_DIR)
  : join(process.cwd(), "storage");
export const EXAM_UPLOAD_ROOT = join(STORAGE_ROOT, EXAM_UPLOAD_STORAGE_PREFIX);

const LEGACY_PUBLIC_ROOT = join(process.cwd(), "public");

/** storageKey'i diskteki yola çevirir; dizin dışına çıkan anahtarları reddeder. */
export function resolveExamAssetPath(storageKey: string) {
  const isLegacy = storageKey.startsWith("uploads/");
  const root = isLegacy ? LEGACY_PUBLIC_ROOT : STORAGE_ROOT;
  const resolved = normalize(join(root, storageKey));
  const rel = relative(root, resolved);

  if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error("Invalid asset path");
  }

  return resolved;
}
