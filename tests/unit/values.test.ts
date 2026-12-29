import { expect, test } from 'bun:test'
import { readConfig } from '@/config'
import { normalizePhone } from '@/menara-sync'
import { maskEmail } from '@/pegawai'

test('settings: names what is missing, never a value', () => {
  const good = {
    MENARA_BASE_URL: 'http://localhost', MENARA_API_KEY: 'x', NEW_REMINDER_BASE_URL: 'http://localhost', NEW_REMINDER_API_KEY: 'x',
    DATABASE_URL: 'x', PUBLIC_URL: 'https://accounts.example.com/', AUTH_SECRET: 's'.repeat(32), GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x',
  }
  expect(readConfig(good).PUBLIC_URL).toBe('https://accounts.example.com')
  expect(() => readConfig({ ...good, AUTH_SECRET: 'pendek', MENARA_API_KEY: undefined })).toThrow(
    /^Missing or invalid settings: AUTH_SECRET, MENARA_API_KEY$/,
  )
  expect(() => readConfig({ ...good, PUBLIC_URL: 'https://example.com/masuk' })).toThrow('PUBLIC_URL')
})

test('an email is shown partly', () => {
  expect(['budi@gmail.com', 'b@x.id', 'ab@x.id'].map(maskEmail)).toEqual(['bu***@gmail.com', '***@x.id', 'a***@x.id'])
})

test('a phone number has one form', () => {
  expect(['+62 811-0000-0001', '081100000001', '6281100000001'].map(normalizePhone)).toEqual(Array(3).fill('6281100000001'))
})
