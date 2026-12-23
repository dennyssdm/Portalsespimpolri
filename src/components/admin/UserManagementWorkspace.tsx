'use client'

import { useState, useEffect, useMemo } from 'react'
import { apiFetch } from '@/lib/api'
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  EyeIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  DocumentArrowDownIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  UserGroupIcon
} from '@heroicons/react/24/outline'

export type UserRoleType = 'super_admin' | 'stakeholder' | 'pimpinan' | 'admin' | 'serdik' | 'widyaiswara'

export interface ManagedUser {
  id: number
  name: string
  nrp_nip: string
  phone?: string | null
  role: UserRoleType
  role_label: string
  keahlian?: string | null
  sertifikasi?: string | null
  program?: string | null
  angkatan?: string | null
  pangkat?: string | null
  gelar?: string | null
  foto?: string | null
  email?: string | null
  no_serdik?: string | null
  instansi_polri?: string | null
  kementerian_lembaga?: string | null
  negara_asal?: string | null
  created_at?: string
  updated_at?: string
}

interface ParsedImportRow {
  rowNumber: number
  name: string
  nrp_nip: string
  phone: string
  password: string
  role: string
  role_label: string
  pangkat: string
  gelar: string
  email: string
  no_serdik: string
  program: string
  angkatan: string
  instansi_polri: string
  kementerian_lembaga: string
  negara_asal: string
  keahlian: string
  sertifikasi: string
  isValid: boolean
  errorMsg?: string
}

interface ImportSummary {
  total: number
  created: number
  updated: number
  skipped: number
  failed: number
}

interface UserManagementWorkspaceProps {
  activeRole: UserRoleType
}

const VALID_ROLES: UserRoleType[] = ['super_admin', 'admin', 'stakeholder', 'pimpinan', 'serdik', 'widyaiswara']

const ROLE_OPTIONS: { value: UserRoleType; label: string; defaultLabel: string }[] = [
  { value: 'super_admin', label: 'Super Admin', defaultLabel: 'Super Admin (All Action)' },
  { value: 'admin', label: 'Admin Staf', defaultLabel: 'Admin (Staf)' },
  { value: 'pimpinan', label: 'Pimpinan', defaultLabel: 'Pimpinan' },
  { value: 'stakeholder', label: 'Stakeholder (Read Only)', defaultLabel: 'Super Admin Read Only / Stakeholder' },
  { value: 'serdik', label: 'Serdik (Peserta Didik)', defaultLabel: 'User Serdik (Peserta Didik)' },
  { value: 'widyaiswara', label: 'Widyaiswara', defaultLabel: 'User Widyaiswara (Tenaga Pendidik)' }
]

const ROLE_DEFAULT_LABELS: Record<UserRoleType, string> = {
  super_admin: 'Super Admin (All Action)',
  admin: 'Admin (Staf)',
  pimpinan: 'Pimpinan',
  stakeholder: 'Super Admin Read Only / Stakeholder',
  serdik: 'User Serdik (Peserta Didik)',
  widyaiswara: 'User Widyaiswara (Tenaga Pendidik)'
}

const ROLE_BADGE_CLASSES: Record<string, string> = {
  super_admin: 'bg-emerald-950/70 text-emerald-400 border-emerald-900/50',
  admin: 'bg-blue-950/70 text-blue-400 border-blue-900/50',
  pimpinan: 'bg-rose-950/70 text-rose-300 border-rose-900/50',
  stakeholder: 'bg-amber-950/70 text-amber-400 border-amber-900/50',
  serdik: 'bg-purple-950/70 text-purple-300 border-purple-900/50',
  widyaiswara: 'bg-polri-gold/15 text-polri-goldSoft border-polri-gold/40'
}

const PAGE_SIZE = 15

function parseCsvClient(rawText: string): Record<string, string>[] {
  const text = rawText.replace(/^\uFEFF/, '').trim()
  if (!text) return []

  const firstNewline = text.search(/\r?\n/)
  const firstLine = firstNewline === -1 ? text : text.slice(0, firstNewline)
  const commaCount = (firstLine.match(/,/g) || []).length
  const semiCount = (firstLine.match(/;/g) || []).length
  const delimiter = semiCount > commaCount ? ';' : ','

  const rows: string[][] = []
  let currentRow: string[] = []
  let currentField = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const nextCh = text[i + 1]

    if (inQuotes) {
      if (ch === '"' && nextCh === '"') {
        currentField += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        currentField += ch
      }
      continue
    }

    if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim())
      currentField = ''
    } else if (ch === '\r' && nextCh === '\n') {
      currentRow.push(currentField.trim())
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow)
      currentRow = []
      currentField = ''
      i++
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim())
      if (currentRow.some((cell) => cell !== '')) rows.push(currentRow)
      currentRow = []
      currentField = ''
    } else {
      currentField += ch
    }
  }

  currentRow.push(currentField.trim())
  if (currentRow.some((cell) => cell !== '')) rows.push(currentRow)
  if (rows.length < 2) return []

  const aliases: Record<string, string> = {
    nama: 'name',
    nama_lengkap: 'name',
    nrp: 'nrp_nip',
    nip: 'nrp_nip',
    'nrp/nip': 'nrp_nip',
    no_hp: 'phone',
    hp: 'phone',
    telepon: 'phone',
    whatsapp: 'phone',
    kata_sandi: 'password',
    peran: 'role',
    label_peran: 'role_label',
    instansi: 'instansi_polri',
    asal_negara: 'negara_asal'
  }

  const headers = rows[0].map((h) => {
    const normalized = h.toLowerCase().replace(/\s+/g, '_').replace(/[^\w/]/g, '')
    return aliases[normalized] || normalized
  })

  return rows.slice(1).map((cells) => {
    const record: Record<string, string> = {}
    headers.forEach((header, idx) => {
      if (header) record[header] = cells[idx] ?? ''
    })
    return record
  })
}

