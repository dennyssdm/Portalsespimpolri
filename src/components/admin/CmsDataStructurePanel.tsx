'use client'

import { useEffect, useMemo, useState } from 'react'
import { apiFetch, MODULE_TO_CONTENT_TYPE } from '@/lib/api'
import {
  CircleStackIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  GlobeAltIcon,
  KeyIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline'

function TableTreeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10M8 6v12" />
    </svg>
  )
}

export interface CmsColumnSchema {
  name: string
  type: string
  key?: 'PK' | 'FK' | 'UQ'
  note: string
}

export interface CmsModuleSchema {
  moduleName: string
  tableName: string
  endpoint: string
  idPrefix: string
  frontendRoutes: string[]
  contentFormat: string
  columns: CmsColumnSchema[]
}

const STANDARD_CONTENT_COLUMNS: CmsColumnSchema[] = [
  { name: 'id', type: 'varchar(50)', key: 'PK', note: 'Primary Key unik (auto-prefix)' },
  { name: 'title', type: 'varchar(255)', note: 'Judul konten / entri utama' },
  { name: 'category', type: 'varchar(100)', note: 'Sub-kategori / pengelompokan halaman' },
  { name: 'date', type: 'date', note: 'Tanggal terbit / pembaruan' },
  { name: 'status', type: "enum('Published','Draft')", note: 'Status visibilitas publik' },
  { name: 'author', type: 'varchar(150)', note: 'Penulis / operator pembuat' },
  { name: 'image_url', type: 'varchar(500)', note: 'Path upload atau URL gambar/media' },
  { name: 'content', type: 'longtext', note: 'Isi teks, blok KEY: VALUE, atau JSON terstruktur' },
  { name: 'created_at', type: 'timestamp', note: 'Waktu dibuat otomatis' },
  { name: 'updated_at', type: 'timestamp', note: 'Waktu diperbarui otomatis' }
]

