// The CLI template has exactly one plain script element. Preserve every byte
// of its body for CSP and fail the build if the template breaks that contract.
export function inlinePlayer(html) {
  const parts = html.split(/(<\/?script\b[^>]*>)/i);
  if (parts.length !== 5 || parts[1].toLowerCase() !== '<script>' ||
      parts[3].toLowerCase() !== '</script>' || !parts[2].trim()) {
    throw new Error('Expected exactly one inline player script');
  }
  return parts[2];
}
