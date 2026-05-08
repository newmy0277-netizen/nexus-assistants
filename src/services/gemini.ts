import { GoogleGenAI } from '@google/genai';
import { Message } from '../lib/storage';

export const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const DEFAULT_MODEL = 'gemini-3.1-pro-preview';

export async function* streamChat(
  messages: Message[],
  systemPrompt?: string,
  model = DEFAULT_MODEL,
  isWebSearchEnabled = false,
  options?: { temperature?: number; customInstruction?: string }
) {
  // Use custom instruction if provided, appended to the base system prompt
  const finalSystemInstruction = (systemPrompt || '') + (options?.customInstruction ? `\n\n[CUSTOM USER INSTRUCTION]: ${options.customInstruction}` : '');

  // Convert messages to Gemini format, omitting the last message to send it as contents
  const history = messages.slice(0, -1).map((m) => {
    const parts: any[] = [{ text: m.content || ' ' }];
    if (m.attachments) {
      m.attachments.forEach(att => {
        parts.push({
          inlineData: {
            mimeType: att.mimeType,
            data: att.data
          }
        });
      });
    }
    return {
      role: m.role === 'user' ? 'user' : 'model',
      parts
    };
  });
  
  const lastMessage = messages[messages.length - 1];
  const lastMessageParts: any[] = [{ text: lastMessage.content || ' ' }];
  if (lastMessage.attachments) {
    lastMessage.attachments.forEach(att => {
      lastMessageParts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.data
        }
      });
    });
  }
  
  try {
    const responseStream = await (ai.models as any).generateContentStream({
      model,
      systemInstruction: { parts: [{ text: finalSystemInstruction }] },
      config: {
        temperature: options?.temperature ?? 0.7,
        tools: isWebSearchEnabled ? [{ googleSearch: {} }] : undefined
      },
      contents: [...history, { role: 'user', parts: lastMessageParts }]
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        yield chunk.text;
      }
    }
  } catch (error) {
    console.error('Error streaming chat:', error);
    throw error;
  }
}

export async function generateTitle(firstMessage: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Generate a short, concise title (max 5 words) for a chat that starts with this message. Return ONLY the title text, nothing else.\n\nMessage: "${firstMessage}"`,
      config: { temperature: 0.3 }
    });
    return response.text?.trim() || 'New Chat';
  } catch {
    return 'New Chat';
  }
}

export async function synthesizeSpeech(text: string): Promise<string | null> {
  try {
    const { Modality } = await import('@google/genai');
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (error) {
    console.error('Error generating speech:', error);
    return null;
  }
}

export function playBase64PCM(base64: string, onEnded?: () => void) {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const buffer = new ArrayBuffer(len);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < len; i++) {
    view[i] = binaryString.charCodeAt(i);
  }
  
  const int16View = new Int16Array(buffer);
  const float32Data = new Float32Array(int16View.length);
  for(let i = 0; i < int16View.length; i++){
    float32Data[i] = int16View[i] / 32768;
  }

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const audioBuffer = audioCtx.createBuffer(1, float32Data.length, 24000);
  audioBuffer.getChannelData(0).set(float32Data);
  
  const source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioCtx.destination);
  
  source.onended = () => {
    if (onEnded) onEnded();
    audioCtx.close();
  };
  
  source.start();
  
  return {
    stop: () => {
      source.onended = null;
      source.stop();
      if (onEnded) onEnded();
      audioCtx.close();
    }
  };
}
