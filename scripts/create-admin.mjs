// Admin felhasználó létrehozása vagy jelszavának cseréje.
// Használat: npm run admin:create -- juca@example.hu "ErősJelszó123" "Juca"
import bcrypt from "bcryptjs";
import postgres from "postgres";

const [email, password, name = ""] = process.argv.slice(2);
if (!email || !password) {
  console.error('Használat: npm run admin:create -- <email> <jelszó> ["Név"]');
  process.exit(1);
}
if (password.length < 10) {
  console.error("A jelszó legalább 10 karakter legyen.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("Hiányzik a DATABASE_URL (.env.local).");
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1 });
try {
  const hash = await bcrypt.hash(password, 12);
  await sql`
    insert into admin_users (email, name, password_hash)
    values (${email.toLowerCase()}, ${name}, ${hash})
    on conflict (email) do update set password_hash = excluded.password_hash, name = excluded.name`;
  console.log(`✓ Admin mentve: ${email.toLowerCase()}`);
} finally {
  await sql.end();
}
