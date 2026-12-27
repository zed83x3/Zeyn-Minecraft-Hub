# Zeyn Minecraft Download Hub

Needs a computer with the current Node.js LTS and a free Cloudflare account.

## Deploy
1. In this folder: `npm install wrangler` then `npx wrangler login`
2. `npx wrangler d1 create zeyn-hub` and copy the database_id into wrangler.toml
3. `npx wrangler d1 execute zeyn-hub --remote --file=schema.sql`
4. Make two random values: `node -e "const c=require('crypto'),a='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';console.log('TOTP:',[...c.randomBytes(32)].map(b=>a[b%32]).join(''));console.log('SESSION:',c.randomBytes(32).toString('hex'))"`
5. Add the TOTP value to Google Authenticator (Add > Enter a setup key, time based).
6. `npx wrangler deploy`
7. Run each and paste the value when asked:
   - `npx wrangler secret put ADMIN_PASSWORD` (long and unique)
   - `npx wrangler secret put TOTP_SECRET`
   - `npx wrangler secret put SESSION_SECRET`

Your site is the address printed by deploy. Admin panel: that address + /admin

## Good to know
- To change the password, run the secret command again.
- Follows are not verified. The follow gate is an honour system and can be bypassed.
- Back up: `npx wrangler d1 export zeyn-hub --remote --output=backup.sql`
