import { supabase } from './supabaseClient'
import { t } from '../i18n'

/** A task a client describes; matching specialists respond to it. */
export interface Job {
  id: string
  categoryKey: string
  city: string
  description: string
  /** UZS; null = negotiable. */
  budget: number | null
  neededOn: string | null
  createdAt: string
  open: boolean
}

export interface JobResponse {
  id: string
  jobId: string
  specialistId: string
  message: string
  price: number | null
}

/** A job in a specialist's feed. */
export interface FeedJob extends Job {
  clientName: string
  responses: number
  /** The viewer's listings that fit this job, best match first. */
  listingIds: string[]
  myResponse: { message: string; price: number | null } | null
}

export interface NewJob {
  categoryKey: string
  city: string
  description: string
  budget: number | null
  neededOn: string | null
}

const COLUMNS = 'id, category_key, city, description, budget, needed_on, status, created_at, expires_at'

function mapJob(r: Record<string, any>): Job {
  return {
    id: r.id, categoryKey: r.category_key, city: r.city, description: r.description, budget: r.budget, neededOn: r.needed_on,
    createdAt: r.created_at, open: r.status === 'open' && new Date(r.expires_at).getTime() > Date.now(),
  }
}

export async function fetchMyJobs(userId: string): Promise<{ jobs: Job[]; responses: JobResponse[] }> {
  const { data, error } = await supabase.from('jobs')
    .select(`${COLUMNS}, job_responses(id, job_id, specialist_id, message, price, created_at)`)
    .eq('user_id', userId).order('created_at', { ascending: false }).limit(50)
  if (error) throw error
  const rows = (data ?? []) as Record<string, any>[]
  return {
    jobs: rows.map(mapJob),
    responses: rows.flatMap(r => (r.job_responses ?? []) as Record<string, any>[])
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map(r => ({ id: r.id, jobId: r.job_id, specialistId: r.specialist_id, message: r.message, price: r.price })),
  }
}

export async function fetchJobFeed(): Promise<FeedJob[]> {
  const { data, error } = await supabase.rpc('jobs_for_me')
  if (error) throw error
  return ((data ?? []) as Record<string, any>[]).map(r => ({
    id: r.id, categoryKey: r.category_key, city: r.city, description: r.description, budget: r.budget, neededOn: r.needed_on,
    createdAt: r.created_at, open: true, clientName: r.client_name, responses: r.responses, listingIds: r.listing_ids,
    myResponse: r.my_message ? { message: r.my_message, price: r.my_price } : null,
  }))
}

/** Every job, for the Whale team. */
export async function fetchAllJobs(): Promise<(Job & { responses: number })[]> {
  const { data, error } = await supabase.from('jobs').select(`${COLUMNS}, job_responses(id)`).order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  return ((data ?? []) as Record<string, any>[]).map(r => ({ ...mapJob(r), responses: (r.job_responses ?? []).length }))
}

/** Returns how many specialists were notified. */
export async function createJob(job: NewJob): Promise<number> {
  const { data, error } = await supabase.rpc('create_job', {
    p_category: job.categoryKey, p_city: job.city, p_description: job.description, p_budget: job.budget, p_needed_on: job.neededOn,
  })
  if (error) throw error
  return (data as { notified: number }).notified
}

export async function closeJob(id: string): Promise<void> {
  const { error } = await supabase.rpc('close_job', { p_job: id })
  if (error) throw error
}

export async function respondToJob(jobId: string, specialistId: string, message: string, price: number | null): Promise<void> {
  const { error } = await supabase.rpc('respond_to_job', { p_job: jobId, p_specialist_id: specialistId, p_message: message, p_price: price })
  if (error) throw error
}

/** The database raises short English errors; this is what the person sees. */
export function jobErrorMessage(err: unknown): string {
  const { message = '', code } = (err ?? {}) as { message?: string; code?: string }
  if (code === '28000') return t('err.signInAgain')
  if (message.includes('Account blocked')) return t('blocked.action')
  if (message.includes('Too many jobs')) return t('jobs.errTooMany')
  if (message.includes('Job is closed')) return t('jobs.errClosed')
  if (message.includes('Too many responses')) return t('jobs.errFull')
  if (message.includes('Already responded')) return t('jobs.errAlready')
  if (message.includes('valid date')) return t('err.dateRange')
  return t('jobs.errFailed')
}
