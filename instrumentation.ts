/**
 * Sunucu tarafında oluşturulan tarih/saat metinleri (date-fns `format`, `getHours`,
 * hafta başlangıcı vb.) sunucunun yerel saat dilimini kullanır. Render UTC'de
 * çalıştığı için bu değerler İstanbul saatinden 3 saat geri görünüyordu.
 * TZ ortam değişkeni ayarlanmamışsa süreç saat dilimi İstanbul'a sabitlenir.
 * (Kritik ayrıştırma işlemleri ayrıca `src/lib/istanbul-time.ts` ile saat dilimi
 * bağımsız yapılır.)
 */
export function register() {
  if (!process.env.TZ) {
    process.env.TZ = "Europe/Istanbul";
  }
}
