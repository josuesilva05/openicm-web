import axios, { AxiosError } from 'axios'
import { auth } from '@/lib/firebase'

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) || '/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
})

api.interceptors.request.use(async (config) => {
  const currentUser = auth?.currentUser
  if (currentUser) {
    const token = await currentUser.getIdToken()
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Em 401, força a renovação do ID token e repete a requisição uma única vez.
// Se ainda falhar, encerra a sessão para o guard redirecionar ao login.
api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (error instanceof AxiosError && error.response?.status === 401 && error.config) {
      const config = error.config as typeof error.config & { _retried?: boolean }
      const currentUser = auth?.currentUser

      if (!config._retried && currentUser) {
        config._retried = true
        try {
          const token = await currentUser.getIdToken(true)
          config.headers.Authorization = `Bearer ${token}`
          return api.request(config)
        } catch {
          await auth?.signOut()
        }
      } else if (config._retried) {
        await auth?.signOut()
      }
    }
    return Promise.reject(error)
  }
)

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Ocorreu um erro na requisição.'
): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as { message?: string | string[] } | undefined
    if (Array.isArray(data?.message)) {
      return data.message.join(', ')
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message
    }
    if (error.response?.status) {
      return `${fallback} (${error.response.status})`
    }
    if (error.message) {
      return error.message
    }
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}