export const CMS_MODULE_SCHEMAS: Record<string, CmsModuleSchema> = {
  'Beranda': {
    moduleName: 'Beranda',
    tableName: 'beranda_content',
    endpoint: '/api/beranda-content',
    idPrefix: 'h-',
    frontendRoutes: ['/'],
    contentFormat: 'Hero Headline (h-1), Sambutan Kasespim (h-2), dan Logo Kanan Atas Beranda (h-3)',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Profil': {
    moduleName: 'Profil',
    tableName: 'profil_content',
    endpoint: '/api/profil-content',
    idPrefix: 'p-',
    frontendRoutes: [
      '/profil/sejarah',
      '/profil/visi-misi',
      '/profil/tugas-fungsi',
      '/profil/struktur-organisasi',
      '/profil/pejabat',
      '/profil/fasilitas',
      '/profil/kontak/contact',
      '/profil/kontak/susunan-redaksi'
    ],
    contentFormat: 'Teks Naratif (p-1..p-4) & Terstruktur KELOMPOK/NAMA/JABATAN (p-5..p-8)',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Program Pendidikan': {
    moduleName: 'Program Pendidikan',
    tableName: 'program_pendidikan_content',
    endpoint: '/api/program-pendidikan-content',
    idPrefix: 'e- / prog-',
    frontendRoutes: [
      '/program-pendidikan',
      '/program-pendidikan/kalender-pendidikan',
      '/program-pendidikan/kurikulum',
      '/program-pendidikan/pedoman-akademik',
      '/program-pendidikan/evaluasi-pendidikan',
      '/program-pendidikan/peserta-didik',
      '/program-pendidikan/[slug]'
    ],
    contentFormat: 'JSON Terstruktur (e-2, prog-*) & Blok KATEGORI/NAMA/DESKRIPSI (e-1, e-3)',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Widyaiswara': {
    moduleName: 'Widyaiswara',
    tableName: 'widyaiswara_content',
    endpoint: '/api/widyaiswara-content',
    idPrefix: 'w-',
    frontendRoutes: [
      '/widyaiswara/profil',
      '/widyaiswara/bidang-keahlian',
      '/widyaiswara/publikasi',
      '/widyaiswara/materi-terbuka',
      '/widyaiswara/pembimbingan-naskap',
      '/widyaiswara/inpassing',
      '/widyaiswara/lsp-bnsp',
      '/widyaiswara/hanjar',
      '/widyaiswara/belajar-ai'
    ],
    contentFormat: 'Teks & Blok Terstruktur Materi/Modul (w-4, w-6, w-8, w-9)',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Kelembagaan Internal': {
    moduleName: 'Kelembagaan Internal',
    tableName: 'kelembagaan_internal_content',
    endpoint: '/api/kelembagaan-internal-content',
    idPrefix: 'k-',
    frontendRoutes: [
      '/kelembagaan-internal/setlem',
      '/kelembagaan-internal/jianbang',
      '/kelembagaan-internal/jianbang/ikas-alumni',
      '/kelembagaan-internal/bidang'
    ],
    contentFormat: 'Teks & Profil Tugas Pokok Satuan Kerja',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Berita & Informasi Publik': {
    moduleName: 'Berita & Informasi Publik',
    tableName: 'berita_informasi_content',
    endpoint: '/api/berita-informasi-content',
    idPrefix: 'n-',
    frontendRoutes: [
      '/berita',
      '/berita/[slug]',
      '/berita/kegiatan/berita-internal',
      '/berita/kegiatan/feed-up-to-date',
      '/berita/agenda',
      '/berita/informasi-publik'
    ],
    contentFormat: 'Artikel Berita & Informasi Publik + JSON-LD NewsArticle',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Publikasi': {
    moduleName: 'Publikasi',
    tableName: 'publikasi_content',
    endpoint: '/api/publikasi-content',
    idPrefix: 'pub-',
    frontendRoutes: [
      '/publikasi',
      '/publikasi/[slug]',
      '/publikasi/artikel',
      '/publikasi/policy-brief',
      '/publikasi/kajian-strategis',
      '/publikasi/naskah-akademik',
      '/publikasi/jurnal-ilmiah',
      '/publikasi/resensi-buku',
      '/publikasi/karya-peserta-didik'
    ],
    contentFormat: 'Blok NAMA/DESKRIPSI/KATEGORI/PENULIS/ANGKATAN/TAHUN/URL + Metadata Akademik',
    columns: [
      ...STANDARD_CONTENT_COLUMNS.slice(0, 8),
      { name: 'school_field', type: 'varchar(100)', note: 'Sekolah (SESPIMTI/SESPIMMEN/SESPIMMA/SPPK)' },
      { name: 'cohort', type: 'varchar(100)', note: 'Angkatan / Dikreg' },
      { name: 'year', type: 'int(11)', note: 'Tahun terbit karya ilmiah' },
      ...STANDARD_CONTENT_COLUMNS.slice(8)
    ]
  },
  'Galeri & Unduhan': {
    moduleName: 'Galeri & Unduhan',
    tableName: 'galeri_unduhan_content',
    endpoint: '/api/galeri-unduhan-content',
    idPrefix: 'g-',
    frontendRoutes: ['/galeri', '/galeri/foto', '/galeri/video', '/unduhan'],
    contentFormat: 'Blok Terstruktur Foto, Video, dan File Dokumen Unduhan',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Kontak': {
    moduleName: 'Kontak',
    tableName: 'kontak_content',
    endpoint: '/api/kontak-content',
    idPrefix: 'con-',
    frontendRoutes: ['/kontak', '/profil/kontak/contact'],
    contentFormat: 'Alamat Resmi, Peta Lokasi, dan Form Kontak',
    columns: STANDARD_CONTENT_COLUMNS
  },
  'Sarana Prasarana': {
    moduleName: 'Sarana Prasarana',
    tableName: 'sarana_prasarana_content',
    endpoint: '/api/sarana-prasarana-content',
    idPrefix: 's-',
    frontendRoutes: [
      '/sarana-prasarana',
      '/sarana-prasarana/elibrary',
      '/sarana-prasarana/perpusnas',
      '/sarana-prasarana/ejurnal',
      '/sarana-prasarana/simpati-sespim',
      '/sarana-prasarana/cek-plagiarisme',
      '/sarana-prasarana/klinik-pratama',
      '/sarana-prasarana/offcampus'
    ],
    contentFormat: 'Tautan Layanan & Blok Terstruktur (s-5 Turnitin, s-7 Repositori Karya)',
    columns: STANDARD_CONTENT_COLUMNS
  }
}

