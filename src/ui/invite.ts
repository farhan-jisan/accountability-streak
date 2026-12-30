const KEY = 'invite'

export interface Invite {
  gid: string
  code: string
}

export function readInvite(text: string): Invite | null {
  const match = text.match(/\/join\/([^/\s?#]+)\/([^/\s?#]+)/)
  return match ? { gid: match[1], code: match[2] } : null
}

/** Remembers an invite link through sign-up. */
export function pendingInvite(): Invite | null {
  const fromUrl = readInvite(location.pathname)
  if (fromUrl) sessionStorage.setItem(KEY, location.pathname)
  return fromUrl ?? readInvite(sessionStorage.getItem(KEY) ?? '')
}

export const forgetInvite = () => sessionStorage.removeItem(KEY)
