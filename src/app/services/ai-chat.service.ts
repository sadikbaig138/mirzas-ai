import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ChatHistory } from '../models/chat.model';

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  answer: string;
}

export interface ChatRequest {
  chat: string;
  userId: string;
  conversationId: string;
}

@Injectable({ providedIn: 'root' })
export class AiChatService {
  private readonly apiUrl = 'https://mirzas-ai-rag-chat-model.onrender.com/';

  constructor(private readonly http: HttpClient) {}

  sendMessageWithTrial(message: string) {
  return this.http.get(
    this.apiUrl+'chatApi/chatWithMirzaTrial',
    {
      params: {
        chat: message
      },
      responseType: 'text'
    }
  );
}

sendMessageWithPost(message: any): Observable<string> {
  return this.http.post(
    this.apiUrl+'chatApi/promptWithChat',
    message,
    {
      responseType: 'text'
    }
  );
}

getLastChatByUserId(userId: string):Observable<ChatHistory[]> {
  return this.http.get<ChatHistory[]>(
    this.apiUrl+'/chatApi/getAllChatByUserId',
    {
      params: {
        userId: userId
      },
      responseType: 'json'}
  );
}

async sendMessagePost(
  message: { content: string; userId?: string },
  onChunk: (chunk: string) => void
): Promise<void> {

  const token = sessionStorage.getItem('access_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'text/event-stream'
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(
    this.apiUrl+'/chatApi/promptWithChat',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        content: message.content,
        userId: message.userId
      })
    }
  );

  console.log('HTTP status:', response.status);
  console.log('Content-Type:', response.headers.get('content-type'));

  if (!response.ok) {
    throw new Error(`Chat API failed: ${response.status}`);
  }

  if (!response.body) {
    throw new Error('Response body is empty');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  const contentType = response.headers.get('content-type') ?? '';

  // -----------------------------------
  // RAW TEXT STREAM
  // -----------------------------------
  if (contentType.includes('text/plain')) {

    while (true) {
      const { value, done } = await reader.read();

      if (done) break;

      const chunk = decoder.decode(value, { stream: true });

      if (chunk) {
        console.log('Raw chunk received:', chunk);
        onChunk(chunk);
      }
    }

    const remaining = decoder.decode();

    if (remaining) {
      onChunk(remaining);
    }

    return;
  }

  // -----------------------------------
  // SSE STREAM
  // -----------------------------------
  let buffer = '';

  const processEvent = (event: string) => {

    const dataLines = event
      .split(/\r\n|\n|\r/)
      .filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).replace(/^ /, ''));

    if (dataLines.length === 0) return;

    const data = dataLines.join('\n');

    if (!data || data === '[DONE]') return;

    console.log('SSE chunk received:', data);

    onChunk(data);
  };

  while (true) {

    const { value, done } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // Handle CRLF, LF, or CR event separators
    const events = buffer.split(/\r\n\r\n|\n\n|\r\r/);

    buffer = events.pop() ?? '';

    for (const event of events) {
      processEvent(event);
    }
  }

  // Flush decoder
  buffer += decoder.decode();

  // Process final event if server didn't terminate with a blank line
  if (buffer.trim()) {
    processEvent(buffer);
  }

  console.log('Stream completed');
}

  
}
