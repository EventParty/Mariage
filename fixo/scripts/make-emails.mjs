// Génère les modèles d'e-mail de connexion (Supabase › Authentication › Emails)
// dans docs/emails/. Lancer : node scripts/make-emails.mjs
// HTML « e-mail » : tableaux et styles en ligne, sans image ni police externe.
import { mkdirSync, writeFileSync } from 'node:fs';

const BLUE = '#0A5BFF';
const ORANGE = '#F97316';
const INK = '#0F172A';
const MUTED = '#64748B';
const BG = '#F1F5F9';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function layout(e) {
  // Espaces insécables avant ? : ! ; (typographie française).
  return html(e).replace(/ ([?:!;])/g, '&nbsp;$1');
}

function html({ preheader, title, intro, button, after }) {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:${BG};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BG};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
<tr><td style="padding:0 4px 20px;font-family:${FONT};font-size:26px;font-weight:800;letter-spacing:-1px;">
<span style="color:${BLUE};">dépan</span><span style="color:${ORANGE};">live</span>
</td></tr>
<tr><td style="background:#FFFFFF;border-radius:16px;padding:32px 28px;font-family:${FONT};color:${INK};">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;color:${INK};">${title}</h1>
${intro.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${INK};">${p}</p>`).join('\n')}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
<tr><td align="center" bgcolor="${BLUE}" style="border-radius:12px;">
<a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:15px 28px;font-family:${FONT};font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">${button}</a>
</td></tr>
</table>
${after.map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:${MUTED};">${p}</p>`).join('\n')}
<p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:${MUTED};">Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :<br>
<a href="{{ .ConfirmationURL }}" style="color:${BLUE};word-break:break-all;">{{ .ConfirmationURL }}</a></p>
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${MUTED};text-align:center;">
Dépanlive · Un pro vous guide en visio pour régler votre panne.<br>
Une question ? <a href="mailto:support@depanlive.fr" style="color:${MUTED};">support@depanlive.fr</a> · <a href="https://depanlive.fr" style="color:${MUTED};">depanlive.fr</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

const EMAILS = [
  {
    file: 'reset-password.html',
    tab: 'Reset Password',
    subject: 'Dépanlive : choisissez un nouveau mot de passe',
    preheader: 'Votre lien pour changer de mot de passe, valable 1 heure.',
    title: 'Nouveau mot de passe',
    intro: [
      'Bonjour,',
      'Vous avez demandé à changer le mot de passe de votre compte Dépanlive. Touchez le bouton ci-dessous pour en choisir un nouveau.',
    ],
    button: 'Changer mon mot de passe',
    after: [
      '📱 Ouvrez ce lien <strong>depuis le téléphone où l’app Dépanlive est installée</strong>. Il est valable 1 heure.',
      'Vous n’êtes pas à l’origine de cette demande ? Ignorez simplement cet e-mail : votre mot de passe actuel reste valable.',
    ],
  },
  {
    file: 'confirm-signup.html',
    tab: 'Confirm signup',
    subject: 'Dépanlive : confirmez votre adresse e-mail',
    preheader: 'Un dernier geste pour activer votre compte.',
    title: 'Bienvenue sur Dépanlive',
    intro: [
      'Bonjour,',
      'Merci d’avoir créé votre compte. Confirmez votre adresse e-mail pour pouvoir suivre vos demandes et retrouver vos comptes rendus de visio.',
    ],
    button: 'Confirmer mon adresse',
    after: [
      'Vous n’avez pas créé de compte Dépanlive ? Ignorez cet e-mail, aucun compte ne sera activé.',
    ],
  },
  {
    file: 'change-email.html',
    tab: 'Change Email Address',
    subject: 'Dépanlive : confirmez votre nouvelle adresse e-mail',
    preheader: 'Confirmez le changement d’adresse de votre compte.',
    title: 'Changement d’adresse e-mail',
    intro: [
      'Bonjour,',
      'Vous avez demandé à remplacer l’adresse <strong>{{ .Email }}</strong> par <strong>{{ .NewEmail }}</strong> sur votre compte Dépanlive.',
    ],
    button: 'Confirmer la nouvelle adresse',
    after: [
      'Vous n’êtes pas à l’origine de cette demande ? Ignorez cet e-mail et écrivez-nous à support@depanlive.fr.',
    ],
  },
];

const dir = new URL('../docs/emails/', import.meta.url);
mkdirSync(dir, { recursive: true });
let readme = '# Modèles d’e-mail (Supabase › Authentication › Emails)\n\nGénérés par `node scripts/make-emails.mjs`. Pour chacun : ouvrir l’onglet indiqué, coller le sujet, puis tout le contenu du fichier `.html` dans le corps (onglet Source), et Save.\n\n| Onglet Supabase | Sujet | Fichier |\n|---|---|---|\n';
for (const e of EMAILS) {
  writeFileSync(new URL(e.file, dir), layout(e));
  readme += `| ${e.tab} | ${e.subject} | \`${e.file}\` |\n`;
}
writeFileSync(new URL('README.md', dir), readme);
console.log('OK', EMAILS.map((e) => e.file).join(', '));
