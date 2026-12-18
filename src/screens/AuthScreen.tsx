import { useEffect, useState } from 'react'
import { useAuth, validatePassword } from '../auth'
import { useI18n } from '../i18n'
import { Wordmark } from '../holiday'
import LanguageSwitcher from '../LanguageSwitcher'
import Segmented from '../Segmented'
import ThemeSwitcher from '../ThemeSwitcher'
import { Checkbox } from '../Controls'
import { PHONE_AUTH_ENABLED, normalizeUzPhone, formatUzPhone } from '../lib/phone'
import LegalScreen from './LegalScreen'
import { Mail, Lock, User, ArrowUp, CheckCircle2, Eye, EyeOff, AlertCircle, Phone } from '../icons'

type View = 'signin' | 'signup' | 'forgot' | 'confirm' | 'reset-sent' | 'phone'

const inputStyle = {
  flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: 'var(--ink)',
  fontSize: 16, fontFamily: 'Outfit, Onest, sans-serif',
} as const

const fieldStyle = { display: 'flex', alignItems: 'center', gap: 10, padding: '13px 16px', borderRadius: 14 } as const

const primaryBtn = {
  marginTop: 8, padding: '15px 0', borderRadius: 16, border: 'none', background: '#0ABAB5', color: '#080808',
  fontSize: 15, fontWeight: 800, fontFamily: 'Outfit, Onest, sans-serif', display: 'flex', alignItems: 'center',
  justifyContent: 'center', gap: 8, width: '100%',
} as const

const linkBtn = {
  background: 'none', border: 'none', color: 'var(--accent-text)', fontSize: 13, fontWeight: 700, padding: 0,
  fontFamily: 'Outfit, Onest, sans-serif',
} as const

function Shell({ children, center }: { children: React.ReactNode; center?: boolean }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center' }}>
      <div
        className="fade-in"
        style={{
          width: '100%', maxWidth: 430, display: 'flex', flexDirection: 'column', justifyContent: 'center',
          padding: '32px 24px', textAlign: center ? 'center' : 'left', alignItems: center ? 'center' : 'stretch',
        }}
      >
        {children}
      </div>
    </div>
  )
}

function PasswordField({ value, onChange, placeholder, autoComplete }: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  autoComplete: string
}) {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  return (
    <div className="glass" style={fieldStyle}>
      <Lock size={16} color="rgba(var(--fg-rgb),calc(0.5 * var(--tb)))" strokeWidth={1.8} />
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        maxLength={72}
        style={inputStyle}
      />
      <button
        type="button"
        onClick={() => setShow(s => !s)}
        aria-label={show ? t('auth.hidePassword') : t('auth.showPassword')}
        style={{ background: 'none', border: 'none', padding: 4, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))', display: 'flex' }}
      >
        {show ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
      </button>
    </div>
  )
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="fade-in" style={{ margin: 0, fontSize: 12.5, color: '#ff4d6d', display: 'flex', gap: 6, alignItems: 'flex-start' }}>
      <AlertCircle size={14} strokeWidth={2} style={{ flexShrink: 0, marginTop: 1 }} /> {message}
    </p>
  )
}

/** Shown after the user opens a password-reset email link. */
function NewPasswordForm() {
  const { t } = useI18n()
  const { updatePassword, finishRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const problem = validatePassword(password)
    if (problem) return setError(problem)
    setBusy(true)
    const { error: err } = await updatePassword(password)
    setBusy(false)
    if (err) return setError(err)
    finishRecovery()
  }

  return (
    <Shell>
      <h1 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 800 }}>{t('auth.newPassword')}</h1>
      <p style={{ margin: '0 0 20px', fontSize: 14, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))' }}>{t('auth.pw.hint')}</p>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <PasswordField value={password} onChange={setPassword} placeholder={t('auth.newPasswordPlaceholder')} autoComplete="new-password" />
        <ErrorLine message={error} />
        <button type="submit" disabled={busy} style={{ ...primaryBtn, opacity: busy ? 0.7 : 1 }}>
          {busy ? t('auth.saving') : t('auth.savePassword')}
        </button>
      </form>
    </Shell>
  )
}

