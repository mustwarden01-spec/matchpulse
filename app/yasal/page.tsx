const TEXTS = [
  ["KVKK aydınlatma metni (taslak)", "Veri sorumlusu: [UNVAN, ADRES, İLETİŞİM]. E-posta, doğum tarihi, üyelik, sanal kasa, kupon ve destek kayıtları; hesabın yönetimi, yaş kontrolü ve hizmetin sunulması için işlenir. Hukuki sebep: [BELİRTİN]. Veriler Supabase ve barındırma sağlayıcısında tutulur; yurt dışı aktarım dayanağı: [BELİRTİN]. Saklama süresi: [BELİRTİN]. KVKK 11. madde haklarınız için [İLETİŞİM] adresine başvurabilirsiniz."],
  ["Kullanım şartları (taslak)", "Hizmet 18 yaş ve üzeri içindir. Analizler istatistiksel tahmindir, kazanç garantisi değildir. Uygulama bahis oynatmaz, para yatırma veya çekme işlemi yapmaz. Aktivasyon kodu tek kullanımlıktır. İade koşulları: [BELİRTİN]."],
  ["Sorumlu oyun", "Bahis bağımlılık yapabilir. Kaybı telafi etmek için tutar artırmayın, kaybetmeyi göze alamayacağınız parayla oynamayın. Zorlanıyorsanız ara verin; Yeşilay Danışmanlık Merkezi (YEDAM) 115 numarasından destek alabilirsiniz."],
];
export default function Page() {
  return <div className="space-y-6">{TEXTS.map(([title, body]) => <section key={title}><h1 className="text-lg font-semibold">{title}</h1><p className="mt-2">{body}</p></section>)}</div>;
}
