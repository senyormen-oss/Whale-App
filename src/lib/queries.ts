import { supabase } from './supabaseClient'
import type { Specialist, Review, Order, Socials } from '../types'
import { t, formatTime } from '../i18n'

export function mapSpecialistRow(row: Record<string, any>): Specialist {
  return {
    id: row.id,
    ownerId: row.owner_id ?? undefined,
    name: row.name,
    category: row.category,
    categoryKey: row.category_key,
    extraCategories: Array.isArray(row.extra_categories) ? row.extra_categories : [],
    city: row.city,
    cities: Array.isArray(row.cities) ? row.cities : [],
    accountType: row.account_type === 'agency' ? 'agency' : 'person',
    createdAt: row.created_at ?? '',
    age: row.age,
    experience: row.experience,
    projects: row.projects,
    reviews: row.reviews,
    rating: Number(row.rating),
    price: row.price,
    verified: row.verified,
    level: row.level,
    bio: row.bio,
    qualification: row.qualification ?? '',
    avatar: row.avatar,
    cover: row.cover,
    portfolio: row.portfolio ?? [],
    tags: row.tags ?? [],
    available: row.available,
    approved: row.approved ?? true,
    moderationStatus: (row.moderation_status ?? (row.approved === false ? 'pending' : 'approved')) as Specialist['moderationStatus'],
    moderationComment: row.moderation_comment ?? '',
    published: row.published ?? true,
    videos: row.videos ?? [],
    certificates: row.certificates ?? [],
    socials: row.socials && typeof row.socials === 'object' ? row.socials : {},
    isNew: row.is_new,
  }
}

export async function fetchSpecialists(): Promise<Specialist[]> {
  const { data, error } = await supabase.from('specialists').select('*').order('rating', { ascending: false })
  if (error) throw error
  return (data ?? []).map(mapSpecialistRow)
}