/** Sign in (or sign up) with a one-time code sent by SMS. */
function PhoneLogin({ onBack, openLegal }: { onBack: () => void; openLegal: (doc: 'terms' | 'privacy') => void }) {
  const { t } = useI18n()
  const { sendPhoneCode, verifyPhoneCode } = useAuth()
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phoneInput, setPhoneInput] = useState('')
  const [e164, setE164] = useState('')
  const [code, setCode] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = window.setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => window.clearTimeout(id)
  }, [cooldown])

  async function send(e?: React.FormEvent) {
    e?.preventDefault()
    setError(null)
    const normalized = normalizeUzPhone(phoneInput)
    if (!normalized) return setError(t('auth.err.phone'))
    if (step === 'phone' && !agreed) return setError(t('auth.acceptTerms'))
    if (cooldown > 0) return
    setBusy(true)
    const { error: err, retryAfter } = await sendPhoneCode(normalized)
    setBusy(false)
    setCooldown(retryAfter)
    if (err) return setError(err)
    setE164(normalized)
    setStep('code')
    setCode('')
  }

  const sendLocked = busy || cooldown > 0

  async function verify(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!/^\d{6}$/.test(code)) return setError(t('auth.err.code'))
    setBusy(true)
    const { error: err } = await verifyPhoneCode(e164, code)
    setBusy(false)
    if (err) setError(err)
    // On success the auth state changes and the app takes over.
  }

  return (
    <Shell>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 28 }}>
        <ThemeSwitcher compact />
        <LanguageSwitcher compact />
      </div>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <h1 className="gradient-text" style={{ margin: '0 0 6px', fontSize: 32, fontWeight: 900 }}><Wordmark /></h1>
        <p style={{ margin: 0, fontSize: 14, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))' }}>{t('auth.phoneTitle')}</p>
      </div>

      {step === 'phone' ? (
        <form onSubmit={send} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="glass" style={fieldStyle}>
            <span style={{ fontSize: 16, fontWeight: 700, color: 'rgba(var(--fg-rgb),calc(0.7 * var(--tb)))' }}>+998</span>
            <input
              value={phoneInput}
              onChange={e => setPhoneInput(e.target.value)}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="90 123 45 67"
              maxLength={18}
              aria-label={t('auth.phone')}
              style={inputStyle}
            />
          </div>
          <Checkbox checked={agreed} onChange={setAgreed}>
            {t('auth.agree1')}{' '}
            <button type="button" onClick={() => openLegal('terms')} style={{ ...linkBtn, fontSize: 12.5 }}>{t('legal.terms')}</button>
            {' '}{t('auth.and')}{' '}
            <button type="button" onClick={() => openLegal('privacy')} style={{ ...linkBtn, fontSize: 12.5 }}>{t('legal.privacy')}</button>.
          </Checkbox>
          <ErrorLine message={error} />
          <button type="submit" disabled={sendLocked} className={sendLocked ? '' : 'tiffany-glow'} style={{ ...primaryBtn, opacity: sendLocked ? 0.6 : 1, cursor: busy ? 'wait' : cooldown > 0 ? 'not-allowed' : 'pointer' }}>
            {busy ? t('auth.sendingCode') : cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.sendCode')}
          </button>
          <div style={{ textAlign: 'center', marginTop: 4 }}>
            <button type="button" onClick={onBack} style={linkBtn}>{t('auth.useEmail')}</button>
          </div>
        </form>
      ) : (
        <form onSubmit={verify} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'rgba(var(--fg-rgb),calc(0.6 * var(--tb)))', textAlign: 'center' }}>
            {t('auth.codeSentTo')} <strong style={{ color: 'var(--ink)' }}>{formatUzPhone(e164)}</strong>
          </p>
          <div className="glass" style={{ ...fieldStyle, justifyContent: 'center' }}>
            <input
              autoFocus
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="······"
              maxLength={6}
              aria-label={t('auth.code')}
              style={{ ...inputStyle, flex: 'none', width: '100%', textAlign: 'center', fontSize: 26, fontWeight: 800, letterSpacing: '0.4em' }}
            />
          </div>
          <ErrorLine message={error} />
          <button type="submit" disabled={busy || code.length !== 6} className={busy ? '' : 'tiffany-glow'} style={{ ...primaryBtn, opacity: busy || code.length !== 6 ? 0.6 : 1, cursor: busy ? 'wait' : 'pointer' }}>
            {busy ? t('auth.verifying') : t('auth.verify')}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <button type="button" onClick={() => { setStep('phone'); setError(null) }} style={linkBtn}>{t('auth.changeNumber')}</button>
            <button type="button" disabled={cooldown > 0 || busy} onClick={() => send()} style={{ ...linkBtn, opacity: cooldown > 0 ? 0.5 : 1 }}>
              {cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.resendCode')}
            </button>
          </div>
        </form>
      )}
    </Shell>
  )
}

