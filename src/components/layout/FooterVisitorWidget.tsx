'use client'

import { ServerIcon, UsersIcon } from '@heroicons/react/24/outline'
import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'

interface ClientIpResponse {
  ip?: string
  displayIp?: string
  lanIp?: string | null
  isLocal?: boolean
}

interface VisitorSummaryResponse {
  status?: string
  visitorNumber?: number
  uniqueIps?: number
  clientIp?: string
  lanIp?: string | null
  isLocal?: boolean
}

export function FooterVisitorWidget() {
  const [count, setCount] = useState(0)
  const [uniqueIps, setUniqueIps] = useState(0)
  const [ipAddress, setIpAddress] = useState('Memuat...')
  const [isLocalIp, setIsLocalIp] = useState(false)

  useEffect(() => {
    const cachedNum = sessionStorage.getItem('sespim_visitor_num')
    if (cachedNum) {
      setCount(Number(cachedNum))
    }

    const handleVisitorNumber = (e: Event) => {
      const customEvent = e as CustomEvent<number>
      if (typeof customEvent.detail === 'number' && customEvent.detail > 0) {
        setCount(customEvent.detail)
      }
    }

    const handleClientIpEvent = (e: Event) => {
      const customEvent = e as CustomEvent<string>
      if (customEvent.detail) {
        setIpAddress((prev) => (prev === 'Memuat...' || prev === 'Tidak tersedia' ? customEvent.detail : prev))
      }
    }

    window.addEventListener('sespim_visitor_number', handleVisitorNumber)
    window.addEventListener('sespim_client_ip', handleClientIpEvent)

    // 1. Resolve traced client IP from Next.js server route
    fetch('/api/client-ip', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data: ClientIpResponse) => {
        if (data.displayIp || data.ip) {
          setIpAddress(data.displayIp || data.ip || '127.0.0.1')
          setIsLocalIp(Boolean(data.isLocal))
        }
      })
      .catch(() => {
        // Will be filled by backend visitor-info fallback below
      })

    // 2. Always sync visitor count & fallback IP directly from backend API
    apiFetch('/api/activity/visitor-info', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: VisitorSummaryResponse) => {
        if (typeof data.visitorNumber === 'number' && data.visitorNumber > 0) {
          setCount((prev) => Math.max(prev, data.visitorNumber || 0))
          sessionStorage.setItem('sespim_visitor_num', String(data.visitorNumber))
        }
        if (typeof data.uniqueIps === 'number') {
          setUniqueIps(data.uniqueIps)
        }
        if (data.clientIp) {
          setIpAddress((prev) => {
            if (prev !== 'Memuat...' && prev !== 'Tidak tersedia') return prev
            if (data.isLocal && data.lanIp) {
              setIsLocalIp(true)
              return `${data.lanIp} (Local: ${data.clientIp})`
            }
            setIsLocalIp(Boolean(data.isLocal))
            return data.clientIp || '127.0.0.1'
          })
        }
      })
      .catch(() => {
        setIpAddress((prev) => (prev === 'Memuat...' ? '127.0.0.1 (Offline)' : prev))
      })

    return () => {
      window.removeEventListener('sespim_visitor_number', handleVisitorNumber)
      window.removeEventListener('sespim_client_ip', handleClientIpEvent)
    }
  }, [])

  return (
    <div className="grid gap-2 rounded-lg border border-polri-gold/30 bg-white/5 p-2 sm:grid-cols-[minmax(200px,0.75fr)_minmax(0,1.25fr)]">
      <div className="inline-flex min-h-11 items-center justify-between gap-3 rounded-lg border border-polri-gold/40 bg-polri-gold px-4 py-2 text-left text-sm font-black text-polri-brownDark">
        <span className="inline-flex items-center gap-2">
          <UsersIcon className="h-5 w-5" aria-hidden="true" />
          Pengunjung Ke
        </span>
        <div className="flex items-center gap-2">
          {uniqueIps > 0 && (
            <span className="hidden rounded-md bg-polri-brownDark/15 px-2 py-0.5 text-[10px] font-bold text-polri-brownDark sm:inline-block" title="Jumlah IP Unik Tercatat">
              {uniqueIps} IP
            </span>
          )}
          <span className="rounded-lg bg-polri-brownDark px-3 py-1 text-white tabular-nums">
            {count > 0 ? count.toLocaleString('id-ID') : '...'}
          </span>
        </div>
      </div>
      <div className="flex min-h-11 items-center gap-3 rounded-lg border border-white/10 bg-polri-brownDark/60 px-4 py-2 text-sm text-white/78">
        <ServerIcon className="h-5 w-5 shrink-0 text-polri-goldSoft" aria-hidden="true" />
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="shrink-0 font-bold text-polri-goldSoft">Alamat IP Pengguna</p>
          <div className="flex items-center gap-2 min-w-0 sm:justify-end">
            {isLocalIp && (
              <span className="shrink-0 rounded bg-polri-gold/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-polri-goldSoft">
                Lokal
              </span>
            )}
            <p className="min-w-0 break-all font-mono text-xs text-white/90 sm:text-right">{ipAddress}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
