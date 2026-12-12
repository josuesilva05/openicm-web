import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { mapFirebaseAuthError, useAuth } from '@/features/auth'

export const Route = createFileRoute('/auth/sign-in')({
  component: SignInPage,
})

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateEmail(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Você deve informar o email'
  if (!EMAIL_PATTERN.test(trimmed)) return 'Você deve informar um email válido'
  return null
}

function validatePassword(value: string): string | null {
  if (!value) return 'Você deve informar a senha'
  return null
}

function SignInPage() {
  const navigate = useNavigate()
  const { user, isLoading: isAuthLoading, isConfigured, signIn } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const emailError = validateEmail(email)
  const passwordError = validatePassword(password)
  const isFormInvalid = Boolean(emailError || passwordError)

  useEffect(() => {
    if (!isAuthLoading && user) {
      navigate({ to: '/', replace: true })
    }
  }, [isAuthLoading, user, navigate])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTouched({ email: true, password: true })
    setErrorMessage(null)

    if (isFormInvalid) return

    setIsSubmitting(true)
    try {
      await signIn(email.trim(), password, rememberMe)
      navigate({ to: '/', replace: true })
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-auto bg-background text-foreground">
      {/* Left column: Sign in form */}
      <div className="flex flex-auto items-center justify-center p-4 sm:p-12">
        <div className="flex w-full max-w-80 flex-col sm:min-w-80">
          {/* Logo (light mode) */}
          <img
            className="mx-auto w-auto dark:hidden"
            src="/images/rota/logoRota_black.png"
            alt="Nova Rota logo"
          />
          {/* Logo (dark mode) */}
          <img
            className="mx-auto hidden w-auto dark:block"
            src="/images/rota/logoRota_white.png"
            alt="Nova Rota logo"
          />

          {/* Title */}
          <div className="mt-12 flex flex-col gap-0.5">
            <h1 className="text-4xl leading-tight font-extrabold tracking-tight">
              Fazer login
            </h1>
            <p className="font-medium text-muted-foreground">
              Faça login para acessar o sistema
            </p>
          </div>

          {!isConfigured && (
            <Alert variant="destructive" className="mt-6">
              <AlertCircle />
              <AlertDescription>
                Firebase não configurado. Defina as variáveis{' '}
                <code>VITE_FIREBASE_*</code> no arquivo <code>.env.local</code>.
              </AlertDescription>
            </Alert>
          )}

          {/* Sign in form */}
          <form
            className="mt-8 flex flex-col gap-6"
            onSubmit={handleSubmit}
            noValidate
          >
            <FieldGroup className="gap-4">
              {/* Email field */}
              <Field data-invalid={touched.email && Boolean(emailError)}>
                <FieldLabel htmlFor="email">Seu Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nome@novarota.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                  aria-invalid={touched.email && Boolean(emailError)}
                  disabled={isSubmitting}
                  className="h-10"
                />
                {touched.email && emailError && (
                  <FieldError>{emailError}</FieldError>
                )}
              </Field>

              {/* Password field */}
              <Field data-invalid={touched.password && Boolean(passwordError)}>
                <FieldLabel htmlFor="password">Senha</FieldLabel>
                <InputGroup className="h-10">
                  <InputGroupInput
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() =>
                      setTouched((prev) => ({ ...prev, password: true }))
                    }
                    aria-invalid={touched.password && Boolean(passwordError)}
                    disabled={isSubmitting}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-sm"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Ocultar senha' : 'Mostrar senha'
                      }
                      disabled={isSubmitting}
                    >
                      {showPassword ? <EyeOff /> : <Eye />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                {touched.password && passwordError && (
                  <FieldError>{passwordError}</FieldError>
                )}
              </Field>
            </FieldGroup>

            {/* Actions */}
            <div className="flex w-full items-center justify-between gap-2">
              <label
                htmlFor="remember-me"
                className="flex cursor-pointer items-center gap-2 text-sm font-medium select-none"
              >
                <Checkbox
                  id="remember-me"
                  checked={rememberMe}
                  onCheckedChange={(checked) =>
                    setRememberMe(checked === true)
                  }
                  disabled={isSubmitting}
                />
                Lembrar senha
              </label>

              <span className="text-sm font-medium text-muted-foreground">
                Esqueceu a senha?
              </span>
            </div>

            {/* Error message */}
            {errorMessage && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            {/* Submit button */}
            <Button
              type="submit"
              size="lg"
              className="h-10 w-full"
              disabled={isFormInvalid || isSubmitting || !isConfigured}
            >
              {isSubmitting && <Spinner data-icon="inline-start" />}
              {isSubmitting ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>
        </div>
      </div>

      {/* Right column: Decorative dark panel */}
      <div className="relative hidden flex-auto items-center justify-center overflow-hidden border-l bg-neutral-950 p-8 sm:px-12 md:flex">
        {/* Rings background */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          viewBox="0 0 960 540"
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMax slice"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g
            className="text-neutral-700/25"
            fill="none"
            stroke="currentColor"
            strokeWidth="100"
          >
            <circle r="234" cx="196" cy="23" />
            <circle r="234" cx="790" cy="491" />
          </g>
        </svg>

        {/* Dots pattern */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 text-neutral-700"
          viewBox="0 0 220 192"
          width="220"
          height="192"
          fill="none"
        >
          <defs>
            <pattern
              id="rdt-login-dots"
              x="0"
              y="0"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <rect x="0" y="0" width="4" height="4" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="220" height="192" fill="url(#rdt-login-dots)" />
        </svg>

        {/* Content */}
        <div className="relative z-10 flex w-full max-w-2xl flex-col gap-6">
          <h2 className="text-5xl font-bold text-white">
            Bem vindo ao projeto RDT
          </h2>
          <p className="text-xl font-medium text-neutral-400">
            Aqui podemos colocar uma descrição do projeto, ou um slogan, ou algo
            do tipo para deixar a página de login mais interessante.
          </p>
        </div>
      </div>
    </div>
  )
}
