# MATCHPULSE (1. aşama)

## Kurulum
1. `npm install`, sonra `.env.example` dosyasını `.env.local` olarak kopyalayın.
2. `API_FOOTBALL_KEY` ekleyin. Boşsa DEMO MODU açılır.
3. Supabase projesinde SQL Editor ile `supabase/migrations/001_core.sql` dosyasını çalıştırın. Kayıtta `birth_date` metadata olarak gönderilmelidir.
4. İlk yönetici (SQL Editor): `update profiles set role='admin' where id='<kullanıcı-id>';`
5. `npm run dev`, `npm test`, `npm run typecheck`, `npm run build`
6. Yayın: Vercel'e aktarın, ortam değişkenini orada tanımlayın.

Supabase: `.env.local` içine URL, anon anahtarı ve `SITE_URL` ekleyin. Authentication ayarlarında Site URL girin. E-posta şablonlarındaki bağlantılar:
- Onay: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
- Şifre: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`

Yeni girişte diğer oturumlar sonlandırılır; eski erişim belirteci süresi dolana kadar (varsayılan 1 saat) geçerli kalır.

## Mimari
Next.js (sunucu) → veri adapter'ı (API-Football) → Supabase (RLS) → analiz ve hesaplama (`lib/core.ts`)

## Sıradaki aşamalar
1. Cihaz yönetimi ekranı, ek hız sınırlama
2. Yönetici paneli
3. Favori ligler, kota takibi ve kalıcı önbellek
4. Model kalibrasyonu, rakip gücü, korner/kart/oyuncu modelleri, oran arşivi
5. Telefon push bildirimleri; `004_admin.sql` ve `005_support.sql`, `006_notifications.sql` dosyalarını sırayla çalıştırın
6. Bildirimler, service worker, KVKK metinleri, shadcn/ui, uçtan uca testler

## Merkezi önbellek
1. `002_cache.sql` dosyasını çalıştırın; `SUPABASE_SERVICE_ROLE_KEY` (gizli tutun), `CRON_SECRET` ve planınızın `API_DAILY_LIMIT` değerini ekleyin.
2. Supabase'de `pg_cron` ve `pg_net` eklentilerini açıp görevi kurun:
```sql
select cron.schedule('matchpulse', '* * * * *', $$ select net.http_get(url := 'https://SITE-ADRESINIZ/api/cron', headers := '{"Authorization":"Bearer GIZLI"}'::jsonb) $$);
```

## API koruması (007)
Canlıya almadan önce `007_api_guard.sql` çalıştırılmalıdır; çalışmazsa API'ye hiç istek gitmez. Girişsiz ziyaretçiler yalnızca önbelleği görür, bu yüzden dakikalık görev kurulmalıdır. SQL testleri: `bash tests/sql/run.sh` (boş bir PostgreSQL gerekir).