export async function fetchReviews(specialistId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('specialist_id', specialistId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(row => ({
    id: row.id,
    author: row.author_name,
    avatar: row.author_avatar,
    rating: row.rating,
    date: row.created_at as string, // ISO, formatted in the active language at render time
    text: row.text,
    quality: row.quality,
    timing: row.timing,
    communication: row.communication,
  }))
}

/** Booked slots for a specialist across a date range, grouped by `YYYY-MM-DD`. */
export async function fetchBookedSlotsInRange(
  specialistId: string,
  startDateKey: string,
  endDateKey: string
): Promise<Record<string, string[]>> {
  const { data, error } = await supabase
    .from('booked_slots')
    .select('booking_date, booking_slot')
    .eq('specialist_id', specialistId)
    .gte('booking_date', startDateKey)
    .lte('booking_date', endDateKey)
  if (error) throw error

  const byDate: Record<string, string[]> = {}
  for (const row of data ?? []) {
    const key = row.booking_date as string
    ;(byDate[key] ??= []).push(row.booking_slot)
  }
  return byDate
}

/** All listings owned by this account (one account can have several). */
export async function fetchMyListings(userId: string): Promise<Specialist[]> {
  const { data, error } = await supabase.from('specialists').select('*').eq('owner_id', userId).order('name')
  if (error) throw error
  return (data ?? []).map(mapSpecialistRow)
}

/** Owner shows or hides a listing. Hiding also stops new requests. */
export async function setListingPublished(specialistId: string, published: boolean): Promise<Specialist> {
  const { data, error } = await supabase.from('specialists').update({ published, available: published }).eq('id', specialistId).select().single()
  if (error) throw error
  return mapSpecialistRow(data)
}

export async function submitListingForReview(specialistId: string): Promise<void> {
  const { error } = await supabase.rpc('submit_listing_for_review', { p_specialist_id: specialistId })
  if (error) throw error
}

export async function deleteMyListing(specialistId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_my_listing', { p_specialist_id: specialistId })
  if (error) throw error
}

export interface SpecialistListingInput {
  name: string
  category: string
  categoryKey: string
  extraCategories?: string[]
  city: string
  cities?: string[]
  accountType?: 'person' | 'agency'
  age: number
  price: number
  bio: string
  qualification?: string
  experience?: number
  tags: string[]
  avatar: string
}

export async function createSpecialistListing(userId: string, input: SpecialistListingInput): Promise<Specialist> {
  const { data, error } = await supabase
    .from('specialists')
    .insert({
      owner_id: userId,
      name: input.name,
      category: input.category,
      category_key: input.categoryKey,
      ...(input.extraCategories?.length ? { extra_categories: input.extraCategories } : {}),
      city: input.city,
      ...(input.cities?.length ? { cities: input.cities } : {}),
      ...(input.accountType === 'agency' ? { account_type: 'agency' } : {}),
      age: input.age,
      experience: input.experience ?? 0,
      ...(input.qualification ? { qualification: input.qualification } : {}),
      projects: 0,
      reviews: 0,
      rating: 0,
      price: input.price,
      verified: false,
      level: 'bronze',
      bio: input.bio,
      avatar: input.avatar,
      cover: '',
      portfolio: [],
      tags: input.tags,
      available: true,
      is_new: true,
    })
    .select()
    .single()
  if (error) throw error
  return mapSpecialistRow(data)
}

export async function updateSpecialistListing(specialistId: string, patch: Partial<SpecialistListingInput> & {
  available?: boolean; portfolio?: string[]; cover?: string; videos?: string[]; certificates?: string[]; socials?: Socials
}): Promise<Specialist> {
  const dbPatch: Record<string, any> = {}
  if (patch.name !== undefined) dbPatch.name = patch.name
  if (patch.category !== undefined) dbPatch.category = patch.category
  if (patch.categoryKey !== undefined) dbPatch.category_key = patch.categoryKey
  if (patch.extraCategories !== undefined) dbPatch.extra_categories = patch.extraCategories
  if (patch.city !== undefined) dbPatch.city = patch.city
  if (patch.cities !== undefined) dbPatch.cities = patch.cities
  if (patch.accountType !== undefined) dbPatch.account_type = patch.accountType
  if (patch.age !== undefined) dbPatch.age = patch.age
  if (patch.price !== undefined) dbPatch.price = patch.price
  if (patch.bio !== undefined) dbPatch.bio = patch.bio
  if (patch.qualification !== undefined) dbPatch.qualification = patch.qualification
  if (patch.experience !== undefined) dbPatch.experience = patch.experience
  if (patch.tags !== undefined) dbPatch.tags = patch.tags
  if (patch.avatar !== undefined) dbPatch.avatar = patch.avatar
  if (patch.available !== undefined) dbPatch.available = patch.available
  if (patch.portfolio !== undefined) dbPatch.portfolio = patch.portfolio
  if (patch.cover !== undefined) dbPatch.cover = patch.cover
  if (patch.videos !== undefined) dbPatch.videos = patch.videos
  if (patch.certificates !== undefined) dbPatch.certificates = patch.certificates
  if (patch.socials !== undefined) dbPatch.socials = patch.socials

  const { data, error } = await supabase.from('specialists').update(dbPatch).eq('id', specialistId).select().single()
  if (error) throw error
  return mapSpecialistRow(data)
}

export interface SpecialistOrder extends Order {
  clientName: string
  bookingSlot: string
  rawDate: string
  phone: string
  note: string
  specialistName: string
}

/** Orders booked against a specialist's own listing, with the client's display name resolved. */
export async function fetchSpecialistOrders(specialistIds: string[], names: Record<string, string> = {}): Promise<SpecialistOrder[]> {
  if (specialistIds.length === 0) return []
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .in('specialist_id', specialistIds)
    .order('booking_date', { ascending: true })
  if (error) throw error
  const rows = data ?? []

  const clientIds = Array.from(new Set(rows.map(r => r.user_id)))
  const namesById: Record<string, string> = {}
  if (clientIds.length > 0) {
    const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', clientIds)
    for (const p of profiles ?? []) namesById[p.id] = p.full_name || t('common.client')
  }

  return rows.map(row => ({
    id: row.id,
    specialistId: row.specialist_id,
    date: row.booking_date as string, // ISO; formatted at render time
    rawDate: row.booking_date,
    service: row.service,
    status: row.status,
    amount: row.amount,
    currency: row.currency ?? 'UZS',
    billing: row.billing ?? 'one_time',
    clientName: namesById[row.user_id] ?? t('common.client'),
    bookingSlot: row.booking_slot,
    phone: row.phone ?? '',
    note: row.note ?? '',
    specialistName: names[row.specialist_id] ?? '',
  }))
}

export async function markOrderCompleted(orderId: string): Promise<void> {
  const { error } = await supabase.from('orders').update({ status: 'completed' }).eq('id', orderId)
  if (error) throw error
}

// ---------- Specialist-side inbox ----------

export interface InboxItem {
  id: string
  clientName: string
  lastMessage: string
  lastTime: string
  unread: number
}

/** Client conversations on every listing this account owns; null when it has no listings. */
export async function fetchClientChats(userId: string): Promise<InboxItem[] | null> {
  const { data, error } = await supabase.from('specialists').select('id').eq('owner_id', userId)
  if (error) throw error
  return data?.length ? fetchSpecialistInbox(data.map(r => r.id)) : null
}

/** Conversations on the specialist's own listing, newest first, with the client's name. */
export async function fetchSpecialistInbox(specialistIds: string[]): Promise<InboxItem[]> {
  if (specialistIds.length === 0) return []
  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .in('specialist_id', specialistIds)
    .order('last_time', { ascending: false })
  if (error) throw error
  const rows = data ?? []

  const ids = Array.from(new Set(rows.map(r => r.user_id)))
  const names: Record<string, string> = {}
  if (ids.length > 0) {
    const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', ids)
    for (const p of profiles ?? []) names[p.id] = p.full_name || t('common.client')
  }

  return rows.map(r => ({
    id: r.id,
    clientName: names[r.user_id] ?? t('common.client'),
    lastMessage: r.last_message,
    lastTime: formatTime(r.last_time),
    unread: r.specialist_unread ?? 0,
  }))
}

export async function fetchThread(conversationId: string) {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map(row => ({
    id: row.id as string,
    from: row.sender as 'me' | 'them',
    text: row.text as string,
    time: formatTime(row.created_at),
    type: row.message_type as 'text' | 'image',
    image: (row.image_url ?? undefined) as string | undefined,
  }))
}

/** Sends a message as the specialist (sender = 'them' from the client's point of view). */
export async function sendSpecialistMessage(conversationId: string, text: string, image?: string): Promise<void> {
  const { error } = await supabase.from('messages').insert({
    conversation_id: conversationId,
    sender: 'them',
    text,
    message_type: image ? 'image' : 'text',
    image_url: image ?? null,
  })
  if (error) throw error
}

export async function markSpecialistRead(conversationId: string): Promise<void> {
  const { error } = await supabase.from('conversations').update({ specialist_unread: 0 }).eq('id', conversationId)
  if (error) throw error
}

// ---------- Reviews ----------

export async function fetchMyReviewedOrderIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('reviews').select('order_id').eq('author_id', userId).not('order_id', 'is', null)
  if (error) throw error
  return (data ?? []).map(r => r.order_id as string)
}

