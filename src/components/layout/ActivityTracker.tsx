'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { apiFetch } from '@/lib/api'

export function ActivityTracker() {
  const pathname = usePathname()

  useEffect(() => {
    const cachedNum = sessionStorage.getItem('sespim_visitor_num')
    if (cachedNum) {
      window.dispatchEvent(new CustomEvent('sespim_visitor_number', { detail: Number(cachedNum) }))
    }

    if (!pathname) return

    const timer = setTimeout(async () => {
      let user = null
      try {
        const userJson = sessionStorage.getItem('sespim_user')
        if (userJson) {
          user = JSON.parse(userJson)
        }
      } catch (err) {
        console.warn('Failed to parse sespim_user from sessionStorage:', err)
      }

      // Ignore logging administrative dashboard operations inside activity to avoid log flooding
      if (pathname.startsWith('/admin')) {
        return
      }

      // Resolve client IP from Next.js edge/server route so proxy headers are preserved
      let clientIp: string | undefined
      try {
        const ipRes = await fetch('/api/client-ip', { cache: 'no-store' })
        if (ipRes.ok) {
          const ipData: { ip?: string; lanIp?: string; isLocal?: boolean } = await ipRes.json()
          clientIp = ipData.isLocal && ipData.lanIp ? ipData.lanIp : ipData.ip
        }
      } catch {
        // Backend will fall back to Express socket/header extraction
      }

      const payload = {
        userId: user?.id || null,
        name: user?.name || null,
        nrp_nip: user?.nrpNip || user?.nrp_nip || null,
        role: user?.role || null,
        ipAddress: clientIp,
        action: user
          ? `Mengakses halaman ${pathname}`
          : `Mengakses halaman publik ${pathname}`
      }

      apiFetch('/api/activity/log', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
        .then((res) => res.json())
        .then((json: { visitorNumber?: number; clientIp?: string }) => {
          if (typeof json.visitorNumber === 'number' && json.visitorNumber > 0) {
            sessionStorage.setItem('sespim_visitor_num', String(json.visitorNumber))
            window.dispatchEvent(new CustomEvent('sespim_visitor_number', { detail: json.visitorNumber }))
          }
          if (json.clientIp) {
            window.dispatchEvent(new CustomEvent('sespim_client_ip', { detail: json.clientIp }))
          }
        })
        .catch((err) => {
          console.warn('Failed to log page visit activity:', err)
        })
    }, 600)

    return () => clearTimeout(timer)
  }, [pathname])

  return null
}
