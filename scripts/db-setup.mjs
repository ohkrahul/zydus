// Creates the votes table in the shared Neon database (the Thums Up one). Safe to re-run. Usage: npm run db
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);
await sql`create table if not exists anthem_votes (
  voter_id uuid primary key,                         -- random id kept in the voter's browser
  choice smallint not null check (choice in (1, 2)),
  heard1 int, heard2 int,                            -- seconds of each anthem played before voting
  created_at timestamptz not null default now())`;
console.log('anthem_votes ready:', (await sql`select count(*)::int as n from anthem_votes`)[0].n, 'votes');
