/**
 * How a person reaches the operator. Configured, never invented: the build
 * reads NEXT_PUBLIC_CONTACT_EMAIL (and optionally NEXT_PUBLIC_CONTACT_PHONE)
 * at build time, and the legal pages say plainly when no channel is set
 * instead of pointing at contact details that do not exist. Set the email
 * before public launch — POPIA rights requests need a reachable channel.
 */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ?? "";
export const CONTACT_PHONE = process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() ?? "";

export const hasContactChannel = CONTACT_EMAIL.length > 0;
