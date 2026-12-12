import { describe, expect, it } from 'vitest'

import { apiClient, addUser, fetchUsers } from '../services/employeeService.js'

/**
 * Service-layer tests drive the real axios instance through a mock adapter,
 * so the response interceptor (error normalization — §8 bonus) is covered.
 */
function withAdapter(handler) {
  const previous = apiClient.defaults.adapter
  apiClient.defaults.adapter = handler
  return () => {
    apiClient.defaults.adapter = previous
  }
}

describe('employeeService.fetchUsers', () => {
  it('requests /users with limit=0 and returns the users array (D8)', async () => {
    let capturedUrl
    let capturedParams
    const restore = withAdapter(async (config) => {
      capturedUrl = config.url
      capturedParams = config.params
      return {
        data: { users: [{ id: 1 }, { id: 2 }], total: 2, skip: 0, limit: 0 },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    })

    const users = await fetchUsers()
    restore()

    expect(capturedUrl).toBe('/users')
    expect(capturedParams).toEqual({ limit: 0 })
    expect(users).toEqual([{ id: 1 }, { id: 2 }])
  })

  it('passes the AbortSignal through to axios', async () => {
    const controller = new AbortController()
    let capturedSignal
    const restore = withAdapter(async (config) => {
      capturedSignal = config.signal
      return { data: { users: [] }, status: 200, statusText: 'OK', headers: {}, config }
    })

    await fetchUsers({ signal: controller.signal })
    restore()

    expect(capturedSignal).toBe(controller.signal)
  })

  it('returns [] when the payload has no users key', async () => {
    const restore = withAdapter(async (config) => ({
      data: {},
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))
    expect(await fetchUsers()).toEqual([])
    restore()
  })
})

describe('employeeService — error normalization interceptor (§8)', () => {
  it('normalizes HTTP errors to { message, status }', async () => {
    const restore = withAdapter(async () => {
      const error = new Error('Request failed with status code 500')
      error.isAxiosError = true
      error.response = { status: 500, data: { message: 'Server exploded' } }
      throw error
    })

    const rejection = await fetchUsers().catch((e) => e)
    restore()

    expect(rejection).toMatchObject({ message: 'Server exploded', status: 500 })
  })

  it('falls back to a generic message when the server gives none', async () => {
    const restore = withAdapter(async () => {
      const error = new Error('Network Error')
      error.isAxiosError = true
      throw error
    })

    const rejection = await fetchUsers().catch((e) => e)
    restore()

    expect(rejection.status).toBeNull()
    expect(rejection.message).toContain('Network Error')
  })

  it('lets cancellations pass through untouched (not an API failure)', async () => {
    const restore = withAdapter(async () => {
      const cancel = new Error('canceled')
      cancel.code = 'ERR_CANCELED'
      throw cancel
    })

    const rejection = await fetchUsers().catch((e) => e)
    restore()

    expect(rejection.code).toBe('ERR_CANCELED')
  })
})

describe('employeeService.addUser', () => {
  it('POSTs the payload to /users/add and returns the created record', async () => {
    let capturedUrl
    let capturedBody
    const restore = withAdapter(async (config) => {
      capturedUrl = config.url
      capturedBody = JSON.parse(config.data)
      return {
        data: { id: 209, ...capturedBody },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      }
    })

    const payload = {
      firstName: 'John',
      lastName: 'Doe',
      age: 30,
      gender: 'male',
      email: 'john.doe@example.com',
      phone: '1234567890',
      company: { department: 'Engineering' },
    }
    const created = await addUser(payload)
    restore()

    expect(capturedUrl).toBe('/users/add')
    expect(capturedBody).toEqual(payload)
    expect(created.id).toBe(209)
    expect(created.firstName).toBe('John')
  })
})

describe('employeeService — axios instance', () => {
  it('targets the dummyjson base URL', () => {
    expect(apiClient.defaults.baseURL).toBe('https://dummyjson.com')
  })

  it('exports are functions', () => {
    expect(typeof fetchUsers).toBe('function')
    expect(typeof addUser).toBe('function')
  })
})