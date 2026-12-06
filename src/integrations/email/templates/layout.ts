const COLORS = {
  page: '#FBF7F0',
  card: '#FFFFFF',
  border: '#E6DFD3',
  ink: '#1F2A2E',
  muted: '#5B6770',
  faint: '#8A949A',
  primary: '#12806F',
};
const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** The branded shell every HTML email sits in; `content` must already be escaped. */
export function emailLayout({
  preview,
  content,
}: {
  preview: string;
  content: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>ThriveCBT</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.page};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td style="padding:0 8px 20px;font-family:${FONT};font-size:20px;font-weight:700;color:${COLORS.primary};letter-spacing:-0.3px;">ThriveCBT</td></tr>
<tr><td style="background:${COLORS.card};border:1px solid ${COLORS.border};border-radius:24px;padding:32px 28px;font-family:${FONT};color:${COLORS.ink};">
${content}
</td></tr>
<tr><td style="padding:20px 8px 0;font-family:${FONT};font-size:12px;line-height:18px;color:${COLORS.faint};">
You’re getting this email because of your ThriveCBT account. Please don’t reply; this inbox isn’t monitored.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export const emailColors = COLORS;
export const emailFont = FONT;
