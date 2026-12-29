import { server } from '@/server'

const handle = (request: Request) => server().handler(request)

export { handle as GET, handle as POST }
