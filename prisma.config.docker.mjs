// The image has no dotenv or prisma/config next to it; DATABASE_URL comes from the environment.
const config = {
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL },
}

export default config
