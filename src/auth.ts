import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";

const credentialsSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(200),
});

// Időzítéses támadás ellen: nem létező fióknál is lefut egy bcrypt összehasonlítás.
const DUMMY_HASH = "$2b$12$Wxz8QcTBEqzH/WGgsR3BvOnX4Avu0xIrj512E9ZbhdMs5DbV40UNG";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/admin/belepes" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const [user] = await db()<{ id: string; email: string; name: string; password_hash: string }[]>`
          select id, email, name, password_hash from admin_users where email = ${email}`;
        const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
        if (!user || !ok) return null;
        return { id: user.id, email: user.email, name: user.name || user.email };
      },
    }),
  ],
});
