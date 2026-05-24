const BASE_URL = import.meta.env.VITE_API_URL || ''

function getAuthHeaders() {
  const token = localStorage.getItem('renderly_token')
  return token
    ? { Authorization: `Bearer ${token}` }
    : {}
}

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
    ...options,
  })

  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const body = await res.json()
      message = body.message || body.error || message
    } catch (_) {}
    throw new Error(message)
  }

  // 204 No Content
  if (res.status === 204) return null
  return res.json()
}

/** GET /api/tests */
export function getTests() {
  return request('/api/tests')
}

/** GET /api/tests/:testId */
export function getTest(testId) {
  return request(`/api/tests/${testId}`)
}

/** POST /api/tests */
export function createTest(data) {
  return request('/api/tests', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

/** GET /api/auth/me */
export function getUser() {
  return request('/api/auth/me')
}

/** POST /api/auth/login */
export function login({ email, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

/** POST /api/auth/register */
export function register({ email, password }) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}
