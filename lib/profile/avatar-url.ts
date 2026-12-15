/**
 * Profile photos live in our public `avatars` bucket only. `avatar_url` is a
 * column students may write, so anything else (another site's image, which
 * could track who views a profile) is never shown: the avatar falls back to
 * initials. The database checks the shape too (migration 20270106000000).
 */
export function isOwnAvatarUrl(url: string | null | undefined, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL): boolean {
  if (!url || !supabaseUrl) return false;
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/avatars/`;
  if (!url.startsWith(prefix)) return false;
  // "<user id>/<file name>", nothing that walks out of the bucket.
  return /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}(\?[A-Za-z0-9=&._-]*)?$/i.test(url.slice(prefix.length)) && !url.includes("..");
}
