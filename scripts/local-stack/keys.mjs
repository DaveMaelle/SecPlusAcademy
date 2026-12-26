import { createHmac } from 'node:crypto'
const secret = 'local-test-secret-not-for-production-0123456789'
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt = (role) => { const h = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ role, iss: 'local-stack', iat: 1767225600, exp: 2082758400 })}`; return `${h}.${createHmac('sha256', secret).update(h).digest('base64url')}` }
console.log(`export JWT_SECRET=${secret} ANON_KEY=${jwt('anon')} SERVICE_KEY=${jwt('service_role')}`)
