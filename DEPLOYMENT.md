# Deployment

Supabase holds the data and Vercel runs the app. Both free plans are enough for one learner.

## 1. Database

Apply the files in `supabase/migrations`, in order: with the Supabase connector in Claude, by pasting them into the SQL editor, or with `npx supabase link` and `npx supabase db push`.

## 2. App

1. In Vercel, import the GitHub repository. It is recognized as Next.js, and needs no build settings.
2. Add two environment variables: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. **Do not add the secret or service-role key.** The app does not use it.
3. Deploy. From then on, every push to `main` deploys by itself.

## 3. First use

1. In Supabase, open **Authentication > URL Configuration**. Set the Site URL to your app's address, and add `https://YOUR-APP/auth/callback` to the redirect URLs. Without this, links in emails go to the wrong place.
2. Open the app **soon after deploying**. The first person to register becomes the owner, and registration then closes for everybody.
3. Confirm your email address if Supabase asks, then sign in. The first visit publishes the content, which takes a few seconds.

To let one more person in, run this in the SQL editor: `insert into private.allowed_emails values ('name@example.com');`

## Updates

Push to `main`. Your progress is not touched. New content is published the next time the owner opens the app. Apply new migrations before pushing code that needs them. The app works without `20261227160000_editor_and_tutor.sql`, but the content editor and the AI tutor stay closed until it is applied.

## Backups

- **Yourself:** Settings > Download backup (JSON). Do it monthly, and before a reset. Restoring adds missing records and never overwrites.
- **Whole database:** `npx supabase db dump --data-only -f backup.sql`. Automatic daily backups are part of Supabase's paid plans.

## When something is wrong

| You see | Do |
|---|---|
| "Your study data cannot be reached" | A free project pauses after about a week without use. Open the Supabase dashboard and choose Restore |
| "The database is not connected yet" | The two environment variables are missing. Add them and redeploy |
| "The lessons on screen are newer than the copy in the database" | Reload. If it stays, check that all migrations were applied |
| No confirmation email | Look in spam. Supabase's built-in mail sends only a few messages an hour |
