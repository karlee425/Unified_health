# First sign-in and first workout

A short checklist for running the app on your own computer for the first time.

## One-time setup

1. Install Node.js 20 or newer (the LTS installer from nodejs.org is fine). Check with `node -v`.
2. In this folder, copy `.env.local.example` to `.env.local`.
3. In Supabase, open Project Settings > API. Paste the project URL and the anon (publishable) key into `.env.local`. Never commit this file.
4. In Supabase, open Authentication > URL Configuration and add `http://localhost:3000/auth/callback` to the redirect URLs.
5. Optional, for testing only: turn off "Confirm email" under Authentication > Providers > Email so you can sign in without the confirmation link.

## Start it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## First sign-in

1. Go to `/login`, press **Create an account** under "New here?", and use your email and a password.
2. Click the link in the confirmation email (skip this if you turned confirmation off).
3. Work through the four onboarding steps (the basics, your body, your focus, your equipment) and press **Finish setup**.

## First workout

1. Fitness > Programs > Build your first program. Add a day for each weekday you train, then add exercises with sets and a rep range.
2. Your first program becomes your current program on its own. For any later program, press **Make this my current program**.
3. Fitness now shows today's workout. Press **Start workout**, then log each set (weight, reps, reps in reserve) and tap the check.
4. Tap **Swap** on an exercise, before you log its first set, if a machine is taken.
5. Press **Finish workout** when you're done. Next time, the app suggests the weight or reps for each exercise.
6. Fitness > Runs to log a run. Pace is worked out for you.

## If something goes wrong

- Sign-in link says it expired: first just try signing in. Some mail providers (Gmail included) open links to scan them, which uses up the one-time link but still confirms the email. If sign-in says the email isn't confirmed, request a new link from `/login`; the redirect URL in step 4 above must match exactly.
- Sets show a cloud icon: they're saved on the phone and retry when the connection comes back.
