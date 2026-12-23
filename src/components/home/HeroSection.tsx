import Image from 'next/image'
import Link from 'next/link'
import { Container } from '@/components/ui/Container'
import { serverFetch, getMediaUrl } from '@/lib/api'

export async function HeroSection() {
  let dbHero = null
  let dbLogo = null
  try {
    const [heroRes, logoRes] = await Promise.all([
      serverFetch('/api/beranda-content/h-1', { cache: 'no-store' }),
      serverFetch('/api/beranda-content/h-3', { cache: 'no-store' }).catch(() => null)
    ])
    if (heroRes.ok) {
      const json = await heroRes.json()
      if (json.status === 'success' && json.data?.record) {
        dbHero = json.data.record
      }
    }
    if (logoRes && logoRes.ok) {
      const logoJson = await logoRes.json()
      if (logoJson.status === 'success' && logoJson.data?.record) {
        dbLogo = logoJson.data.record
      }
    }
  } catch (err) {
    console.warn('Failed to fetch dynamic hero content from DB, using fallback:', err)
  }

  const title = dbHero?.title || 'Pusat Informasi Pendidikan Kepemimpinan Polri'
  const description = dbHero?.content || 'Portal terpadu untuk profil kelembagaan, program pendidikan, widyaiswara, publikasi, berita kegiatan, galeri, unduhan, dan layanan pendukung akademik.'
  const bgImage = dbHero && dbHero.image_url ? getMediaUrl(dbHero.image_url) : '/images/sespim-campus-hero.png'
  const showLogo = !dbLogo || dbLogo.status !== 'Draft'
  const logoImage = dbLogo && dbLogo.image_url ? getMediaUrl(dbLogo.image_url) : '/images/logo-polisi-bersama-masyarakat.png'
  const logoAlt = dbLogo?.title || 'Polisi Bersama Masyarakat - Melindungi, Mengayomi dan Melayani'

  return (
    <section className="relative overflow-hidden bg-polri-brownDark text-white">
      <Image
        src={bgImage}
        alt="Kampus Sespim Lemdiklat Polri"
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-polri-brownDark via-polri-brownDark/82 to-polri-maroon/52" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px)] bg-[size:40px_40px] opacity-20" />
      <Container className="relative py-12 sm:py-16 lg:py-24">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-x-10 md:gap-y-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-polri-goldSoft sm:text-sm sm:tracking-[0.28em] md:col-start-1 md:row-start-1">
            Portal Resmi Sespim Lemdiklat Polri
          </p>

          {showLogo && (
            <div className="justify-self-end md:col-start-2 md:row-span-2 md:row-start-1 md:self-start">
              <Image
                src={logoImage}
                alt={logoAlt}
                width={300}
                height={400}
                priority
                className="h-20 w-auto object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)] sm:h-28 md:h-56 lg:h-64"
              />
            </div>
          )}

          <div className="col-span-2 max-w-3xl md:col-span-1 md:col-start-1 md:row-start-2">
            <h1 className="text-3xl font-black tracking-tight sm:text-5xl lg:text-6xl">
              {title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-white/82 sm:text-lg">
              {description}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/program-pendidikan" className="rounded-xl bg-polri-gold px-5 py-3 text-center font-black text-polri-brownDark transition hover:bg-polri-goldSoft">
                Lihat Program Pendidikan
              </Link>
              <Link href="/publikasi" className="rounded-xl border border-polri-gold/60 px-5 py-3 text-center font-black text-polri-goldSoft transition hover:bg-white/10">
                Jelajahi Publikasi
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
