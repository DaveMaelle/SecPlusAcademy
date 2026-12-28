'use client'
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [title, text] = error.digest === 'DB_UNAVAILABLE' ? ['Your study data cannot be reached', 'The database did not answer. Nothing you saved earlier is lost. A free Supabase project pauses after a week without use: open the Supabase dashboard and choose Restore, then try again.']
    : error.digest === 'NOT_CONFIGURED' ? ['The database is not connected yet', 'Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for this deployment, then redeploy. See DEPLOYMENT.md.'] : ['This page could not be shown', `Something failed while the page was being prepared.${error.digest ? ` Reference: ${error.digest}` : ''}`]
  return <div className="panel mx-auto my-10 max-w-xl space-y-4" role="alert"><h1 className="!text-2xl">{title}</h1><p>{text}</p><button className="btn btn-main" onClick={retry}>Try again</button></div>
}