function mapRawRowToPreview(raw: Record<string, unknown>, index: number): ParsedImportRow {
  const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim())
  const roleRaw = str(raw.role).toLowerCase().replace(/\s+/g, '_')
  const roleAliases: Record<string, string> = {
    superadmin: 'super_admin',
    'super-admin': 'super_admin',
    staf: 'admin',
    wi: 'widyaiswara'
  }
  const role = roleAliases[roleRaw] || roleRaw
  const name = str(raw.name)
  const nrp_nip = str(raw.nrp_nip)

  let errorMsg = ''
  if (!name) errorMsg = 'Nama wajib diisi'
  else if (!nrp_nip) errorMsg = 'NRP/NIP wajib diisi'
  else if (!VALID_ROLES.includes(role as UserRoleType)) {
    errorMsg = `Role "${role || '-'}" tidak valid`
  }

  return {
    rowNumber: index + 1,
    name,
    nrp_nip,
    phone: str(raw.phone),
    password: str(raw.password),
    role,
    role_label: str(raw.role_label) || ROLE_DEFAULT_LABELS[role as UserRoleType] || '',
    pangkat: str(raw.pangkat),
    gelar: str(raw.gelar),
    email: str(raw.email),
    no_serdik: str(raw.no_serdik),
    program: str(raw.program),
    angkatan: str(raw.angkatan),
    instansi_polri: str(raw.instansi_polri),
    kementerian_lembaga: str(raw.kementerian_lembaga),
    negara_asal: str(raw.negara_asal),
    keahlian: str(raw.keahlian),
    sertifikasi: str(raw.sertifikasi),
    isValid: !errorMsg,
    errorMsg
  }
}

