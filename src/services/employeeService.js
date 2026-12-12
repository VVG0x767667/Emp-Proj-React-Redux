/**
 * Employee service — the ONLY place that talks HTTP (spec §10: all API
 * interactions go through the app's service layer, dispatched via Redux).
 *
 * - One shared axios instance with a response interceptor that normalizes
 *   every error to `{ message, status }` (§8 bonus: interceptors).
 * - Cancellations (ERR_CANCELED) pass through untouched — they are not
 *   API failures, they are user/navigation-driven aborts (§8 bonus).
 */

import axios from 'axios'

export const apiClient = axios.create({
  baseURL: 'https://dummyjson.com',
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Request cancellation is not an error to normalize.
    if (error?.code === 'ERR_CANCELED') {
      return Promise.reject(error)
    }
    const message =
      error?.response?.data?.message ||
      error?.message ||
      'Unexpected API error.'
    const status = error?.response?.status ?? null
    return Promise.reject({ message, status })
  },
)

/**
 * Fetch the full employee roster (D8: limit=0 → all records client-side).
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<Array>} users[]
 */
export async function fetchUsers({ signal } = {}) {
  const { data } = await apiClient.get('/users', {
    params: { limit: 0 },
    signal,
  })
  return data?.users ?? []
}

/**
 * Create an employee (spec §5 payload shape — caller builds it).
 * @param {object} payload
 * @returns {Promise<object>} the created record (dummyjson echoes id 209)
 */
export async function addUser(payload) {
  const { data } = await apiClient.post('/users/add', payload)
  return data
}