const SYSTEM_TABLES: {
  name: string
  endpoint: string
  description: string
  columns: CmsColumnSchema[]
}[] = [
    {
      name: 'users',
      endpoint: '/api/users',
      description: 'Master data pengguna, peran (super_admin, admin, pimpinan, stakeholder, serdik, widyaiswara), serta Import/Export CSV & JSON.',
      columns: [
        { name: 'id', type: 'int(11)', key: 'PK', note: 'ID pengguna auto-increment' },
        { name: 'name', type: 'varchar(150)', note: 'Nama lengkap & pangkat' },
        { name: 'nrp_nip', type: 'varchar(50)', key: 'UQ', note: 'NRP / NIP unik untuk login' },
        { name: 'phone', type: 'varchar(20)', note: 'Nomor HP / WhatsApp' },
        { name: 'role', type: 'enum(6 roles)', note: 'super_admin, stakeholder, pimpinan, admin, serdik, widyaiswara' },
        { name: 'pangkat / gelar / program / angkatan / keahlian', type: 'varchar', note: 'Atribut akademik & kedinasan' }
      ]
    },
    {
      name: 'activity_logs',
      endpoint: '/api/activity',
      description: 'Tracer alamat IP pengguna, penghitung kunjungan portal (visitor counter), dan log aktivitas login/halaman.',
      columns: [
        { name: 'id', type: 'int(11)', key: 'PK', note: 'ID log aktivitas' },
        { name: 'user_id', type: 'int(11)', key: 'FK', note: 'Relasi ke users.id (NULL jika publik)' },
        { name: 'action', type: 'varchar(255)', note: 'Halaman diakses / aksi login' },
        { name: 'ip_address', type: 'varchar(50)', note: 'Alamat IP ternormalisasi' },
        { name: 'user_agent', type: 'varchar(255)', note: 'Browser / perangkat pengguna' },
        { name: 'created_at', type: 'timestamp', note: 'Waktu kunjungan' }
      ]
    },
    {
      name: 'inpassing_claims',
      endpoint: '/api/inpassing-claims',
      description: 'Riwayat klaim sertifikat kelulusan 8 modul Inpassing Widyaiswara.',
      columns: [
        { name: 'id', type: 'int(11)', key: 'PK', note: 'ID klaim sertifikat' },
        { name: 'name / nrp_nip', type: 'varchar', note: 'Identitas peserta Widyaiswara' },
        { name: 'certificate_code', type: 'varchar', note: 'Kode verifikasi sertifikat digital' },
        { name: 'completed_at', type: 'timestamp', note: 'Tanggal kelulusan' }
      ]
    },
    {
      name: 'chatbot_logs',
      endpoint: '/api/chatbot',
      description: 'Sesi percakapan Agen Wira AI, FAQ otomatis, dan eskalasi operator live.',
      columns: [
        { name: 'id', type: 'int(11)', key: 'PK', note: 'ID pesan chat' },
        { name: 'session_id', type: 'varchar', note: 'ID sesi pengunjung' },
        { name: 'sender', type: 'varchar', note: 'user / ai / operator' },
        { name: 'message', type: 'text', note: 'Isi percakapan' }
      ]
    }
  ]

interface ModuleStructureBannerProps {
  moduleName: string
  items: { id: string; category: string; status: 'Published' | 'Draft' }[]
}