export function UserManagementWorkspace({ activeRole }: UserManagementWorkspaceProps) {
  const canManageUsers = activeRole === 'super_admin'

  const [users, setUsers] = useState<ManagedUser[]>([])
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRoleType>('all')
  const [currentPage, setCurrentPage] = useState(1)

  // Export state
  const [isExporting, setIsExporting] = useState(false)

  // CRUD Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null)
  const [isSavingUser, setIsSavingUser] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [isViewModalOpen, setIsViewModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Form fields
  const [formName, setFormName] = useState('')
  const [formNrpNip, setFormNrpNip] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [formRole, setFormRole] = useState<UserRoleType>('serdik')
  const [formRoleLabel, setFormRoleLabel] = useState(ROLE_DEFAULT_LABELS.serdik)
  const [formPangkat, setFormPangkat] = useState('')
  const [formGelar, setFormGelar] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formNoSerdik, setFormNoSerdik] = useState('')
  const [formProgram, setFormProgram] = useState('')
  const [formAngkatan, setFormAngkatan] = useState('')
  const [formInstansiPolri, setFormInstansiPolri] = useState('')
  const [formKementerianLembaga, setFormKementerianLembaga] = useState('')
  const [formNegaraAsal, setFormNegaraAsal] = useState('Indonesia')
  const [formKeahlian, setFormKeahlian] = useState('')
  const [formSertifikasi, setFormSertifikasi] = useState('')

  // Import Modal States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [importFileName, setImportFileName] = useState('')
  const [importRows, setImportRows] = useState<ParsedImportRow[]>([])
  const [importMode, setImportMode] = useState<'skip' | 'upsert'>('skip')
  const [isImporting, setIsImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [importResult, setImportResult] = useState<{
    summary: ImportSummary
    errors: { row: number; nrp_nip: string; message: string }[]
    skippedItems: { row: number; nrp_nip: string; name: string; reason: string }[]
  } | null>(null)

  const fetchUsers = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await apiFetch('/api/users')
      const json = await res.json()
      if (res.ok && json.status === 'success') {
        setUsers(json.data?.users || [])
      } else {
        setErrorMsg(json.message || 'Gagal memuat daftar pengguna.')
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Tidak dapat terhubung ke server API.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {
      total: users.length,
      super_admin: 0,
      admin: 0,
      pimpinan: 0,
      stakeholder: 0,
      serdik: 0,
      widyaiswara: 0
    }
    for (const u of users) {
      if (counts[u.role] !== undefined) counts[u.role]++
    }
    return counts
  }, [users])

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false
      if (!q) return true
      return (
        u.name?.toLowerCase().includes(q) ||
        u.nrp_nip?.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.pangkat && u.pangkat.toLowerCase().includes(q)) ||
        (u.instansi_polri && u.instansi_polri.toLowerCase().includes(q))
      )
    })
  }, [users, searchQuery, roleFilter])

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredUsers.slice(start, start + PAGE_SIZE)
  }, [filteredUsers, safePage])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, roleFilter])

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleExport = async (format: 'csv' | 'json') => {
    setIsExporting(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const params = new URLSearchParams({ format })
      if (roleFilter !== 'all') params.set('role', roleFilter)
      if (searchQuery.trim()) params.set('search', searchQuery.trim())

      const res = await apiFetch(`/api/users/export?${params.toString()}`)
      if (!res.ok) {
        const errJson = await res.json().catch(() => null)
        throw new Error(errJson?.message || `Export gagal (${res.status})`)
      }

      const blob = await res.blob()
      const dateStamp = new Date().toISOString().slice(0, 10)
      triggerBlobDownload(blob, `users-sespim-${dateStamp}.${format}`)
      setSuccessMsg(`Berhasil mengekspor data pengguna ke format ${format.toUpperCase()}.`)
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengekspor data pengguna.')
    } finally {
      setIsExporting(false)
    }
  }

  const handleDownloadTemplate = async () => {
    setImportError(null)
    try {
      const res = await apiFetch('/api/users/export/template')
      if (!res.ok) {
        throw new Error('Gagal mengunduh template import.')
      }
      const blob = await res.blob()
      triggerBlobDownload(blob, 'template-import-user-sespim.csv')
    } catch (err: any) {
      setImportError(err?.message || 'Gagal mengunduh template CSV.')
    }
  }

  const resetForm = () => {
    setFormName('')
    setFormNrpNip('')
    setFormPhone('')
    setFormPassword('')
    setFormRole('serdik')
    setFormRoleLabel(ROLE_DEFAULT_LABELS.serdik)
    setFormPangkat('')
    setFormGelar('')
    setFormEmail('')
    setFormNoSerdik('')
    setFormProgram('')
    setFormAngkatan('')
    setFormInstansiPolri('')
    setFormKementerianLembaga('')
    setFormNegaraAsal('Indonesia')
    setFormKeahlian('')
    setFormSertifikasi('')
    setFormError(null)
  }

  const handleOpenCreate = () => {
    setEditingUser(null)
    resetForm()
    setIsFormModalOpen(true)
  }

  const handleOpenEdit = (u: ManagedUser) => {
    setEditingUser(u)
    setFormName(u.name || '')
    setFormNrpNip(u.nrp_nip || '')
    setFormPhone(u.phone || '')
    setFormPassword('')
    setFormRole(u.role || 'serdik')
    setFormRoleLabel(u.role_label || ROLE_DEFAULT_LABELS[u.role] || '')
    setFormPangkat(u.pangkat || '')
    setFormGelar(u.gelar || '')
    setFormEmail(u.email || '')
    setFormNoSerdik(u.no_serdik || '')
    setFormProgram(u.program || '')
    setFormAngkatan(u.angkatan || '')
    setFormInstansiPolri(u.instansi_polri || '')
    setFormKementerianLembaga(u.kementerian_lembaga || '')
    setFormNegaraAsal(u.negara_asal || '')
    setFormKeahlian(u.keahlian || '')
    setFormSertifikasi(u.sertifikasi || '')
    setFormError(null)
    setIsFormModalOpen(true)
  }

  const handleRoleChange = (newRole: UserRoleType) => {
    setFormRole(newRole)
    setFormRoleLabel(ROLE_DEFAULT_LABELS[newRole])
  }

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSuccessMsg(null)

    if (!editingUser && !formPassword.trim()) {
      setFormError('Kata sandi wajib diisi untuk pengguna baru.')
      return
    }

    setIsSavingUser(true)
    try {
      const payload: Record<string, string | null> = {
        name: formName.trim(),
        nrp_nip: formNrpNip.trim(),
        phone: formPhone.trim(),
        role: formRole,
        role_label: formRoleLabel.trim() || ROLE_DEFAULT_LABELS[formRole],
        pangkat: formPangkat.trim() || null,
        gelar: formGelar.trim() || null,
        email: formEmail.trim() || null,
        no_serdik: formNoSerdik.trim() || null,
        program: formProgram.trim() || null,
        angkatan: formAngkatan.trim() || null,
        instansi_polri: formInstansiPolri.trim() || null,
        kementerian_lembaga: formKementerianLembaga.trim() || null,
        negara_asal: formNegaraAsal.trim() || null,
        keahlian: formKeahlian.trim() || null,
        sertifikasi: formSertifikasi.trim() || null
      }

      if (formPassword.trim()) {
        payload.password = formPassword.trim()
      }

      const path = editingUser ? `/api/users/${editingUser.id}` : '/api/users'
      const method = editingUser ? 'PUT' : 'POST'

      const res = await apiFetch(path, {
        method,
        body: JSON.stringify(payload)
      })
      const json = await res.json()

      if (!res.ok || json.status !== 'success') {
        throw new Error(json.message || 'Gagal menyimpan data pengguna.')
      }

      setIsFormModalOpen(false)
      setSuccessMsg(
        editingUser
          ? `Data pengguna "${formName.trim()}" berhasil diperbarui.`
          : `Pengguna baru "${formName.trim()}" berhasil ditambahkan.`
      )
      await fetchUsers()
    } catch (err: any) {
      setFormError(err?.message || 'Terjadi kesalahan saat menyimpan data pengguna.')
    } finally {
      setIsSavingUser(false)
    }
  }

  const handleDeleteUser = async () => {
    if (!selectedUser) return
    setIsDeleting(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      const res = await apiFetch(`/api/users/${selectedUser.id}`, {
        method: 'DELETE'
      })
      const json = await res.json()
      if (!res.ok || json.status !== 'success') {
        throw new Error(json.message || 'Gagal menghapus pengguna.')
      }

      setIsDeleteModalOpen(false)
      setSuccessMsg(`Pengguna "${selectedUser.name}" berhasil dihapus.`)
      setSelectedUser(null)
      await fetchUsers()
    } catch (err: any) {
      setErrorMsg(err?.message || 'Terjadi kesalahan saat menghapus pengguna.')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleOpenImportModal = () => {
    setImportFileName('')
    setImportRows([])
    setImportMode('skip')
    setImportError(null)
    setImportResult(null)
    setIsImportModalOpen(true)
  }

  const handleImportFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setImportError(null)
    setImportResult(null)
    setImportFileName(file.name)

    try {
      const text = await file.text()
      let rawRecords: Record<string, unknown>[] = []

      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text)
        rawRecords = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.users) ? parsed.users : []
      } else {
        rawRecords = parseCsvClient(text)
      }

      if (rawRecords.length === 0) {
        setImportRows([])
        setImportError('File kosong atau format header tidak terbaca. Gunakan template CSV atau JSON yang valid.')
        return
      }

      setImportRows(rawRecords.map((r, idx) => mapRawRowToPreview(r, idx)))
    } catch (err: any) {
      setImportRows([])
      setImportError(err?.message || 'Gagal membaca file. Pastikan format CSV atau JSON valid.')
    }
  }

  const handleExecuteImport = async () => {
    const validRows = importRows.filter((r) => r.isValid)
    if (validRows.length === 0) {
      setImportError('Tidak ada baris valid untuk diimpor.')
      return
    }

    setIsImporting(true)
    setImportError(null)
    setImportResult(null)

    try {
      const payloadUsers = importRows.map((r) => ({
        name: r.name,
        nrp_nip: r.nrp_nip,
        phone: r.phone,
        password: r.password,
        role: r.role,
        role_label: r.role_label,
        pangkat: r.pangkat,
        gelar: r.gelar,
        email: r.email,
        no_serdik: r.no_serdik,
        program: r.program,
        angkatan: r.angkatan,
        instansi_polri: r.instansi_polri,
        kementerian_lembaga: r.kementerian_lembaga,
        negara_asal: r.negara_asal,
        keahlian: r.keahlian,
        sertifikasi: r.sertifikasi
      }))

      const res = await apiFetch('/api/users/import', {
        method: 'POST',
        body: JSON.stringify({
          mode: importMode,
          users: payloadUsers
        })
      })

      const json = await res.json()
      if (!res.ok || json.status !== 'success') {
        throw new Error(json.message || 'Proses import gagal.')
      }

      setImportResult(json.data)
      setSuccessMsg(json.message)
      await fetchUsers()
    } catch (err: any) {
      setImportError(err?.message || 'Terjadi kesalahan saat mengimpor data pengguna.')
    } finally {
      setIsImporting(false)
    }
  }

  const validImportCount = useMemo(() => importRows.filter((r) => r.isValid).length, [importRows])
  const invalidImportCount = importRows.length - validImportCount

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h3 className="text-xl font-black text-white flex items-center gap-2">
            <UserGroupIcon className="h-6 w-6 text-polri-goldSoft" />
            Manajemen Pengguna (User CRUD)
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Kelola akun pengguna internal portal beserta fitur Import dan Export data massal (CSV / JSON).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchUsers}
            disabled={loading}
            className="inline-flex items-center gap-2 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300 hover:text-white font-bold text-xs py-2.5 px-3.5 rounded-xl transition disabled:opacity-50"
          >
            <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Perbarui
          </button>

          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={isExporting || users.length === 0}
            className="inline-flex items-center gap-2 bg-neutral-900 border border-emerald-800/60 hover:bg-emerald-950/60 text-emerald-300 font-bold text-xs py-2.5 px-3.5 rounded-xl transition disabled:opacity-50"
          >
            <ArrowDownTrayIcon className="h-4 w-4" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => handleExport('json')}
            disabled={isExporting || users.length === 0}
            className="inline-flex items-center gap-2 bg-neutral-900 border border-blue-800/60 hover:bg-blue-950/60 text-blue-300 font-bold text-xs py-2.5 px-3.5 rounded-xl transition disabled:opacity-50"
          >
            <ArrowDownTrayIcon className="h-4 w-4" />
            Export JSON
          </button>

          {canManageUsers && (
            <>
              <button
                type="button"
                onClick={handleOpenImportModal}
                className="inline-flex items-center gap-2 bg-neutral-900 border border-polri-gold/40 hover:bg-polri-gold/10 text-polri-goldSoft font-bold text-xs py-2.5 px-3.5 rounded-xl transition"
              >
                <ArrowUpTrayIcon className="h-4 w-4" />
                Import User
              </button>

              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-2 bg-polri-maroon hover:bg-polri-brownDark text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition"
              >
                <PlusIcon className="h-4 w-4" />
                Tambah User
              </button>
            </>
          )}
        </div>
      </div>

      {/* RBAC Notice for non-super_admin */}
      {!canManageUsers && (
        <div className="bg-amber-950/30 border border-amber-900/50 rounded-2xl px-4 py-3 text-xs text-amber-300 flex items-center gap-2.5">
          <ExclamationTriangleIcon className="h-5 w-5 shrink-0 text-amber-400" />
          <span>
            Mode lihat &amp; export aktif. Penambahan, perubahan, penghapusan, dan import pengguna hanya dapat dilakukan oleh <strong>Super Admin</strong>.
          </span>
        </div>
      )}

      {/* Feedback Alerts */}
      {successMsg && (
        <div className="bg-emerald-950/40 border border-emerald-900/60 rounded-2xl px-4 py-3 text-xs text-emerald-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-emerald-400 hover:text-white font-bold">
            &times;
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-950/40 border border-rose-900/60 rounded-2xl px-4 py-3 text-xs text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ExclamationTriangleIcon className="h-5 w-5 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-400 hover:text-white font-bold">
            &times;
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Total User</p>
          <p className="text-2xl font-black text-white mt-1">{roleCounts.total}</p>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Super Admin</p>
          <p className="text-2xl font-black text-white mt-1">{roleCounts.super_admin}</p>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-400">Admin Staf</p>
          <p className="text-2xl font-black text-white mt-1">{roleCounts.admin}</p>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-300">Pimpinan</p>
          <p className="text-2xl font-black text-white mt-1">{roleCounts.pimpinan}</p>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Stakeholder</p>
          <p className="text-2xl font-black text-white mt-1">{roleCounts.stakeholder}</p>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-purple-300">Serdik</p>
          <p className="text-2xl font-black text-white mt-1">{roleCounts.serdik}</p>
        </div>
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-polri-goldSoft">Widyaiswara</p>
          <p className="text-2xl font-black text-white mt-1">{roleCounts.widyaiswara}</p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
            <MagnifyingGlassIcon className="h-4 w-4" />
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, NRP/NIP, pangkat, email, atau instansi..."
            className="w-full pl-10 pr-4 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white outline-none focus:border-polri-gold placeholder:text-neutral-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-neutral-400">Filter Role:</span>
          <div className="flex flex-wrap bg-neutral-900 rounded-xl p-1 border border-neutral-800 gap-1">
            {([
              { value: 'all', label: 'Semua' },
              { value: 'super_admin', label: 'Super Admin' },
              { value: 'admin', label: 'Admin' },
              { value: 'pimpinan', label: 'Pimpinan' },
              { value: 'stakeholder', label: 'Stakeholder' },
              { value: 'serdik', label: 'Serdik' },
              { value: 'widyaiswara', label: 'Widyaiswara' }
            ] as const).map((item) => {
              const active = roleFilter === item.value
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setRoleFilter(item.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    active
                      ? 'bg-neutral-800 text-polri-goldSoft shadow-sm'
                      : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-neutral-950 rounded-2xl border border-neutral-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-300">
            <thead className="bg-neutral-900/80 border-b border-neutral-800 text-neutral-400 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-5 py-4">Nama Lengkap</th>
                <th className="px-5 py-4">NRP / NIP</th>
                <th className="px-5 py-4">Pangkat / Instansi</th>
                <th className="px-5 py-4">Peran (Role)</th>
                <th className="px-5 py-4">Kontak</th>
                <th className="px-5 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-neutral-400 font-semibold">
                    Memuat data pengguna...
                  </td>
                </tr>
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-neutral-500 font-semibold">
                    Tidak ada data pengguna yang sesuai filter.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-neutral-900/40 transition">
                    <td className="px-5 py-4">
                      <p className="font-bold text-white">{u.name}</p>
                      {u.gelar && <p className="text-[10px] text-neutral-400 mt-0.5">{u.gelar}</p>}
                    </td>
                    <td className="px-5 py-4 font-mono text-polri-goldSoft whitespace-nowrap">
                      {u.nrp_nip}
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-neutral-200 font-medium">{u.pangkat || '-'}</p>
                      <p className="text-[10px] text-neutral-500 mt-0.5">
                        {u.instansi_polri || u.kementerian_lembaga || u.program?.toUpperCase() || '-'}
                      </p>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                          ROLE_BADGE_CLASSES[u.role] || 'bg-neutral-900 text-neutral-300 border-neutral-800'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-neutral-300 font-mono text-[11px]">{u.phone || '-'}</p>
                      {u.email && <p className="text-[10px] text-neutral-500 mt-0.5">{u.email}</p>}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUser(u)
                            setIsViewModalOpen(true)
                          }}
                          title="Lihat Detail"
                          className="p-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 transition"
                        >
                          <EyeIcon className="h-4 w-4" />
                        </button>
                        {canManageUsers && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(u)}
                              title="Edit User"
                              className="p-2 rounded-lg bg-neutral-900 hover:bg-blue-950 text-blue-400 border border-neutral-800 hover:border-blue-800 transition"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUser(u)
                                setIsDeleteModalOpen(true)
                              }}
                              title="Hapus User"
                              className="p-2 rounded-lg bg-neutral-900 hover:bg-rose-950 text-rose-400 border border-neutral-800 hover:border-rose-800 transition"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-800 bg-neutral-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-neutral-400">
          <span>
            Menampilkan {filteredUsers.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} -{' '}
            {Math.min(safePage * PAGE_SIZE, filteredUsers.length)} dari {filteredUsers.length} pengguna
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 hover:bg-neutral-800 disabled:opacity-40 transition"
            >
              Sebelumnya
            </button>
            <span className="font-bold text-white">
              Hal {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 hover:bg-neutral-800 disabled:opacity-40 transition"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT USER MODAL */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-neutral-200">
            <div className="bg-neutral-950 p-5 border-b border-neutral-800 flex justify-between items-center shrink-0">
              <h4 className="text-sm font-black uppercase text-polri-goldSoft tracking-wider">
                {editingUser ? 'Edit Data Pengguna' : 'Tambah Pengguna Baru'}
              </h4>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="text-neutral-500 hover:text-white font-bold text-lg"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-6 overflow-y-auto space-y-4">
                {formError && (
                  <div className="rounded-xl bg-rose-950/40 border border-rose-900/60 p-3 text-xs text-rose-300 flex items-start gap-2">
                    <ExclamationTriangleIcon className="h-5 w-5 shrink-0 text-rose-400" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                      Nama Lengkap *
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Contoh: AKBP Contoh Nama, S.I.K."
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                      NRP / NIP *
                    </label>
                    <input
                      type="text"
                      required
                      value={formNrpNip}
                      onChange={(e) => setFormNrpNip(e.target.value)}
                      placeholder="Contoh: 84081234"
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                      No. Telepon / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white font-mono outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                      Peran (Role) *
                    </label>
                    <select
                      value={formRole}
                      onChange={(e) => handleRoleChange(e.target.value as UserRoleType)}
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                      Label Peran
                    </label>
                    <input
                      type="text"
                      value={formRoleLabel}
                      onChange={(e) => setFormRoleLabel(e.target.value)}
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                      Kata Sandi {editingUser ? '(Kosongkan jika tidak ingin mengubah)' : '*'}
                    </label>
                    <input
                      type="password"
                      required={!editingUser}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder={editingUser ? 'Biarkan kosong untuk mempertahankan sandi lama' : 'Minimal 6 karakter'}
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                      Pangkat / Golongan
                    </label>
                    <input
                      type="text"
                      value={formPangkat}
                      onChange={(e) => setFormPangkat(e.target.value)}
                      placeholder="Contoh: Kombes Pol / AKBP"
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                      Gelar Akademik
                    </label>
                    <input
                      type="text"
                      value={formGelar}
                      onChange={(e) => setFormGelar(e.target.value)}
                      placeholder="Contoh: S.I.K., M.Si."
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                      Email
                    </label>
                    <input
                      type="email"
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="nama@polri.go.id"
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                      Instansi / Satker
                    </label>
                    <input
                      type="text"
                      value={formInstansiPolri}
                      onChange={(e) => setFormInstansiPolri(e.target.value)}
                      placeholder="Contoh: Sespim Lemdiklat Polri"
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                      Negara Asal
                    </label>
                    <input
                      type="text"
                      value={formNegaraAsal}
                      onChange={(e) => setFormNegaraAsal(e.target.value)}
                      placeholder="Indonesia"
                      className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                    />
                  </div>

                  {formRole === 'serdik' && (
                    <>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                          Program Pendidikan
                        </label>
                        <select
                          value={formProgram}
                          onChange={(e) => setFormProgram(e.target.value)}
                          className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                        >
                          <option value="">-- Pilih Program --</option>
                          <option value="sespimti">SESPIMTI</option>
                          <option value="sespimmen">SESPIMMEN</option>
                          <option value="sespimma">SESPIMMA</option>
                          <option value="sppk">SPPK</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                          Angkatan
                        </label>
                        <input
                          type="text"
                          value={formAngkatan}
                          onChange={(e) => setFormAngkatan(e.target.value)}
                          placeholder="Contoh: Dikreg-35"
                          className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                          No. Serdik
                        </label>
                        <input
                          type="text"
                          value={formNoSerdik}
                          onChange={(e) => setFormNoSerdik(e.target.value)}
                          placeholder="Contoh: SRD-2026-001"
                          className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                          Kementerian / Lembaga
                        </label>
                        <input
                          type="text"
                          value={formKementerianLembaga}
                          onChange={(e) => setFormKementerianLembaga(e.target.value)}
                          placeholder="Jika Non-Polri"
                          className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                        />
                      </div>
                    </>
                  )}

                  {formRole === 'widyaiswara' && (
                    <>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                          Bidang Keahlian
                        </label>
                        <input
                          type="text"
                          value={formKeahlian}
                          onChange={(e) => setFormKeahlian(e.target.value)}
                          placeholder="Contoh: Manajemen Strategis"
                          className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-400">
                          Sertifikasi
                        </label>
                        <input
                          type="text"
                          value={formSertifikasi}
                          onChange={(e) => setFormSertifikasi(e.target.value)}
                          placeholder="Contoh: LSP Lemdiklat Polri"
                          className="mt-1.5 w-full rounded-xl bg-neutral-950 border border-neutral-800 px-4 py-2.5 text-xs text-white outline-none focus:border-polri-gold"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="p-5 bg-neutral-950 border-t border-neutral-800 flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="flex-1 rounded-xl bg-neutral-850 hover:bg-neutral-800 py-3 text-xs font-bold text-neutral-400 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="flex-1 rounded-xl bg-polri-maroon hover:bg-polri-brownDark py-3 text-xs font-bold text-white transition disabled:opacity-50"
                >
                  {isSavingUser ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan' : 'Tambah Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW USER DETAIL MODAL */}
      {isViewModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-neutral-200">
            <div className="bg-neutral-950 p-5 border-b border-neutral-800 flex justify-between items-center">
              <h4 className="text-sm font-black uppercase text-polri-goldSoft tracking-wider">Detail Pengguna</h4>
              <button
                type="button"
                onClick={() => setIsViewModalOpen(false)}
                className="text-neutral-500 hover:text-white font-bold text-lg"
              >
                &times;
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 space-y-1">
                <p className="text-[10px] font-bold uppercase text-neutral-500">Nama Lengkap</p>
                <p className="text-sm font-black text-white">{selectedUser.name}</p>
                <p className="text-polri-goldSoft font-mono">{selectedUser.nrp_nip}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Peran', `${selectedUser.role} (${selectedUser.role_label})`],
                  ['Pangkat', selectedUser.pangkat || '-'],
                  ['Gelar', selectedUser.gelar || '-'],
                  ['Telepon', selectedUser.phone || '-'],
                  ['Email', selectedUser.email || '-'],
                  ['Instansi', selectedUser.instansi_polri || '-'],
                  ['Program', selectedUser.program || '-'],
                  ['Angkatan', selectedUser.angkatan || '-'],
                  ['No. Serdik', selectedUser.no_serdik || '-'],
                  ['Kementerian/Lembaga', selectedUser.kementerian_lembaga || '-'],
                  ['Negara Asal', selectedUser.negara_asal || '-'],
                  ['Keahlian', selectedUser.keahlian || '-'],
                  ['Sertifikasi', selectedUser.sertifikasi || '-']
                ].map(([label, value]) => (
                  <div key={label} className="bg-neutral-950 p-3 rounded-xl border border-neutral-800/80">
                    <p className="text-[10px] font-bold uppercase text-neutral-500">{label}</p>
                    <p className="text-neutral-200 font-semibold mt-0.5 break-words">{value}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-4 bg-neutral-950 border-t border-neutral-800">
              <button
                type="button"
                onClick={() => setIsViewModalOpen(false)}
                className="w-full rounded-xl bg-neutral-850 hover:bg-neutral-800 py-2.5 text-xs font-bold text-neutral-300 transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE USER MODAL */}
      {isDeleteModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-neutral-200">
            <div className="bg-neutral-950 p-5 border-b border-neutral-800 flex justify-between items-center">
              <h4 className="text-sm font-black uppercase text-rose-400 tracking-wider">Konfirmasi Hapus Pengguna</h4>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="text-neutral-500 hover:text-white font-bold text-lg"
              >
                &times;
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-neutral-300 leading-5">
                Apakah Anda yakin ingin menghapus akun pengguna ini secara permanen?
              </p>
              <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 space-y-1">
                <p className="text-xs font-bold text-white">{selectedUser.name}</p>
                <p className="text-[11px] font-mono text-polri-goldSoft">NRP/NIP: {selectedUser.nrp_nip}</p>
                <p className="text-[10px] text-neutral-400">Role: {selectedUser.role_label}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 rounded-xl bg-neutral-850 hover:bg-neutral-800 py-3 text-xs font-bold text-neutral-400 transition"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteUser}
                  className="flex-1 rounded-xl bg-rose-700 hover:bg-rose-600 py-3 text-xs font-bold text-white transition disabled:opacity-50"
                >
                  {isDeleting ? 'Menghapus...' : 'Hapus Pengguna'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT USERS MODAL */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-neutral-200">
            <div className="bg-neutral-950 p-5 border-b border-neutral-800 flex justify-between items-center shrink-0">
              <div>
                <h4 className="text-sm font-black uppercase text-polri-goldSoft tracking-wider">
                  Import Pengguna Massal (CSV / JSON)
                </h4>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Unggah file CSV atau JSON sesuai format template. Password default pengguna baru adalah <code className="text-polri-goldSoft">polri123</code> jika kolom password dikosongkan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="text-neutral-500 hover:text-white font-bold text-lg"
              >
                &times;
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Step 1: Template & File Upload */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                    1. Unduh Template &amp; Pilih File
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 border border-neutral-700 hover:border-polri-gold px-3.5 py-2 text-xs font-bold text-neutral-200 hover:text-white transition"
                  >
                    <DocumentArrowDownIcon className="h-4 w-4 text-polri-goldSoft" />
                    Unduh Template CSV
                  </button>
                  <div>
                    <input
                      type="file"
                      accept=".csv,.json,text/csv,application/json"
                      onChange={handleImportFileSelect}
                      className="block w-full text-xs text-neutral-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-polri-maroon file:text-white hover:file:bg-polri-brownDark cursor-pointer"
                    />
                    {importFileName && (
                      <p className="text-[11px] text-polri-goldSoft mt-2 font-semibold">
                        File terpilih: {importFileName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-wider text-polri-goldSoft">
                    2. Penanganan Duplikat (NRP / NIP Sama)
                  </p>
                  <div className="space-y-2 text-xs">
                    <label className="flex items-start gap-2.5 cursor-pointer p-2 rounded-xl border border-neutral-800 hover:border-neutral-700">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === 'skip'}
                        onChange={() => setImportMode('skip')}
                        className="mt-0.5 accent-amber-500"
                      />
                      <div>
                        <p className="font-bold text-white">Lewati (Skip)</p>
                        <p className="text-[11px] text-neutral-400">Hanya menambah NRP/NIP baru, data lama tidak diubah.</p>
                      </div>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer p-2 rounded-xl border border-neutral-800 hover:border-neutral-700">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === 'upsert'}
                        onChange={() => setImportMode('upsert')}
                        className="mt-0.5 accent-amber-500"
                      />
                      <div>
                        <p className="font-bold text-white">Perbarui Data Lama (Upsert)</p>
                        <p className="text-[11px] text-neutral-400">Memperbarui profil pengguna jika NRP/NIP sudah terdaftar.</p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {importError && (
                <div className="rounded-xl bg-rose-950/40 border border-rose-900/60 p-3 text-xs text-rose-300 flex items-start gap-2">
                  <ExclamationTriangleIcon className="h-5 w-5 shrink-0 text-rose-400" />
                  <span>{importError}</span>
                </div>
              )}

              {/* Import Result Banner */}
              {importResult && (
                <div className="bg-neutral-950 border border-emerald-800/60 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-black text-emerald-400">Ringkasan Hasil Import:</span>
                    <span className="px-2.5 py-1 rounded-lg bg-neutral-900 text-white font-bold">Total: {importResult.summary.total}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-300 font-bold">Dibuat: {importResult.summary.created}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-blue-950 text-blue-300 font-bold">Diperbarui: {importResult.summary.updated}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-950 text-amber-300 font-bold">Dilewati: {importResult.summary.skipped}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-950 text-rose-300 font-bold">Gagal: {importResult.summary.failed}</span>
                  </div>

                  {importResult.errors.length > 0 && (
                    <div className="max-h-32 overflow-y-auto bg-rose-950/20 border border-rose-900/40 rounded-xl p-3 space-y-1 text-[11px] text-rose-300">
                      {importResult.errors.map((e, idx) => (
                        <p key={idx}>
                          Baris {e.row} ({e.nrp_nip}): {e.message}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Preview Table */}
              {importRows.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <p className="font-bold text-white">
                      Pratinjau Data ({importRows.length} baris: <span className="text-emerald-400">{validImportCount} valid</span>
                      {invalidImportCount > 0 && (
                        <>, <span className="text-rose-400">{invalidImportCount} bermasalah</span></>
                      )}
                      )
                    </p>
                    {importRows.length > 50 && (
                      <span className="text-[11px] text-neutral-400">Menampilkan 50 baris pertama</span>
                    )}
                  </div>

                  <div className="bg-neutral-950 border border-neutral-800 rounded-2xl overflow-hidden">
                    <div className="max-h-64 overflow-auto">
                      <table className="w-full text-left text-[11px] text-neutral-300">
                        <thead className="bg-neutral-900 border-b border-neutral-800 text-neutral-400 uppercase text-[10px]">
                          <tr>
                            <th className="px-3 py-2.5">#</th>
                            <th className="px-3 py-2.5">Nama</th>
                            <th className="px-3 py-2.5">NRP/NIP</th>
                            <th className="px-3 py-2.5">Role</th>
                            <th className="px-3 py-2.5">Pangkat</th>
                            <th className="px-3 py-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-800/60">
                          {importRows.slice(0, 50).map((row) => (
                            <tr key={row.rowNumber} className="hover:bg-neutral-900/40">
                              <td className="px-3 py-2 text-neutral-500">{row.rowNumber}</td>
                              <td className="px-3 py-2 font-semibold text-white">{row.name || '-'}</td>
                              <td className="px-3 py-2 font-mono text-polri-goldSoft">{row.nrp_nip || '-'}</td>
                              <td className="px-3 py-2">{row.role || '-'}</td>
                              <td className="px-3 py-2">{row.pangkat || '-'}</td>
                              <td className="px-3 py-2">
                                {row.isValid ? (
                                  <span className="text-emerald-400 font-bold">Siap Import</span>
                                ) : (
                                  <span className="text-rose-400 font-bold">{row.errorMsg}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 bg-neutral-950 border-t border-neutral-800 flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="flex-1 rounded-xl bg-neutral-850 hover:bg-neutral-800 py-3 text-xs font-bold text-neutral-400 transition"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={isImporting || validImportCount === 0}
                onClick={handleExecuteImport}
                className="flex-1 rounded-xl bg-polri-maroon hover:bg-polri-brownDark py-3 text-xs font-bold text-white transition disabled:opacity-50"
              >
                {isImporting ? 'Mengimpor...' : `Import ${validImportCount} Pengguna`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

