import { useLocation } from 'react-router-dom';

/** Any button of the page can open the assistant: `openChat()` (e.g. "Estimer mes travaux"). */
export const OPEN_EVENT = 'crm:open-chat';
export const openChat = () => window.dispatchEvent(new Event(OPEN_EVENT));

/** Company of the public chatbot: `?entreprise=` in the URL, else VITE_CHATBOT_COMPANY_ID, else 1. */
export function useChatCompanyId() {
  const { search } = useLocation();
  const fromUrl = Number(new URLSearchParams(search).get('entreprise'));
  return fromUrl > 0 ? fromUrl : Number(import.meta.env.VITE_CHATBOT_COMPANY_ID) || 1;
}