export interface ReviewInput {
  orderId: string
  specialistId: string
  rating: number
  quality: number
  timing: number
  communication: number
  text: string
}

/** The server stamps the author's name from their profile and enforces "completed orders only". */
export async function createReview(userId: string, input: ReviewInput): Promise<void> {
  const { error } = await supabase.from('reviews').insert({
    order_id: input.orderId,
    specialist_id: input.specialistId,
    author_id: userId,
    author_name: 'Client',
    rating: input.rating,
    quality: input.quality,
    timing: input.timing,
    communication: input.communication,
    text: input.text,
  })
  if (error) throw error
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

export async function uploadChatImage(file: File, userId: string): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error(t('err.imageOnly'))
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(t('err.imageTooLarge'))

  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg'
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

  const { error } = await supabase.storage.from('chat-images').upload(path, file, { contentType: file.type })
  if (error) throw error

  const { data } = supabase.storage.from('chat-images').getPublicUrl(path)
  return data.publicUrl
}

/** If this user has a specialist listing, keep its public photo in sync with their profile photo. */
export async function updateSpecialistAvatarIfAny(userId: string, avatarUrl: string): Promise<void> {
  const { error } = await supabase.from('specialists').update({ avatar: avatarUrl }).eq('owner_id', userId)
  if (error) throw error
}
/** Best-effort removal of previously uploaded files (public URLs of our chat-images bucket). */
export async function removeUploadedFiles(urls: string[]): Promise<void> {
  const marker = '/chat-images/'
  const paths = urls
    .map(u => (u.includes(marker) ? decodeURIComponent(u.split(marker)[1].split('?')[0]) : null))
    .filter((p): p is string => !!p)
  if (paths.length === 0) return
  const { error } = await supabase.storage.from('chat-images').remove(paths)
  if (error) console.error('Failed to remove files', error)
}

export type ReportReason = 'spam' | 'fraud' | 'inappropriate' | 'fake' | 'other'

/** Sends a report about a specialist listing to the moderators. */
export async function createReport(specialistId: string, reason: ReportReason, details: string): Promise<void> {
  const { error } = await supabase.from('reports').insert({ specialist_id: specialistId, reason, details })
  if (error) throw error
}

/** Updates the display name in the profile row (used for reviews and the specialist inbox). */
export async function updateProfileName(userId: string, fullName: string): Promise<void> {
  const { error } = await supabase.from('profiles').update({ full_name: fullName }).eq('id', userId)
  if (error) throw error
}

/** Keeps the public listing's name in sync with the account name. */
export async function updateSpecialistName(userId: string, name: string): Promise<void> {
  const { error } = await supabase.from('specialists').update({ name }).eq('owner_id', userId)
  if (error) throw error
}