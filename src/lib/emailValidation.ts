/**
 * Lista de domínios de e-mail temporário / descartável bloqueados no cadastro
 * e utilitários para cálculo e validação de data de nascimento + idade.
 */

const DISPOSABLE_DOMAINS: ReadonlySet<string> = new Set([
  '10minutemail.com',
  '10minutemail.net',
  '10minutemail.org',
  '20minutemail.com',
  '33mail.com',
  'anonbox.net',
  'bccto.me',
  'burnermail.io',
  'chacuo.net',
  'cock.li',
  'crazymailing.com',
  'deadaddress.com',
  'discard.email',
  'discardmail.com',
  'dispostable.com',
  'dropmail.me',
  'emailondeck.com',
  'emailsensei.com',
  'emailtemporanea.com',
  'emailtemporanea.net',
  'emailtemporario.com.br',
  'ephemail.net',
  'fakeinbox.com',
  'fakemail.net',
  'fakemailgenerator.com',
  'filzmail.com',
  'geradordeemail.com.br',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'harakirimail.com',
  'inboxbear.com',
  'inboxkitten.com',
  'incognitomail.org',
  'instantemailaddress.com',
  'invertexto.com',
  'jetable.org',
  'kasmail.com',
  'koszmail.pl',
  'kurzepost.de',
  'linshi-email.com',
  'mail-temp.com',
  'mailcatch.com',
  'maildrop.cc',
  'mailexpire.com',
  'mailforspam.com',
  'mailinator.com',
  'mailinator.net',
  'mailinator2.com',
  'mailnesia.com',
  'mailnull.com',
  'mailsac.com',
  'mailtemp.info',
  'mailtothis.com',
  'meltmail.com',
  'mintemail.com',
  'mohmal.com',
  'moakt.com',
  'mt2015.com',
  'mytemp.email',
  'mytrashmail.com',
  'nada.email',
  'nada.ltd',
  'neomailbox.com',
  'nervmich.net',
  'nospam.ze.tc',
  'nowmymail.com',
  'objectmail.com',
  'onewaymail.com',
  'owlymail.com',
  'pokemail.net',
  'proxymail.eu',
  'putthisinyourspamdatabase.com',
  'quickinbox.com',
  'rcpt.at',
  'safetymail.info',
  'sendspamhere.com',
  'sharklasers.com',
  'shitmail.me',
  'shortmail.net',
  'Sogetthis.com'.toLowerCase(),
  'spam4.me',
  'spamavert.com',
  'spambob.com',
  'spambog.com',
  'spambox.us',
  'spamex.com',
  'spamfree24.org',
  'spamgourmet.com',
  'spamherelots.com',
  'spamhole.com',
  'spaml.com',
  'spammotel.com',
  'spamobox.com',
  'spamspot.com',
  'temp-mail.io',
  'temp-mail.org',
  'temp-mail.ru',
  'tempail.com',
  'tempalias.com',
  'tempe-mail.com',
  'tempemail.biz',
  'tempemail.co.za',
  'tempemail.com',
  'tempemail.net',
  'tempinbox.co.uk',
  'tempinbox.com',
  'tempmail.co',
  'tempmail.com',
  'tempmail.de',
  'tempmail.eu',
  'tempmail.it',
  'tempmail.net',
  'tempmail.org',
  'tempmail.plus',
  'tempmail.us',
  'tempmailaddress.com',
  'tempmailo.com',
  'tempomail.fr',
  'temporarily.de',
  'temporarioemail.com.br',
  'temporaryemail.net',
  'temporaryemail.us',
  'temporaryforwarding.com',
  'temporaryinbox.com',
  'temporarymailaddress.com',
  'throwam.com',
  'throwaway.email',
  'throwawaymail.com',
  'tmail.ws',
  'tmailinator.com',
  'tmpmail.net',
  'tmpmail.org',
  'trash-mail.at',
  'trash-mail.com',
  'trash-mail.de',
  'trash2009.com',
  'trashmail.at',
  'trashmail.com',
  'trashmail.de',
  'trashmail.io',
  'trashmail.me',
  'trashmail.net',
  'trashmail.org',
  'trashmailer.com',
  'trbvm.com',
  'tuamaeaquelaursa.com',
  'wegwerfmail.de',
  'wegwerfmail.net',
  'wegwerfmail.org',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
])

const DISPOSABLE_DOMAIN_PATTERNS: ReadonlyArray<RegExp> = [
  /(^|\.)tempmail\./i,
  /(^|\.)temp-mail\./i,
  /(^|\.)10minutemail\./i,
  /(^|\.)guerrillamail\./i,
  /(^|\.)mailinator\./i,
  /(^|\.)yopmail\./i,
  /(^|\.)trashmail\./i,
  /(^|\.)throwaway/i,
  /(^|\.)fakeinbox/i,
  /(^|\.)fakemail/i,
  /(^|\.)burnermail/i,
  /emailtemporar/i,
]

export function extractEmailDomain(email: string): string {
  const parts = email.trim().toLowerCase().split('@')
  return parts.length === 2 ? parts[1] : ''
}

export function isDisposableEmail(email: string): boolean {
  const domain = extractEmailDomain(email)
  if (!domain || !domain.includes('.')) return false

  if (DISPOSABLE_DOMAINS.has(domain)) return true

  // verifica também domínio pai caso seja subdomínio (ex.: sub.yopmail.com)
  const segments = domain.split('.')
  if (segments.length > 2) {
    const rootDomain = segments.slice(-2).join('.')
    if (DISPOSABLE_DOMAINS.has(rootDomain)) return true
  }

  return DISPOSABLE_DOMAIN_PATTERNS.some((pattern) => pattern.test(domain))
}

/** Valida formato real de e-mail e bloqueia provedores descartáveis/temporários. */
export function validatePermanentEmail(email: string): string | null {
  const clean = email.trim().toLowerCase()
  if (!clean) return 'Informe seu e-mail para continuar.'

  const basicEmailRegex = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i
  if (!basicEmailRegex.test(clean)) {
    return 'Digite um e-mail válido (ex.: voce@gmail.com).'
  }

  if (isDisposableEmail(clean)) {
    return 'E-mails temporários ou descartáveis não são permitidos. Use seu e-mail pessoal (Gmail, Outlook, iCloud, Yahoo, etc.).'
  }

  return null
}

/** Calcula a idade exata em anos a partir de uma data YYYY-MM-DD. */
export function calculateAgeFromBirthDate(birthDate: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null
  const [yearStr, monthStr, dayStr] = birthDate.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null

  const check = new Date(Date.UTC(year, month - 1, day))
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }

  let age = now.getFullYear() - year
  const monthDiff = now.getMonth() + 1 - month
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) {
    age -= 1
  }

  if (age < 0 || age > 120) return null
  return age
}
