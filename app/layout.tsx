import "./globals.css";
export const metadata = { title: "MATCHPULSE", manifest: "/manifest.webmanifest" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr"><body>
      <header className="flex items-center gap-3 border-b border-line p-4">
        <img src="/logo.svg" alt="" width={32} height={32} />
        <a href="/" className="font-bold tracking-wide">MATCHPULSE</a><a href="/oneriler" className="ml-auto">Öneriler</a><a href="/kasa">Kasa</a><a href="/hesap" className="text-pulse">Hesabım</a>
      </header>
      <main className="mx-auto max-w-3xl p-4">{children}</main>
      <footer className="p-4 text-center text-xs text-mute">18+ içindir. Analizler kazanç garantisi vermez. <a className="underline" href="/bildirimler">Bildirimler</a> · <a className="underline" href="/performans">Performans</a> · <a className="underline" href="/destek">Destek</a> · <a className="underline" href="/yasal">Yasal bilgiler</a></footer>
    </body></html>
  );
}
