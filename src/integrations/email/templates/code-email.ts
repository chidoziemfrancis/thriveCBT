import {
  emailColors as c,
  emailFont,
  emailLayout,
  escapeHtml,
} from './layout.js';

type CodeEmail = {
  subject: string;
  heading: string;
  intro: string;
  code: string;
  minutes: number;
  /** What to do if the person didn't ask for the code. */
  ignoreNote: string;
};

/** A one-time code email, as plain text and branded HTML. */
export function codeEmail({
  subject,
  heading,
  intro,
  code,
  minutes,
  ignoreNote,
}: CodeEmail) {
  const text = `${intro}\n\nYour code is ${code}. It works for ${minutes} minutes.\n\n${ignoreNote}`;
  const content = `
<h1 style="margin:0 0 12px;font-size:22px;line-height:28px;font-weight:700;color:${c.ink};">${escapeHtml(heading)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:24px;color:${c.muted};">${escapeHtml(intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td align="center" style="background:#DDF3EC;border-radius:18px;padding:22px 12px;">
<div style="font-family:'SF Mono', Menlo, Consolas, monospace;font-size:34px;line-height:40px;font-weight:700;letter-spacing:10px;color:#0E6B5D;padding-left:10px;">${escapeHtml(code)}</div>
</td></tr>
</table>
<p style="margin:16px 0 24px;font-family:${emailFont};font-size:14px;line-height:20px;color:${c.muted};text-align:center;">This code works for ${minutes} minutes.</p>
<p style="margin:0;padding-top:20px;border-top:1px solid ${c.border};font-size:13px;line-height:20px;color:${c.faint};">${escapeHtml(ignoreNote)}</p>`;
  return {
    subject,
    text,
    html: emailLayout({ preview: `Your code is ${code}`, content }),
  };
}
