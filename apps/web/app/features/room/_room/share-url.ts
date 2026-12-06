export function roomShareUrlAtOrigin(shareUrl: string, origin: string) {
  const currentOrigin = new URL(origin);
  const targetUrl = new URL(shareUrl, currentOrigin);

  return new URL(
    `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`,
    currentOrigin,
  ).toString();
}
