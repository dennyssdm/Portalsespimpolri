import os from 'os'
import { headers } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

function normalizeIp(rawIp?: string | null): string {
  if (!rawIp) return ''
  let ip = rawIp.trim()
  if (!ip) return ''

  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.split(':')[0]
  }
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7)
  }
  if (ip === '::1' || ip === '0:0:0:0:0:0:0:1') {
    return '127.0.0.1'
  }
  return ip
}

function getLocalLanIp(): string | null {
  try {
    const interfaces = os.networkInterfaces()
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address
        }
      }
    }
  } catch {
    // Ignore interface lookup failures
  }
  return null
}

function parseForwardedHeader(forwarded: string | null): string {
  if (!forwarded) return ''
  const match = forwarded.match(/for=([^;,\s]+)/i)
  if (!match) return ''
  return match[1].replace(/^"|"$/g, '').replace(/^\[|\]$/g, '')
}

export async function GET(request: NextRequest) {
  const headersList = await headers()

  const candidates = [
    headersList.get('cf-connecting-ip'),
    headersList.get('true-client-ip'),
    headersList.get('x-real-ip'),
    headersList.get('x-forwarded-for')?.split(',')[0]?.trim(),
    headersList.get('x-client-ip'),
    parseForwardedHeader(headersList.get('forwarded')),
    (request as NextRequest & { ip?: string }).ip
  ]

  let resolvedIp = ''
  let source: 'proxy-header' | 'request-ip' | 'localhost' = 'localhost'

  for (let i = 0; i < candidates.length; i++) {
    const normalized = normalizeIp(candidates[i])
    if (normalized) {
      resolvedIp = normalized
      source = i < candidates.length - 1 ? 'proxy-header' : 'request-ip'
      break
    }
  }

  if (!resolvedIp) {
    resolvedIp = '127.0.0.1'
    source = 'localhost'
  }

  const isLocal = resolvedIp === '127.0.0.1' || resolvedIp === '::1'
  const lanIp = isLocal ? getLocalLanIp() : null
  const displayIp = isLocal
    ? lanIp
      ? `${lanIp} (Local: 127.0.0.1)`
      : '127.0.0.1 (Localhost)'
    : resolvedIp

  return NextResponse.json(
    {
      ip: resolvedIp,
      displayIp,
      lanIp,
      isLocal,
      source
    },
    {
      headers: {
        'Cache-Control': 'no-store'
      }
    }
  )
}