export default function AuthScreen() {
  const { t } = useI18n()
  const { signIn, signUp, resendConfirmation, resetPassword, configured, user, recovering, linkNotice, clearLinkNotice } = useAuth()
  const [view, setView] = useState<View>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = useState('')
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [resendError, setResendError] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null)

  if (user && recovering) return <NewPasswordForm />
  if (legalDoc) return <LegalScreen doc={legalDoc} onBack={() => setLegalDoc(null)} />

  useEffect(() => {
    if (cooldown <= 0) return
    const id = window.setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => window.clearTimeout(id)
  }, [cooldown])

  function switchView(next: View) {
    setView(next)
    setError(null)
    setResendState('idle')
    setResendError(null)
    // The e-mail was just sent: asking Supabase to send another one straight away only hits its rate limit.
    if (next === 'confirm') setCooldown(60)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const cleanEmail = email.trim()
    const cleanName = fullName.trim()

    if (view === 'forgot') {
      if (!cleanEmail) return setError(t('auth.enterEmail'))
      setBusy(true)
      const { error: err } = await resetPassword(cleanEmail)
      setBusy(false)
      if (err) return setError(err)
      setPendingEmail(cleanEmail)
      return switchView('reset-sent')
    }

    if (!cleanEmail || !password || (view === 'signup' && !cleanName)) {
      return setError(t('auth.fillAll'))
    }
    if (view === 'signup') {
      const problem = validatePassword(password)
      if (problem) return setError(problem)
      if (cleanName.length > 100) return setError(t('auth.nameLong'))
      if (!agreed) return setError(t('auth.acceptTerms'))
    }

    setBusy(true)
    const result = view === 'signin' ? await signIn(cleanEmail, password) : await signUp(cleanEmail, password, cleanName)
    setBusy(false)

    if (result.error) {
      if (/email.*not.*confirmed/i.test(result.error)) {
        setPendingEmail(cleanEmail)
        return switchView('confirm')
      }
      return setError(result.error)
    }
    if (view === 'signup') {
      setPendingEmail(cleanEmail)
      switchView('confirm')
    }
  }

  async function handleResend() {
    if (cooldown > 0) return
    setResendState('sending')
    setResendError(null)
    const { error: err } = await resendConfirmation(pendingEmail)
    if (err) {
      setResendState('idle')
      setResendError(err)
      return
    }
    setResendState('sent')
    setCooldown(60)
  }

  if (view === 'phone') return <PhoneLogin onBack={() => switchView('signin')} openLegal={setLegalDoc} />

  if (view === 'confirm' || view === 'reset-sent') {
    const isReset = view === 'reset-sent'
    return (
      <Shell center>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(10,186,181,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
          <Mail size={26} color="var(--accent-text)" strokeWidth={1.8} />
        </div>
        <h1 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 800 }}>{t('auth.checkEmail')}</h1>
        <p style={{ margin: '0 0 24px', fontSize: 14, color: 'rgba(var(--fg-rgb),calc(0.55 * var(--tb)))', lineHeight: 1.6, maxWidth: 320 }}>
          {isReset
            ? <>{t('auth.resetSent')} <strong style={{ color: 'var(--ink)' }}>{pendingEmail}</strong></>
            : <>{t('auth.confirmSent')} <strong style={{ color: 'var(--ink)' }}>{pendingEmail}</strong>. {t('auth.confirmThen')}</>}
        </p>

        {!isReset && (
          <>
            {resendState === 'sent' && (
              <p className="fade-in" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--ok)', margin: '0 0 8px' }}>
                <CheckCircle2 size={15} strokeWidth={2} /> {t('auth.resent')}
              </p>
            )}
            {resendError && <p role="alert" style={{ margin: '0 0 8px', fontSize: 12.5, color: '#ff4d6d', maxWidth: 320 }}>{resendError}</p>}
            <button
              onClick={handleResend}
              disabled={resendState === 'sending' || cooldown > 0}
              style={{ ...linkBtn, marginBottom: 8, opacity: cooldown > 0 ? 0.5 : 1, cursor: resendState === 'sending' ? 'wait' : cooldown > 0 ? 'not-allowed' : 'pointer' }}
            >
              {resendState === 'sending' ? t('auth.sending') : cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.resend')}
            </button>
            <p style={{ margin: '0 0 20px', fontSize: 12, color: 'rgba(var(--fg-rgb),calc(0.45 * var(--tb)))', maxWidth: 300, lineHeight: 1.5 }}>{t('auth.checkSpam')}</p>
          </>
        )}

        <button
          onClick={() => switchView('signin')}
          className="tiffany-glow"
          style={{ padding: '14px 28px', borderRadius: 16, border: 'none', background: '#0ABAB5', color: '#080808', fontSize: 14, fontWeight: 800 }}
        >
          {t('auth.backToSignIn')}
        </button>
      </Shell>
    )
  }

  const title = view === 'signin' ? t('auth.signIn') : view === 'signup' ? t('auth.createAccount') : t('auth.sendReset')

  return (
    <Shell>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 28 }}>
        <ThemeSwitcher compact />
        <LanguageSwitcher compact />
      </div>
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <h1 className="gradient-text" style={{ margin: '0 0 6px', fontSize: 32, fontWeight: 900 }}><Wordmark /></h1>
        <p style={{ margin: 0, fontSize: 14, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))' }}>
          {view === 'forgot' ? t('auth.resetTitle') : t('auth.tagline')}
        </p>
      </div>

      {linkNotice && (
        <div role="alert" className="fade-in" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 16, padding: '12px 14px', borderRadius: 14, background: 'rgba(245,166,35,0.12)', border: '1px solid rgba(245,166,35,0.35)', fontSize: 12.5, lineHeight: 1.5 }}>
          <AlertCircle size={16} color="#F5A623" strokeWidth={2} style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={{ flex: 1 }}>{linkNotice} {t('auth.linkHelp')}</span>
          <button type="button" onClick={clearLinkNotice} aria-label={t('common.close')} style={{ background: 'none', border: 'none', color: 'inherit', padding: 0, fontSize: 16, lineHeight: 1 }}>×</button>
        </div>
      )}

      {!configured && (
        <div style={{ background: 'rgba(245,166,35,0.1)', border: '1px solid rgba(245,166,35,0.3)', borderRadius: 14, padding: 14, marginBottom: 20, fontSize: 12.5, color: '#F5A623', lineHeight: 1.5 }}>
          {t('auth.notConfigured')}
        </div>
      )}

      {view !== 'forgot' && (
        <Segmented<'signin' | 'signup'>
          value={view === 'signup' ? 'signup' : 'signin'}
          onChange={switchView}
          style={{ marginBottom: 20 }}
          options={[
            { value: 'signin', label: t('auth.signInTab') },
            { value: 'signup', label: t('auth.signUpTab') },
          ]}
        />
      )}

      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {view === 'signup' && (
          <div className="glass fade-in" style={fieldStyle}>
            <User size={16} color="rgba(var(--fg-rgb),calc(0.5 * var(--tb)))" strokeWidth={1.8} />
            <input value={fullName} onChange={e => setFullName(e.target.value)} placeholder={t('auth.fullName')} autoComplete="name" maxLength={100} style={inputStyle} />
          </div>
        )}
        <div className="glass" style={fieldStyle}>
          <Mail size={16} color="rgba(var(--fg-rgb),calc(0.5 * var(--tb)))" strokeWidth={1.8} />
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder={t('auth.email')} type="email" autoComplete="email" inputMode="email" maxLength={254} style={inputStyle} />
        </div>
        {view !== 'forgot' && (
          <PasswordField
            value={password}
            onChange={setPassword}
            placeholder={t('auth.password')}
            autoComplete={view === 'signin' ? 'current-password' : 'new-password'}
          />
        )}

        {view === 'signup' && (
          <>
            <p style={{ margin: 0, fontSize: 11.5, color: 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))' }}>{t('auth.pw.hint')}</p>
            <Checkbox checked={agreed} onChange={setAgreed}>
              {t('auth.agree1')}{' '}
              <button type="button" onClick={() => setLegalDoc('terms')} style={{ ...linkBtn, fontSize: 12.5 }}>{t('legal.terms')}</button>
              {' '}{t('auth.and')}{' '}
              <button type="button" onClick={() => setLegalDoc('privacy')} style={{ ...linkBtn, fontSize: 12.5 }}>{t('legal.privacy')}</button>.
            </Checkbox>
          </>
        )}

        <ErrorLine message={error} />

        <button
          type="submit"
          disabled={busy || !configured}
          className={busy ? '' : 'tiffany-glow'}
          style={{ ...primaryBtn, opacity: busy ? 0.7 : 1, cursor: busy ? 'wait' : 'pointer' }}
        >
          {busy ? 'Please wait…' : title}
          {!busy && <ArrowUp size={16} strokeWidth={2.4} style={{ transform: 'rotate(90deg)' }} />}
        </button>

        <div style={{ textAlign: 'center', marginTop: 4 }}>
          {view === 'signin' && <button type="button" onClick={() => switchView('forgot')} style={linkBtn}>{t('auth.forgot')}</button>}
          {view === 'forgot' && <button type="button" onClick={() => switchView('signin')} style={linkBtn}>{t('auth.backToSignIn')}</button>}
        </div>
      </form>

      {/* One SMS code both signs in and creates the account, so it is offered on both tabs. */}
      {view !== 'forgot' && PHONE_AUTH_ENABLED && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0 14px', fontSize: 12.5, color: 'rgba(var(--fg-rgb),calc(0.5 * var(--tb)))' }}>
            <span style={{ flex: 1, height: 1, background: 'rgba(var(--fg-rgb),0.12)' }} />
            {t('auth.or')}
            <span style={{ flex: 1, height: 1, background: 'rgba(var(--fg-rgb),0.12)' }} />
          </div>
          <button type="button" onClick={() => switchView('phone')} className="glass" style={{ ...primaryBtn, marginTop: 0, background: 'var(--glass-bg)', border: '1px solid rgba(10,186,181,0.45)', color: 'var(--ink)' }}>
            <Phone size={17} color="var(--accent-text)" strokeWidth={2} /> {t('auth.usePhone')}
          </button>
        </>
      )}

      {view !== 'signup' && (
        <p style={{ margin: '24px 0 0', textAlign: 'center', fontSize: 11.5, color: 'rgba(var(--fg-rgb),calc(0.3 * var(--tb)))' }}>
          <button type="button" onClick={() => setLegalDoc('terms')} style={{ ...linkBtn, color: 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))', fontSize: 11.5, fontWeight: 500 }}>{t('legal.termsShort')}</button>
          {' · '}
          <button type="button" onClick={() => setLegalDoc('privacy')} style={{ ...linkBtn, color: 'rgba(var(--fg-rgb),calc(0.4 * var(--tb)))', fontSize: 11.5, fontWeight: 500 }}>{t('legal.privacyShort')}</button>
        </p>
      )}
    </Shell>
  )
}