export function ModuleStructureBanner({ moduleName, items }: ModuleStructureBannerProps) {
  const [expanded, setExpanded] = useState(true)
  const schema = CMS_MODULE_SCHEMAS[moduleName]

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; published: number; draft: number }>()
    for (const item of items) {
      const cat = item.category || 'General'
      const entry = map.get(cat) || { total: 0, published: 0, draft: 0 }
      entry.total++
      if (item.status === 'Published') entry.published++
      else entry.draft++
      map.set(cat, entry)
    }
    return Array.from(map.entries())
  }, [items])

  if (!schema) return null

  return (
    <div className="bg-neutral-950 rounded-2xl border border-neutral-800 overflow-hidden">
      <div className="px-4 py-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-polri-gold/15 border border-polri-gold/30 text-polri-goldSoft font-black uppercase tracking-wider">
            <CircleStackIcon className="h-3.5 w-3.5" />
            Struktur Data
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 font-mono text-emerald-300">
            Tabel: {schema.tableName}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 font-mono text-blue-300">
            API: {schema.endpoint}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 font-bold">
            {items.length} Record &bull; {categoryBreakdown.length} Kategori
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[11px] font-bold text-polri-goldSoft transition self-start lg:self-auto"
        >
          <TableTreeIcon className="h-4 w-4" />
          {expanded ? 'Sembunyikan Struktur Data' : 'Lihat Struktur Data & Skema'}
          {expanded ? <ChevronUpIcon className="h-3.5 w-3.5" /> : <ChevronDownIcon className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-neutral-800 p-4 grid gap-4 lg:grid-cols-2 bg-neutral-900/30">
          {/* Left: Column Schema */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                Skema Kolom Database ({schema.tableName})
              </p>
              <span className="text-[10px] font-mono text-neutral-400">Prefix ID: {schema.idPrefix}</span>
            </div>
            <div className="bg-neutral-950 rounded-xl border border-neutral-800 overflow-hidden">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-neutral-900 border-b border-neutral-800 text-[9px] uppercase text-neutral-500">
                  <tr>
                    <th className="px-3 py-2">Kolom</th>
                    <th className="px-3 py-2">Tipe</th>
                    <th className="px-3 py-2">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/60">
                  {schema.columns.map((col) => (
                    <tr key={col.name}>
                      <td className="px-3 py-1.5 font-mono text-white whitespace-nowrap">
                        {col.name}
                        {col.key && (
                          <span className="ml-1.5 px-1 py-0.5 rounded bg-polri-gold/20 text-polri-goldSoft text-[9px] font-bold">
                            {col.key}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-emerald-400 whitespace-nowrap">{col.type}</td>
                      <td className="px-3 py-1.5 text-neutral-400">{col.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Category Tree & Frontend Routes */}
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                Hirarki Kategori Aktif ({categoryBreakdown.length})
              </p>
              <div className="bg-neutral-950 rounded-xl border border-neutral-800 p-3 space-y-1.5 max-h-44 overflow-y-auto">
                {categoryBreakdown.length === 0 ? (
                  <p className="text-[11px] text-neutral-500">Belum ada kategori pada modul ini.</p>
                ) : (
                  categoryBreakdown.map(([cat, stats]) => (
                    <div key={cat} className="flex items-center justify-between text-[11px] py-1 px-2 rounded-lg bg-neutral-900/50">
                      <span className="font-bold text-neutral-200">{cat}</span>
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="text-emerald-400 font-semibold">{stats.published} Published</span>
                        {stats.draft > 0 && <span className="text-amber-400 font-semibold">{stats.draft} Draft</span>}
                        <span className="px-1.5 py-0.5 rounded bg-neutral-800 text-white font-mono">{stats.total}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                Format Konten &amp; Pemetaan Route Front-End
              </p>
              <div className="bg-neutral-950 rounded-xl border border-neutral-800 p-3 space-y-2 text-[11px]">
                <p className="text-neutral-300">
                  <span className="text-neutral-500 font-bold">Struktur Isi:</span> {schema.contentFormat}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {schema.frontendRoutes.map((route) => (
                    <span
                      key={route}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 font-mono text-[10px] text-polri-goldSoft"
                    >
                      <GlobeAltIcon className="h-3 w-3" />
                      {route}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function CmsDataStructureWorkspace() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [categoriesByModule, setCategoriesByModule] = useState<Record<string, string[]>>({})
  const [loading, setLoading] = useState(false)

  const loadLiveStructure = async () => {
    setLoading(true)
    const entries = Object.entries(MODULE_TO_CONTENT_TYPE)
    const nextCounts: Record<string, number> = {}
    const nextCats: Record<string, string[]> = {}

    await Promise.all(
      entries.map(async ([moduleName, contentType]) => {
        try {
          const res = await apiFetch(`/api/${contentType}?limit=100`)
          if (res.ok) {
            const json = await res.json()
            const records: { category?: string }[] = json.data?.records || []
            nextCounts[moduleName] = json.pagination?.total ?? records.length
            nextCats[moduleName] = Array.from(new Set(records.map((r) => r.category || 'General')))
          }
        } catch {
          // Keep undefined when offline
        }
      })
    )

    try {
      const [usersRes, activityRes, claimsRes, chatRes] = await Promise.all([
        apiFetch('/api/users').catch(() => null),
        apiFetch('/api/activity/stats').catch(() => null),
        apiFetch('/api/inpassing-claims').catch(() => null),
        apiFetch('/api/chatbot/stats').catch(() => null)
      ])
      if (usersRes?.ok) {
        const j = await usersRes.json()
        nextCounts['users'] = j.results ?? j.data?.users?.length ?? 0
      }
      if (activityRes?.ok) {
        const j = await activityRes.json()
        nextCounts['activity_logs'] = j.data?.totalLogs ?? 0
      }
      if (claimsRes?.ok) {
        const j = await claimsRes.json()
        nextCounts['inpassing_claims'] = j.data?.claims?.length ?? j.results ?? 0
      }
      if (chatRes?.ok) {
        const j = await chatRes.json()
        nextCounts['chatbot_logs'] = j.data?.totalMessages ?? 0
      }
    } catch {
      // Ignore partial system table failures
    }

    setCounts(nextCounts)
    setCategoriesByModule(nextCats)
    setLoading(false)
  }

  useEffect(() => {
    loadLiveStructure()
  }, [])

  const moduleList = Object.values(CMS_MODULE_SCHEMAS)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-xl font-black text-white flex items-center gap-2">
            <CircleStackIcon className="h-6 w-6 text-polri-goldSoft" />
            Struktur Data &amp; Skema CMS
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Peta lengkap relasi Modul CMS, Tabel Database MySQL (`portalsespim`), Endpoint REST API, Skema Kolom, dan Route Halaman Front-End.
          </p>
        </div>

        <button
          type="button"
          onClick={loadLiveStructure}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300 hover:text-white font-bold text-xs py-2.5 px-4 rounded-xl transition disabled:opacity-50 self-start"
        >
          <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Segarkan Hitungan Data
        </button>
      </div>

      {/* Overview Matrix Table */}
      <div className="bg-neutral-950 rounded-2xl border border-neutral-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
          <h4 className="text-xs font-black uppercase tracking-wider text-polri-goldSoft">
            10 Modul Konten Dinamis CMS
          </h4>
          <span className="text-[11px] text-neutral-400">CRUD via `/api/:contentType`</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-300">
            <thead className="bg-neutral-900/80 border-b border-neutral-800 text-[10px] uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-5 py-3.5">Modul CMS</th>
                <th className="px-5 py-3.5">Tabel MySQL</th>
                <th className="px-5 py-3.5">Endpoint API</th>
                <th className="px-5 py-3.5 text-center">Record</th>
                <th className="px-5 py-3.5">Kategori Aktif</th>
                <th className="px-5 py-3.5">Format Struktur Konten</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60">
              {moduleList.map((mod) => {
                const cats = categoriesByModule[mod.moduleName] || []
                return (
                  <tr key={mod.moduleName} className="hover:bg-neutral-900/40 transition">
                    <td className="px-5 py-3.5 font-bold text-white whitespace-nowrap">{mod.moduleName}</td>
                    <td className="px-5 py-3.5 font-mono text-emerald-400 whitespace-nowrap">{mod.tableName}</td>
                    <td className="px-5 py-3.5 font-mono text-blue-300 whitespace-nowrap">{mod.endpoint}</td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 font-mono font-bold text-polri-goldSoft">
                        {counts[mod.moduleName] ?? '-'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1 max-w-[260px]">
                        {cats.length === 0 ? (
                          <span className="text-neutral-500 text-[11px]">-</span>
                        ) : (
                          cats.map((c) => (
                            <span
                              key={c}
                              className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-[10px] text-neutral-300"
                            >
                              {c}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[11px] text-neutral-400 max-w-[260px]">{mod.contentFormat}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* System Tables */}
      <div className="grid gap-4 lg:grid-cols-2">
        {SYSTEM_TABLES.map((tbl) => (
          <div key={tbl.name} className="bg-neutral-950 rounded-2xl border border-neutral-800 p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <KeyIcon className="h-4 w-4 text-polri-goldSoft" />
                  <h4 className="text-sm font-black font-mono text-white">{tbl.name}</h4>
                  <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 font-mono text-[10px] text-blue-300">
                    {tbl.endpoint}
                  </span>
                </div>
                <p className="text-xs text-neutral-400 mt-1">{tbl.description}</p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 font-mono text-xs font-bold text-polri-goldSoft shrink-0">
                {counts[tbl.name] ?? '-'} baris
              </span>
            </div>

            <div className="bg-neutral-900/40 rounded-xl border border-neutral-800/80 overflow-hidden">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-neutral-900 border-b border-neutral-800 text-[9px] uppercase text-neutral-500">
                  <tr>
                    <th className="px-3 py-2">Kolom</th>
                    <th className="px-3 py-2">Tipe</th>
                    <th className="px-3 py-2">Deskripsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/50">
                  {tbl.columns.map((c) => (
                    <tr key={c.name}>
                      <td className="px-3 py-1.5 font-mono text-white">
                        {c.name}
                        {c.key && (
                          <span className="ml-1 px-1 py-0.5 rounded bg-polri-gold/20 text-polri-goldSoft text-[9px] font-bold">
                            {c.key}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-emerald-400">{c.type}</td>
                      <td className="px-3 py-1.5 text-neutral-400">{c.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
