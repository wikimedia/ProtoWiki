import type { HeaderItem } from '@/components/header/headerItems'

/** Minerva bar's default right-hand items — shared with `ChromeHeader`'s `#user-menu` swap. */
export const MINERVA_DEFAULT_RIGHT: HeaderItem[] = [
  { type: 'button', icon: 'search', label: 'Search' },
  { type: 'button', icon: 'bell-outline', label: 'Notifications' },
  { type: 'button', icon: 'user-avatar-outline', label: 'User menu' },
]

/**
 * Logged out, production Minerva has no notifications button: only search and the
 * user menu (avatar + chevron), whose dropdown holds Create account and Log in.
 */
export const MINERVA_LOGGED_OUT_RIGHT: HeaderItem[] = MINERVA_DEFAULT_RIGHT.filter(
  (item) => !(item.type === 'button' && item.label === 'Notifications'),
)

/** The default right-hand items for the current mock user. */
export function minervaDefaultRight(loggedOut: boolean): HeaderItem[] {
  return loggedOut ? MINERVA_LOGGED_OUT_RIGHT : MINERVA_DEFAULT_RIGHT
}
