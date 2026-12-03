/**
 * Copy that names the project's message channels (email, SMS, WhatsApp), so subtitles and empty states only mention
 * the channels the project's modules show (modules.ts). Joined "a, b and c" like the rest of the UI.
 */
import type { Channel } from './api';
import type { ModuleId } from './modules';

/** The message channels, in UI order. */
export const MESSAGE_CHANNELS: Channel[] = ['email', 'sms', 'whatsapp'];

/** Channel names inside a sentence ("email, SMS and WhatsApp"). */
const NAME: Record<Channel, string> = { email: 'email', sms: 'SMS', whatsapp: 'WhatsApp' };
/** One message on the channel ("Send an email, an SMS or a WhatsApp message"). */
const ONE: Record<Channel, string> = { email: 'an email', sms: 'an SMS', whatsapp: 'a WhatsApp message' };

/** The message channels the modules show. */
export const enabledChannels = (isOn: (id: ModuleId) => boolean): Channel[] => MESSAGE_CHANNELS.filter((c) => isOn(c));

/** "a", "a and b", "a, b and c" (or "or" with `word`). */
export function joinWords(items: string[], word: 'and' | 'or' = 'and'): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
}

/** "email, SMS and WhatsApp" for the given channels. */
export const channelNames = (channels: Channel[], word: 'and' | 'or' = 'and') => joinWords(channels.map((c) => NAME[c]), word);

/** "an email, an SMS or a WhatsApp message" for the given channels. */
export const oneMessageOf = (channels: Channel[]) => joinWords(channels.map((c) => ONE[c]), 'or');
