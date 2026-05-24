import { io } from 'socket.io-client'

const WS_URL = import.meta.env.VITE_WS_URL || ''

export const socket = io(WS_URL, {
  autoConnect: false,
  withCredentials: true,
  transports: ['websocket', 'polling'],
  auth: () => {
    const token = localStorage.getItem('renderly_token')
    return token ? { token } : {}
  },
})

/**
 * Connect (if not connected) and join a test's real-time room.
 * @param {string} testId
 */
export function joinTestRoom(testId) {
  if (!socket.connected) {
    socket.connect()
  }
  socket.emit('join:test', testId)
}

/**
 * Leave a test's real-time room.
 * @param {string} testId
 */
export function leaveTestRoom(testId) {
  socket.emit('leave:test', { testId })
}
